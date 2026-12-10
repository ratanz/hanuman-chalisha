'use client';

import React, { useState, useCallback, useSyncExternalStore } from 'react';
import { OPENING_DOHAS, CHAUPAIS, CONCLUDING_DOHA } from '@/data/chalisaData';
import LiquidNavbar from '@/components/LiquidNavbar';
import JaapCounterModal from '@/components/JaapCounterModal';
import { IMessageScrollFeed, IMessageBubble } from '@/components/IMessageScroll';

const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';
const JAAP_STORAGE_KEY = 'hanuman_chalisa_jaap';
const JAAP_EVENT_NAME = 'hanuman:jaap-update';

function subscribeDesktopQuery(callback: () => void): () => void {
  const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getDesktopServerSnapshot(): boolean {
  return true;
}

function subscribeJaapStorage(callback: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === JAAP_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(JAAP_EVENT_NAME, callback);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(JAAP_EVENT_NAME, callback);
  };
}

function getJaapSnapshot(): number {
  try {
    const saved = localStorage.getItem(JAAP_STORAGE_KEY);
    return saved ? parseInt(saved, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function getJaapServerSnapshot(): number {
  return 0;
}

export default function Home() {
  // Default to md on desktop (>= 768px) and lg on mobile (< 768px)
  const isDesktop = useSyncExternalStore(
    subscribeDesktopQuery,
    getDesktopSnapshot,
    getDesktopServerSnapshot
  );
  const [customFontSize, setCustomFontSize] = useState<'md' | 'lg' | 'xl' | null>(null);
  const fontSize: 'md' | 'lg' | 'xl' = customFontSize ?? (isDesktop ? 'md' : 'lg');

  const jaapCount = useSyncExternalStore(
    subscribeJaapStorage,
    getJaapSnapshot,
    getJaapServerSnapshot
  );
  const [isJaapOpen, setIsJaapOpen] = useState<boolean>(false);

  const setJaapCount = useCallback(
    (valueOrUpdater: number | ((prev: number) => number)) => {
      try {
        const current = getJaapSnapshot();
        const next =
          typeof valueOrUpdater === 'function'
            ? valueOrUpdater(current)
            : valueOrUpdater;
        localStorage.setItem(JAAP_STORAGE_KEY, next.toString());
        window.dispatchEvent(new Event(JAAP_EVENT_NAME));
      } catch {
        // ignore storage failures
      }
    },
    []
  );

  // Refined font size classes for mobile and desktop
  const fontSizeClasses: Record<'md' | 'lg' | 'xl', string> = {
    md: 'text-lg sm:text-2xl md:text-3xl leading-relaxed sm:leading-loose',
    lg: 'text-xl sm:text-3xl md:text-4xl leading-relaxed sm:leading-loose',
    xl: 'text-2xl sm:text-4xl md:text-5xl leading-relaxed sm:leading-loose',
  };

  return (
    <main className="relative min-h-screen bg-[#06070c] text-neutral-100 selection:bg-amber-500/30 selection:text-white overflow-x-hidden">
      
      {/* Dynamic Ambient Glowing Liquid Orbs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] sm:w-[700px] h-[550px] sm:h-[700px] bg-amber-500/10 rounded-full blur-[150px] sm:blur-[160px] animate-blob-1" />
        <div className="absolute top-2/3 right-1/4 w-[400px] sm:w-[500px] h-[400px] sm:h-[500px] bg-orange-600/5 rounded-full blur-[130px] sm:blur-[140px] animate-blob-2" />
      </div>

      {/* Floating Translucent Minimal Navbar */}
      <LiquidNavbar
        fontSize={fontSize}
        setFontSize={setCustomFontSize}
        onOpenJaap={() => setIsJaapOpen(true)}
        jaapCount={jaapCount}
        currentPage="read"
      />

      <IMessageScrollFeed
        layoutKey={fontSize}
        paused={isJaapOpen}
        className="relative max-w-3xl mx-auto px-3.5 sm:px-6 pt-24 sm:pt-36 pb-20 sm:pb-28 z-10 flex flex-col items-center"
      >
        
        {/* Minimal Clean Header with ample headroom to prevent clipping */}
        <IMessageBubble className="w-full">
          <header id="top" className="text-center mb-8 sm:mb-14 w-full overflow-visible">
            <h1 className="text-3xl xs:text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight overflow-visible">
              <span className="text-golden-gradient font-serif devanagari-serif inline-block pt-3 pb-1.5 px-2 overflow-visible">
                श्री हनुमान चालीसा
              </span>
            </h1>
            <p className="text-[11px] sm:text-sm text-neutral-400 font-light tracking-widest uppercase font-mono mt-1">
              Shri Hanuman Chalisa
            </p>
          </header>
        </IMessageBubble>

        {/* ================= OPENING DOHAS (SEPARATE BOXES) ================= */}
        <section className="w-full mb-12 sm:mb-20">
          <IMessageBubble>
            <div className="text-center mb-5 sm:mb-7">
              <span className="text-xs sm:text-sm font-semibold tracking-widest text-amber-400/90 font-serif devanagari-serif">
                ॥ दोहा ॥
              </span>
            </div>
          </IMessageBubble>

          <div className="flex flex-col gap-5 sm:gap-8">
            {OPENING_DOHAS.map((doha) => (
              <IMessageBubble key={doha.id}>
                <div className="p-4 sm:p-7 rounded-2xl sm:rounded-3xl liquid-glass chalisa-bubble-card text-center border border-white/10">
                  {doha.lines.map((line, idx) => (
                    <p
                      key={idx}
                      className={`font-semibold text-amber-100/95 font-serif devanagari-serif ${fontSizeClasses[fontSize]}`}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              </IMessageBubble>
            ))}
          </div>
        </section>

        {/* ================= 40 CHAUPAIS (EACH IN SEPARATE BOX) ================= */}
        <section className="w-full mb-12 sm:mb-20">
          <IMessageBubble>
            <div className="text-center mb-5 sm:mb-7">
              <span className="text-xs sm:text-sm font-semibold tracking-widest text-amber-400/90 font-serif devanagari-serif">
                ॥ चौपाई ॥
              </span>
            </div>
          </IMessageBubble>

          <div className="flex flex-col gap-5 sm:gap-8">
            {CHAUPAIS.map((chaupai) => (
              <IMessageBubble key={chaupai.id}>
                <div className="p-4 sm:p-7 rounded-2xl sm:rounded-3xl liquid-glass-elevated chalisa-bubble-card text-center border border-white/10">
                  {chaupai.lines.map((line, idx) => (
                    <p
                      key={idx}
                      className={`font-semibold text-amber-100/95 font-serif devanagari-serif ${fontSizeClasses[fontSize]}`}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              </IMessageBubble>
            ))}
          </div>
        </section>

        {/* ================= CONCLUDING DOHA (SEPARATE BOX) ================= */}
        <section className="w-full mb-14 sm:mb-20">
          <IMessageBubble>
            <div className="text-center mb-5 sm:mb-7">
              <span className="text-xs sm:text-sm font-semibold tracking-widest text-amber-400/90 font-serif devanagari-serif">
                ॥ दोहा ॥
              </span>
            </div>
          </IMessageBubble>

          <IMessageBubble>
            <div className="p-4 sm:p-7 rounded-2xl sm:rounded-3xl liquid-glass chalisa-bubble-card text-center border border-white/10">
              {CONCLUDING_DOHA.lines.map((line, idx) => (
                <p
                  key={idx}
                  className={`font-semibold text-amber-100/95 font-serif devanagari-serif ${fontSizeClasses[fontSize]}`}
                >
                  {line}
                </p>
              ))}
            </div>
          </IMessageBubble>
        </section>

        {/* Acclamation Footer Acclaim */}
        <IMessageBubble>
          <footer className="text-center pt-4 pb-12 select-none">
            <p className="text-base sm:text-xl font-serif devanagari-serif text-golden-gradient font-bold mb-1">
              ॥ सियावर रामचंद्र की जय ॥
            </p>
            <p className="text-sm sm:text-lg font-serif devanagari-serif text-amber-200/60 font-medium">
              ॥ पवनसुत हनुमान की जय ॥
            </p>
          </footer>
        </IMessageBubble>

      </IMessageScrollFeed>

      {/* 108 Japa Mala Modal */}
      <JaapCounterModal
        isOpen={isJaapOpen}
        onClose={() => setIsJaapOpen(false)}
        count={jaapCount}
        setCount={setJaapCount}
      />

    </main>
  );
}
