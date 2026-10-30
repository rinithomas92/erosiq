'use client';

import type { CSSProperties } from 'react';
import type { ThemeId } from '@/themes';
import { useVibe } from './use-vibe';

// Ambient animation layer (UI brief "Theme animations"): two or three slow, light loops per theme, living only in the
// side gutters (never behind the panel or text). CSS keyframes on transform and opacity only, at most ~20 moving
// elements per scene, every element with its own negative delay. "x-full" elements run in Full only; "x-calm" ones
// also run in Calm. Off and reduced motion stop everything (styles/theme-motion.css); a hidden tab pauses it.

type Item = { k: string; side: 'l' | 'r'; x: number; y: number; d: number; delay?: number; calm?: boolean; s?: number };

const GOLD = '#d9b46a';
const SHAPES: Record<string, CSSProperties> = {
  petal: { width: 12, height: 8, borderRadius: '70% 30% 70% 30%', background: 'var(--accent)', opacity: 0.8 },
  heart: { width: 14, height: 14, background: 'var(--accent)', clipPath: 'path("M7 13 C-3 6 2 -2 7 3 C12 -2 17 6 7 13Z")' },
  cloud: { width: 90, height: 28, borderRadius: 999, background: 'rgba(255,255,255,0.85)' },
  butterfly: { width: 14, height: 10, borderRadius: '50% 50% 50% 50%', background: 'var(--accent)', opacity: 0.85 },
  rain: { width: 2, height: 30, borderRadius: 2, background: 'rgba(255,255,255,0.75)', transform: 'rotate(15deg)' },
  rain2: { width: 2, height: 46, borderRadius: 2, background: 'rgba(255,255,255,0.65)', transform: 'rotate(15deg)' },
  steam: { width: 3, height: 26, borderRadius: 3, background: 'rgba(255,255,255,0.7)' },
  wave: { width: 110, height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.65)' },
  glint: { width: 6, height: 6, borderRadius: 6, background: '#fff' },
  gull: { width: 26, height: 8, borderTop: '2px solid #fff', borderRadius: '50% 50% 0 0' },
  balloon: { width: 20, height: 26, borderRadius: '50%', background: 'var(--accent)', opacity: 0.85 },
  plane: { width: 24, height: 12, background: '#fff', clipPath: 'polygon(0 50%, 100% 0, 70% 100%)', opacity: 0.9 },
  star: { width: 3, height: 3, borderRadius: 3, background: '#fff' },
  star2: { width: 5, height: 5, borderRadius: 5, background: '#fff' },
  firefly: { width: 5, height: 5, borderRadius: 5, background: '#ffe9a0', boxShadow: '0 0 8px #ffe9a0' },
  shooting: { width: 60, height: 2, background: 'linear-gradient(90deg, transparent, #fff)', transform: 'rotate(25deg)' },
  mote: { width: 4, height: 4, borderRadius: 4, background: GOLD },
  bubble: { width: 6, height: 6, borderRadius: 6, border: `1px solid ${GOLD}` },
};

// kind -> animation name
const ANIM: Record<string, string> = {
  petal: 'x-fall', heart: 'x-pop', cloud: 'x-drift', butterfly: 'x-flutter', rain: 'x-rain', rain2: 'x-rain', steam: 'x-steam', wave: 'x-slide', glint: 'x-twinkle', gull: 'x-glide',
  balloon: 'x-bob', plane: 'x-glide', star: 'x-twinkle', star2: 'x-twinkle', firefly: 'x-wander', shooting: 'x-shoot', mote: 'x-rise', bubble: 'x-rise',
};

const range = (n: number, f: (i: number) => Item): Item[] => Array.from({ length: n }, (_, i) => f(i));

