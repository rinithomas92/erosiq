import { useId, type ReactNode } from 'react';

// Shared frame for the ErosShield emblem: one shield outline, a soft glow, an optional check that draws in when the person
// passes. Each theme supplies its own palette and its own motif inside the shield (themes/<id>/shield.tsx). Art colours live
// in the illustration files, never in UI components. Motion: `.sh-glow` pulses, `.sh-float` bobs, `.sh-check` draws on
// (styles/theme-motion.css); all of it stops under Decorations Calm/Off and prefers-reduced-motion.

export const SHIELD_PATH = 'M100 10 L176 38 V108 C176 160 142 202 100 220 C58 202 24 160 24 108 V38 Z';

export interface ShieldPalette {
  top: string;
  bottom: string;
  stroke: string;
  glow: string;
  check: string;
  strokeWidth?: number;
}

export function ShieldFrame({ p, unlocked = false, inner = true, children }: { p: ShieldPalette; unlocked?: boolean; inner?: boolean; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  const w = p.strokeWidth ?? 5;
  return (
    <svg viewBox="0 0 200 230" className="sh-emblem h-full w-full" aria-hidden focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.top} />
          <stop offset="1" stopColor={p.bottom} />
        </linearGradient>
        <radialGradient id={`r${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={p.glow} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="sh-glow" cx="100" cy="118" rx="98" ry="104" fill={`url(#r${id})`} />
      <path d={SHIELD_PATH} fill={`url(#g${id})`} stroke={p.stroke} strokeWidth={w} strokeLinejoin="round" />
      {inner && <path d={SHIELD_PATH} transform="translate(100 118) scale(0.86) translate(-100 -118)" fill="none" stroke={p.stroke} strokeOpacity="0.35" strokeWidth={2} strokeDasharray="3 6" strokeLinecap="round" />}
      {children}
      {unlocked && <path className="sh-check" d="M66 120 L92 146 L138 92" pathLength={1} fill="none" stroke={p.check} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** A small five-point sparkle, centred on (0,0). */
export function Sparkle({ x, y, s = 1, c, className = '' }: { x: number; y: number; s?: number; c: string; className?: string }) {
  return <path className={className} d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6Z" transform={`translate(${x} ${y}) scale(${s})`} fill={c} />;
}
