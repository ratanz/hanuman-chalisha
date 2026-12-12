'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type Lenis from 'lenis';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const DESKTOP_EFFECT_QUERY = '(min-width: 768px) and (hover: hover)';

interface BubbleNode {
  id: number;
  el: HTMLElement;
  docTop: number;
  height: number;
  target: number;
  pos: number;
  vel: number;
  scaleY: number;
  lastAppliedY: number;
  lastAppliedSY: number;
}

interface IMessageScrollContextValue {
  registerBubble: (el: HTMLElement) => () => void;
}

const IMessageScrollContext = createContext<IMessageScrollContextValue | null>(
  null
);

const SPRING_ZETA = 0.44;
const BASE_STIFFNESS = 165;
const STIFFNESS_SPREAD = 42;
const VELOCITY_BOOST_GAIN = 0.32;
const VELOCITY_BOOST_REF = 1400;
const IMPULSE_CLAMP = 68;
const MAX_SCROLL_LAG = 46;
const MAX_OVERSCROLL = 60;
const OVERSCROLL_STIFFNESS = 185;
const OVERSCROLL_DAMPING = 15.0;
const SETTLE_EPSILON = 0.015;
const SCALE_SETTLE_EPSILON = 0.0002;
const VEL_EPSILON = 0.25;