const SCENES: Record<ThemeId, Item[]> = {
  sweetheart: [
    ...range(6, (i) => ({ k: 'petal', side: i % 2 ? 'r' : 'l', x: 1 + ((i * 17) % 8), y: -4, d: 14 + i * 1.2, delay: -i * 2.7 })),
    { k: 'heart', side: 'l', x: 5, y: 62, d: 20, delay: -6 },
    { k: 'petal', side: 'l', x: 3, y: -4, d: 24, delay: -9, calm: true },
  ],
  'plush-picnic': [
    { k: 'cloud', side: 'l', x: 1, y: 14, d: 60, delay: -10, calm: true },
    { k: 'cloud', side: 'r', x: 1, y: 22, d: 60, delay: -34, calm: true },
    { k: 'butterfly', side: 'l', x: 3, y: 55, d: 18, delay: -4 },
    { k: 'butterfly', side: 'r', x: 4, y: 48, d: 18, delay: -11 },
    { k: 'heart', side: 'r', x: 5, y: 72, d: 15, delay: -3 },
  ],
  'rainy-cafe': [
    ...range(12, (i) => ({ k: i % 2 ? 'rain2' : 'rain', side: i % 2 ? 'r' : 'l', x: (i * 13) % 9, y: -6, d: 1.4 + (i % 5) * 0.2, delay: -i * 0.23 })),
    { k: 'steam', side: 'l', x: 7, y: 80, d: 4, delay: -1, calm: true },
    { k: 'steam', side: 'r', x: 6, y: 78, d: 4, delay: -2.4, calm: true },
  ],
  'golden-boardwalk': [
    { k: 'wave', side: 'l', x: 1, y: 76, d: 9, delay: -2, calm: true },
    { k: 'wave', side: 'r', x: 1, y: 82, d: 9, delay: -6, calm: true },
    ...range(4, (i) => ({ k: 'glint', side: i % 2 ? 'r' : 'l', x: 2 + i * 2, y: 70 + i * 3, d: 2, delay: -i * 0.6 })),
    { k: 'gull', side: 'l', x: 0, y: 24, d: 25, delay: -3 },
    { k: 'gull', side: 'r', x: 0, y: 32, d: 25, delay: -15 },
  ],
  'cloud-nine': [
    { k: 'cloud', side: 'l', x: 1, y: 12, d: 50, delay: -8, calm: true },
    { k: 'cloud', side: 'r', x: 1, y: 30, d: 80, delay: -40, calm: true },
    { k: 'cloud', side: 'l', x: 2, y: 56, d: 120, delay: -70, calm: true },
    { k: 'balloon', side: 'l', x: 4, y: 40, d: 7, delay: -2 },
    { k: 'balloon', side: 'r', x: 5, y: 52, d: 7, delay: -5 },
    { k: 'plane', side: 'l', x: 0, y: 20, d: 20, delay: -7 },
  ],
  moonlit: [
    ...range(14, (i) => ({ k: i % 3 ? 'star' : 'star2', side: i % 2 ? 'r' : 'l', x: (i * 23) % 10, y: 4 + ((i * 29) % 70), d: 2 + (i % 4), delay: -i * 0.7, calm: true })),
    ...range(6, (i) => ({ k: 'firefly', side: i % 2 ? 'r' : 'l', x: 1 + ((i * 7) % 8), y: 55 + ((i * 11) % 30), d: 10 + (i % 3) * 2, delay: -i * 2.3 })),
    { k: 'shooting', side: 'r', x: 2, y: 10, d: 18, delay: -5 },
  ],
  'velvet-rose': [
    ...range(10, (i) => ({ k: 'mote', side: i % 2 ? 'r' : 'l', x: (i * 19) % 10, y: 96, d: 12, delay: -i * 1.2, calm: true })),
    ...range(4, (i) => ({ k: 'bubble', side: i % 2 ? 'r' : 'l', x: 2 + i * 2, y: 80, d: 7 + i, delay: -i * 1.7 })),
  ],
};

/** Gutter-only ambient loops for the active theme. Hidden below 900px and on pages that are not moment pages (scene density). */
export function ThemeExtras() {
  const { id } = useVibe();
  return (
    <div className="theme-extras absolute inset-0 overflow-hidden" aria-hidden>
      {SCENES[id].map((it, i) => (
        <span
          key={`${id}-${i}`}
          className={`x ${it.calm ? 'x-calm' : 'x-full'}`}
          style={
            {
              position: 'absolute',
              [it.side === 'l' ? 'left' : 'right']: `${it.x}vw`,
              top: `${it.y}%`,
              '--d': `${it.d}s`,
              '--delay': `${it.delay ?? 0}s`,
              animationName: ANIM[it.k],
              ...SHAPES[it.k],
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
