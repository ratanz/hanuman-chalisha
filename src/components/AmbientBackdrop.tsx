'use client';

import React from 'react';

interface AmbientBackdropProps {
  /** Subtle warm boost used on the audio player page during active playback. */
  intensified?: boolean;
}

interface EmberSpec {
  left: string;
  top: string;
  size: number;
  tone: 'gold' | 'star';
  delay: string;
  duration: string;
}

const EMBERS: EmberSpec[] = [
  { left: '8%', top: '18%', size: 2, tone: 'gold', delay: '0s', duration: '18s' },
  { left: '16%', top: '72%', size: 1.5, tone: 'star', delay: '-4s', duration: '22s' },
  { left: '23%', top: '34%', size: 2.5, tone: 'gold', delay: '-9s', duration: '20s' },
  { left: '29%', top: '86%', size: 1.5, tone: 'star', delay: '-2s', duration: '25s' },
  { left: '36%', top: '12%', size: 2, tone: 'star', delay: '-11s', duration: '19s' },
  { left: '42%', top: '58%', size: 1.5, tone: 'gold', delay: '-6s', duration: '23s' },
  { left: '54%', top: '24%', size: 2, tone: 'gold', delay: '-14s', duration: '21s' },
  { left: '61%', top: '81%', size: 2, tone: 'star', delay: '-3s', duration: '24s' },
  { left: '68%', top: '42%', size: 1.5, tone: 'star', delay: '-8s', duration: '17s' },
  { left: '74%', top: '15%', size: 2.5, tone: 'gold', delay: '-12s', duration: '22s' },
  { left: '81%', top: '64%', size: 2, tone: 'gold', delay: '-5s', duration: '20s' },
  { left: '88%', top: '28%', size: 1.5, tone: 'star', delay: '-15s', duration: '26s' },
  { left: '92%', top: '76%', size: 2, tone: 'gold', delay: '-7s', duration: '19s' },
  { left: '12%', top: '48%', size: 1.5, tone: 'star', delay: '-10s', duration: '24s' },
  { left: '48%', top: '90%', size: 2, tone: 'gold', delay: '-1s', duration: '21s' },
  { left: '79%', top: '49%', size: 1.5, tone: 'star', delay: '-13s', duration: '23s' },
];

const LOTUS_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

/**
 * Multi-layered nocturnal ambient backdrop combining deep cosmic gradients,
 * drifting silk aurora veils, a faint sacred lotus mandala, and soft ember dust.
 */