function clamp(min: number, val: number, max: number): number {
  return Math.max(min, Math.min(val, max));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Computes layout Y offset relative to the document root, unaffected by CSS transforms.
 */
function getLayoutTop(el: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

interface IMessageScrollFeedProps {
  children: React.ReactNode;
  className?: string;
  /** Pass any value that affects card heights (e.g. fontSize) to re-measure layout cleanly. */
  layoutKey?: string | number;
  /** Pause scroll/overscroll reactions while an overlay modal is open. */
  paused?: boolean;
}

/**
 * Simulates iMessage-style spring-attached scroll physics across all child IMessageBubble cards
 * on desktop devices, while leaving mobile devices on zero-overhead native scrolling.
 */
export function IMessageScrollFeed({
  children,
  className = '',
  layoutKey,
  paused = false,
}: IMessageScrollFeedProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bubblesRef = useRef<BubbleNode[]>([]);
  const nextIdRef = useRef(1);
  const needsMeasureRef = useRef(true);
  const pausedRef = useRef(paused);

  const clearAllRef = useRef<() => void>(() => {});
  const syncPrevScrollRef = useRef<() => void>(() => {});

  const measureBubbles = useCallback(() => {
    const bubbles = bubblesRef.current;
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      b.docTop = getLayoutTop(b.el);
      b.height = b.el.offsetHeight;
    }
    bubbles.sort((a, b) => a.docTop - b.docTop);
    needsMeasureRef.current = false;
  }, []);

  const registerBubble = useCallback((el: HTMLElement) => {
    const node: BubbleNode = {
      id: nextIdRef.current++,
      el,
      docTop: getLayoutTop(el),
      height: el.offsetHeight,
      target: 0,
      pos: 0,
      vel: 0,
      scaleY: 1,
      lastAppliedY: 0,
      lastAppliedSY: 1,
    };
    bubblesRef.current.push(node);
    needsMeasureRef.current = true;

    return () => {
      node.el.style.transform = '';
      bubblesRef.current = bubblesRef.current.filter((b) => b.id !== node.id);
    };
  }, []);

  const contextValue = useMemo(
    () => ({ registerBubble }),
    [registerBubble]
  );

  // Re-measure whenever layoutKey (such as fontSize) changes on desktop
  useIsomorphicLayoutEffect(() => {
    if (!window.matchMedia(DESKTOP_EFFECT_QUERY).matches) return;
    needsMeasureRef.current = true;
    measureBubbles();
  }, [layoutKey, measureBubbles]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const desktopQuery = window.matchMedia(DESKTOP_EFFECT_QUERY);
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;
    let teardownDesktopEffect: (() => void) | null = null;

    const resetBubblesToIdentity = (useIdentityLayer: boolean) => {
      const bubbles = bubblesRef.current;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        b.target = 0;
        b.pos = 0;
        b.vel = 0;
        b.scaleY = 1;
        b.lastAppliedY = 0;
        b.lastAppliedSY = 1;
        // Keep identity 3D transform on desktop to prevent compositor layer teardown flicker;
        // strip inline transform completely on mobile/reduced-motion for zero GPU overhead.
        b.el.style.transform = useIdentityLayer ? 'translate3d(0, 0, 0)' : '';
      }
    };

    const startDesktopEffect = (): (() => void) => {
      measureBubbles();
      let rafId: number | null = null;
      let isRunning = false;
      let lastTime = performance.now();

      const getLenis = (): Lenis | undefined =>
        (window as unknown as { __lenis?: Lenis }).__lenis;

      const readScrollY = (): number => {
        const lenis = getLenis();
        if (lenis && lenis.isScrolling === 'smooth') {
          return lenis.animatedScroll;
        }
        return window.scrollY;
      };

      let prevScroll = readScrollY();
      syncPrevScrollRef.current = () => {
        prevScroll = readScrollY();
      };
      let smoothVel = 0;
      let dirFactor = 0;
      let anchorNorm = 0.5;

      // Rubber-band overscroll state (top & bottom edges)
      let rawOverscroll = 0;
      let overscrollY = 0;
      let overscrollVel = 0;
      let isPullingOverscroll = false;
      let wheelReleaseTimer: ReturnType<typeof setTimeout> | null = null;

      const clearAllTransforms = () => {
        const bubbles = bubblesRef.current;
        for (let i = 0; i < bubbles.length; i++) {
          const b = bubbles[i];
          b.target = 0;
          b.pos = 0;
          b.vel = 0;
          b.scaleY = 1;
          if (b.lastAppliedY !== 0 || b.lastAppliedSY !== 1) {
            b.el.style.transform = 'translate3d(0, 0, 0)';
            b.lastAppliedY = 0;
            b.lastAppliedSY = 1;
          }
        }
      };
      clearAllRef.current = clearAllTransforms;

      const resetAllState = () => {
        rawOverscroll = 0;
        overscrollY = 0;
        overscrollVel = 0;
        isPullingOverscroll = false;
        smoothVel = 0;
        dirFactor = 0;
        clearAllTransforms();
      };

      const stepPhysics = (now: number) => {
        if (prefersReducedMotion || pausedRef.current || !desktopQuery.matches) {
          clearAllTransforms();
          isRunning = false;
          rafId = null;
          return;
        }

        if (needsMeasureRef.current) {
          measureBubbles();
        }

        const rawDt = (now - lastTime) / 1000;
        lastTime = now;
        const dt = clamp(0.001, rawDt, 0.032);

        const vh = window.innerHeight || 800;
        const currentScroll = readScrollY();
        const deltaS = currentScroll - prevScroll;
        prevScroll = currentScroll;

        const instantVel = deltaS / dt;
        smoothVel = damp(smoothVel, instantVel, 14, dt);

        // Hold the last active scroll direction through the rebound so the focal wave stays consistent
        if (Math.abs(smoothVel) > 8) {
          const targetDir = clamp(-1, smoothVel / 320, 1);
          dirFactor = damp(dirFactor, targetDir, 12, dt);
        }

        const targetAnchor = 0.5 - 0.38 * dirFactor;
        anchorNorm = damp(anchorNorm, targetAnchor, 14, dt);

        const velBoost =
          1 +
          VELOCITY_BOOST_GAIN *
            Math.min(1, Math.abs(smoothVel) / VELOCITY_BOOST_REF);

        // Compute rubber-band overscroll target with Apple's hyperbolic damping curve
        let overscrollTarget = 0;
        if (isPullingOverscroll && Math.abs(rawOverscroll) > 0.1) {
          const sign = Math.sign(rawOverscroll);
          const abs = Math.abs(rawOverscroll);
          overscrollTarget =
            sign * MAX_OVERSCROLL * (1 - 1 / ((abs * 0.55) / MAX_OVERSCROLL + 1));
        }

        const impulseDelta = clamp(-IMPULSE_CLAMP, deltaS, IMPULSE_CLAMP);
        const substeps = dt > 0.018 ? 2 : 1;
        const subDt = dt / substeps;
        const subImpulse = impulseDelta / substeps;

        // Advance overscroll spring
        for (let s = 0; s < substeps; s++) {
          const osForce =
            OVERSCROLL_STIFFNESS * (overscrollTarget - overscrollY) -
            OVERSCROLL_DAMPING * overscrollVel;
          overscrollVel += osForce * subDt;
          overscrollY += overscrollVel * subDt;
        }

        const bubbles = bubblesRef.current;
        const count = bubbles.length;
        if (count === 0) {
          isRunning = false;
          rafId = null;
          return;
        }

        const baseR = 0.205;
        const spreadR = 0.28;
        const renderOffsets = new Float64Array(count);
        const renderScalesY = new Float64Array(count);
        const dirSign = Math.abs(dirFactor) > 0.08 ? Math.sign(dirFactor) : 0;

        let anchorIdx = 0;
        let bestAnchorDist = Infinity;
        let anyActive =
          Math.abs(deltaS) > SETTLE_EPSILON ||
          Math.abs(overscrollY) > SETTLE_EPSILON ||
          Math.abs(overscrollVel) > VEL_EPSILON ||
          isPullingOverscroll;

        for (let i = 0; i < count; i++) {
          const b = bubbles[i];
          const centerViewportY = b.docTop + b.height * 0.5 - currentScroll;
          const centerNorm = clamp(0, centerViewportY / vh, 1);

          const dist = Math.abs(centerNorm - anchorNorm);
          if (dist < bestAnchorDist) {
            bestAnchorDist = dist;
            anchorIdx = i;
          }

          const r = baseR + spreadR * dist;
          const stiffness = BASE_STIFFNESS - STIFFNESS_SPREAD * dist;
          const damping = 2 * SPRING_ZETA * Math.sqrt(stiffness);

          for (let s = 0; s < substeps; s++) {
            b.target += r * subImpulse * velBoost;
            const force = stiffness * (b.target - b.pos) - damping * b.vel;
            b.vel += force * subDt;
            b.pos += b.vel * subDt;
          }

          const rawLag = b.target - b.pos;
          if (
            Math.abs(rawLag) > SETTLE_EPSILON ||
            Math.abs(b.vel) > VEL_EPSILON
          ) {
            anyActive = true;
          }

          let y = MAX_SCROLL_LAG * Math.tanh(rawLag / MAX_SCROLL_LAG);

          // Velocity-coupled elastic squash & stretch synchronized with the spring rebound
          let targetScaleY = 1;
          if (dirSign !== 0) {
            const signedTension = rawLag * dirSign;
            if (signedTension > 0) {
              targetScaleY += 0.018 * Math.min(1, signedTension / 36);
            } else {
              targetScaleY -= 0.014 * Math.min(1, -signedTension / 28);
            }
          }

          // Add subtle gradient stretch when rubber-banding at top or bottom edge
          if (overscrollY > 0.01) {
            y += overscrollY * (1 + 0.16 * (1 - centerNorm));
            targetScaleY += 0.016 * Math.min(1, overscrollY / MAX_OVERSCROLL);
          } else if (overscrollY < -0.01) {
            y += overscrollY * (1 + 0.16 * centerNorm);
            targetScaleY += 0.016 * Math.min(1, -overscrollY / MAX_OVERSCROLL);
          }

          b.scaleY = damp(b.scaleY, targetScaleY, 18, dt);
          if (Math.abs(b.scaleY - 1) > SCALE_SETTLE_EPSILON) {
            anyActive = true;
          }

          renderOffsets[i] = y;
          renderScalesY[i] = b.scaleY;
        }

        // Pairwise non-overlap compression guard outward from the focal bubble
        const maxCompress = 13.0;
        for (let i = anchorIdx + 1; i < count; i++) {
          if (renderOffsets[i] < renderOffsets[i - 1] - maxCompress) {
            renderOffsets[i] = renderOffsets[i - 1] - maxCompress;
          }
        }
        for (let i = anchorIdx - 1; i >= 0; i--) {
          if (renderOffsets[i] > renderOffsets[i + 1] + maxCompress) {
            renderOffsets[i] = renderOffsets[i + 1] + maxCompress;
          }
        }

        // Apply GPU transforms only for elements inside or near the viewport
        const bufferPx = 360;
        for (let i = 0; i < count; i++) {
          const b = bubbles[i];
          const topVP = b.docTop - currentScroll;
          const bottomVP = topVP + b.height;
          const nearViewport = bottomVP > -bufferPx && topVP < vh + bufferPx;

          const targetY = nearViewport ? renderOffsets[i] : 0;
          const roundedY = Math.abs(targetY) < SETTLE_EPSILON ? 0 : targetY;
          const targetSY = nearViewport ? renderScalesY[i] : 1;
          const roundedSY =
            Math.abs(targetSY - 1) < SCALE_SETTLE_EPSILON ? 1 : targetSY;

          if (roundedY === 0 && roundedSY === 1) {
            if (b.lastAppliedY !== 0 || b.lastAppliedSY !== 1) {
              b.el.style.transform = 'translate3d(0, 0, 0)';
              b.lastAppliedY = 0;
              b.lastAppliedSY = 1;
            }
          } else if (
            Math.abs(roundedY - b.lastAppliedY) > 0.005 ||
            Math.abs(roundedSY - b.lastAppliedSY) > 0.0002
          ) {
            // Subtle volume-preserving horizontal counter-scale paired with vertical stretch
            const roundedSX = 1 - (roundedSY - 1) * 0.42;
            b.el.style.transform = `translate3d(0, ${roundedY.toFixed(2)}px, 0) scale3d(${roundedSX.toFixed(4)}, ${roundedSY.toFixed(4)}, 1)`;
            b.lastAppliedY = roundedY;
            b.lastAppliedSY = roundedSY;
          }
        }

        if (anyActive) {
          rafId = requestAnimationFrame(stepPhysics);
        } else {
          resetAllState();
          isRunning = false;
          rafId = null;
        }
      };

      const wakeLoop = () => {
        if (prefersReducedMotion || pausedRef.current || !desktopQuery.matches) return;
        if (!isRunning) {
          isRunning = true;
          lastTime = performance.now();
          rafId = requestAnimationFrame(stepPhysics);
        }
      };

      const handleBoundaryImpulse = (deltaY: number) => {
        if (prefersReducedMotion || pausedRef.current) return;
        const lenis = getLenis();
        const scroll = lenis ? lenis.animatedScroll : window.scrollY;
        const limit = lenis
          ? lenis.limit
          : Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

        if (window.scrollY < -0.5 || window.scrollY > limit + 0.5) return;

        const atTop = scroll <= 0.5 && deltaY < 0;
        const atBottom = scroll >= limit - 0.5 && deltaY > 0;

        if (atTop || atBottom) {
          isPullingOverscroll = true;
          rawOverscroll += -deltaY * 0.45;
          wakeLoop();

          if (wheelReleaseTimer) clearTimeout(wheelReleaseTimer);
          wheelReleaseTimer = setTimeout(() => {
            isPullingOverscroll = false;
            rawOverscroll = 0;
            wakeLoop();
          }, 95);
        } else if (Math.abs(rawOverscroll) > 0.5) {
          const prevSign = Math.sign(rawOverscroll);
          if ((prevSign > 0 && deltaY > 0) || (prevSign < 0 && deltaY < 0)) {
            rawOverscroll += -deltaY * 0.5;
            if (Math.sign(rawOverscroll) !== prevSign) {
              rawOverscroll = 0;
              isPullingOverscroll = false;
            }
            wakeLoop();
          }
        }
      };

      let detachLenis: (() => void) | null = null;
      const attachLenis = (lenisInstance: Lenis | undefined) => {
        if (!lenisInstance || detachLenis) return;
        const unsubScroll = lenisInstance.on('scroll', () => {
          wakeLoop();
        });
        const unsubVirtual = lenisInstance.on('virtual-scroll', ({ deltaY, event }) => {
          if (event.type === 'wheel') {
            handleBoundaryImpulse(deltaY);
          }
        });
        detachLenis = () => {
          unsubScroll();
          unsubVirtual();
        };
      };

      attachLenis(getLenis());
      const handleLenisReady = (e: Event) => {
        const customEvent = e as CustomEvent<Lenis>;
        attachLenis(customEvent.detail || getLenis());
      };
      window.addEventListener('lenis:ready', handleLenisReady);

      const handleNativeScroll = () => {
        wakeLoop();
      };
      window.addEventListener('scroll', handleNativeScroll, { passive: true });

      const handleFallbackWheel = (e: WheelEvent) => {
        if (!getLenis()) {
          handleBoundaryImpulse(e.deltaY);
        }
      };
      window.addEventListener('wheel', handleFallbackWheel, { passive: true });

      const resizeObserver = new ResizeObserver(() => {
        needsMeasureRef.current = true;
      });
      if (containerRef.current) {
        resizeObserver.observe(containerRef.current);
      }

      const handleResize = () => {
        needsMeasureRef.current = true;
      };
      window.addEventListener('resize', handleResize, { passive: true });

      let isDisposed = false;
      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (!isDisposed) {
            needsMeasureRef.current = true;
          }
        });
      }

      return () => {
        isDisposed = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
        if (wheelReleaseTimer) clearTimeout(wheelReleaseTimer);
        window.removeEventListener('lenis:ready', handleLenisReady);
        window.removeEventListener('scroll', handleNativeScroll);
        window.removeEventListener('wheel', handleFallbackWheel);
        window.removeEventListener('resize', handleResize);
        resizeObserver.disconnect();
        detachLenis?.();
        resetBubblesToIdentity(false);
      };
    };

    const syncDesktopMode = () => {
      if (desktopQuery.matches && !prefersReducedMotion) {
        if (!teardownDesktopEffect) {
          resetBubblesToIdentity(true);
          teardownDesktopEffect = startDesktopEffect();
        }
      } else {
        teardownDesktopEffect?.();
        teardownDesktopEffect = null;
        clearAllRef.current = () => {};
        syncPrevScrollRef.current = () => {};
        resetBubblesToIdentity(false);
      }
    };

    const handleReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      syncDesktopMode();
    };

    syncDesktopMode();
    desktopQuery.addEventListener('change', syncDesktopMode);
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

    return () => {
      desktopQuery.removeEventListener('change', syncDesktopMode);
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
      teardownDesktopEffect?.();
      teardownDesktopEffect = null;
      resetBubblesToIdentity(false);
    };
  }, [measureBubbles]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      clearAllRef.current();
    } else {
      syncPrevScrollRef.current();
    }
  }, [paused]);

  return (
    <IMessageScrollContext.Provider value={contextValue}>
      <div ref={containerRef} className={className}>
        {children}
      </div>
    </IMessageScrollContext.Provider>
  );
}

interface IMessageBubbleProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Individual bubble slot registered with IMessageScrollFeed.
 * Keep CSS transitions off this outer node so rAF spring transforms never fight CSS transitions.
 */
export function IMessageBubble({
  children,
  className = '',
}: IMessageBubbleProps) {
  const ctx = useContext(IMessageScrollContext);
  const elRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = elRef.current;
    if (!ctx || !el) return;
    return ctx.registerBubble(el);
  }, [ctx]);

  return (
    <div
      ref={elRef}
      className={className ? `imessage-bubble-slot ${className}` : 'imessage-bubble-slot'}
    >
      {children}
    </div>
  );
}