export default function AmbientBackdrop({
  intensified = false,
}: AmbientBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      style={{ contain: 'strict' }}
    >
      {/* Layer 1: Rich nocturnal indigo-to-obsidian gradient canvas */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 60% at 50% -8%, rgba(30, 41, 82, 0.42) 0%, rgba(11, 15, 31, 0.25) 48%, transparent 78%), radial-gradient(ellipse 70% 55% at 85% 88%, rgba(120, 53, 15, 0.16) 0%, transparent 70%), radial-gradient(ellipse 65% 50% at 15% 78%, rgba(23, 37, 84, 0.26) 0%, transparent 72%), linear-gradient(180deg, #060811 0%, #05060b 52%, #07070c 100%)',
        }}
      />

      {/* Layer 2: Pre-feathered gradient aurora on mobile (0ms blur cost); blurred silk ribbons on desktop */}
      <div
        className={`md:hidden absolute inset-0 transition-opacity duration-1000 ${
          intensified ? 'opacity-95' : 'opacity-75'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 75% 45% at 15% 10%, rgba(37, 65, 148, 0.22) 0%, rgba(56, 189, 248, 0.06) 42%, transparent 74%), radial-gradient(ellipse 70% 45% at 88% 48%, rgba(180, 83, 9, 0.16) 0%, rgba(245, 158, 11, 0.06) 40%, transparent 72%), radial-gradient(ellipse 75% 45% at 28% 90%, rgba(88, 28, 135, 0.14) 0%, rgba(30, 58, 138, 0.1) 45%, transparent 74%)',
        }}
      />

      <div
        className={`hidden md:block absolute -top-[18%] -left-[12%] w-[72vw] max-w-[920px] h-[52vh] max-h-[560px] rounded-full blur-[150px] ambient-aurora-a transition-opacity duration-1000 ${
          intensified ? 'opacity-90' : 'opacity-65'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(37, 65, 148, 0.28) 0%, rgba(56, 189, 248, 0.08) 45%, transparent 75%)',
        }}
      />

      <div
        className={`hidden md:block absolute top-[28%] -right-[16%] w-[64vw] max-w-[820px] h-[54vh] max-h-[580px] rounded-full blur-[160px] ambient-aurora-b transition-opacity duration-1000 ${
          intensified ? 'opacity-95' : 'opacity-65'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(180, 83, 9, 0.18) 0%, rgba(245, 158, 11, 0.07) 42%, transparent 74%)',
        }}
      />

      <div
        className={`hidden md:block absolute -bottom-[16%] left-[12%] w-[68vw] max-w-[880px] h-[48vh] max-h-[520px] rounded-full blur-[160px] ambient-aurora-c transition-opacity duration-1000 ${
          intensified ? 'opacity-85' : 'opacity-55'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(88, 28, 135, 0.16) 0%, rgba(30, 58, 138, 0.12) 48%, transparent 76%)',
        }}
      />

      {/* Layer 3: Whisper-faint sacred lotus mandala watermark behind glass cards */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-1000 ${
          intensified ? 'opacity-[0.07]' : 'opacity-[0.045]'
        }`}
        style={{
          maskImage:
            'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, transparent 74%)',
          WebkitMaskImage:
            'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 48%, transparent 74%)',
        }}
      >
        <svg
          viewBox="0 0 600 600"
          className="w-[min(86vw,680px)] h-[min(86vw,680px)] ambient-mandala-spin"
          fill="none"
        >
          <circle
            cx="300"
            cy="300"
            r="260"
            stroke="rgba(251, 191, 36, 0.45)"
            strokeWidth="0.75"
            strokeDasharray="3 7"
          />
          <circle
            cx="300"
            cy="300"
            r="224"
            stroke="rgba(226, 232, 240, 0.35)"
            strokeWidth="0.75"
          />
          <circle
            cx="300"
            cy="300"
            r="164"
            stroke="rgba(251, 191, 36, 0.4)"
            strokeWidth="0.75"
          />
          <circle
            cx="300"
            cy="300"
            r="96"
            stroke="rgba(251, 191, 36, 0.45)"
            strokeWidth="0.75"
          />
          {LOTUS_ANGLES.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 300 300)`}>
              <path
                d="M300 78 C326 135, 326 185, 300 222 C274 185, 274 135, 300 78 Z"
                stroke="rgba(251, 191, 36, 0.42)"
                strokeWidth="0.75"
              />
              <path
                d="M300 132 C314 166, 314 198, 300 222 C286 198, 286 166, 300 132 Z"
                stroke="rgba(226, 232, 240, 0.3)"
                strokeWidth="0.65"
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Layer 4: Subtle drifting celestial dust & golden ember specks */}
      <div className="absolute inset-0">
        {EMBERS.map((ember, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full ambient-ember ${
              idx % 2 === 1 ? 'hidden md:block' : ''
            }`}
            style={{
              left: ember.left,
              top: ember.top,
              width: `${ember.size}px`,
              height: `${ember.size}px`,
              backgroundColor:
                ember.tone === 'gold'
                  ? 'rgba(251, 191, 36, 0.55)'
                  : 'rgba(226, 232, 240, 0.45)',
              boxShadow:
                ember.tone === 'gold'
                  ? '0 0 8px rgba(245, 158, 11, 0.55)'
                  : '0 0 6px rgba(148, 163, 184, 0.35)',
              animationDelay: ember.delay,
              animationDuration: ember.duration,
            }}
          />
        ))}
      </div>

      {/* Layer 5: Subtle anti-banding film grain (desktop) & perimeter vignette */}
      <div
        className="hidden md:block absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 160 160\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'2\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 75% at 50% 45%, transparent 52%, rgba(3, 4, 8, 0.58) 100%)',
        }}
      />
    </div>
  );
}
