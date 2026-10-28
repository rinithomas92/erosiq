import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Original single-line couple illustrations. Strokes and fills come from the active theme's tokens (--art-line,
// --art-stroke, --tint, --accent), so one drawing fits all seven themes; Velvet Rose draws them in fine gold line.
// Steam and the like use the shared .amb classes, so reduced motion and the Decorations setting switch them off.

const LINE: CSSProperties = { stroke: 'var(--art-line)', strokeWidth: 'var(--art-stroke)', strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
const TINT: CSSProperties = { fill: 'var(--tint)' };
const HEART: CSSProperties = { fill: 'var(--accent)', stroke: 'none' };
const steam = (d: number, delay: number) => ({ '--d': `${d}s`, '--delay': `${delay}s` }) as CSSProperties;

function Art({ label, viewBox, className, children }: { label: string; viewBox: string; className?: string; children: ReactNode }) {
  return (
    <svg role="img" aria-label={label} viewBox={viewBox} className={cn('block h-auto w-full', className)}>
      <title>{label}</title>
      <g style={LINE}>{children}</g>
    </svg>
  );
}

/** A couple having coffee and chatting at a small café table (landing page). */
export function CoupleCafe({ className }: { className?: string }) {
  return (
    <Art label="A couple chatting over coffee at a small café table" viewBox="0 0 480 360" className={className}>
      {/* table */}
      <path d="M96 252H384" />
      <path d="M240 252V330M200 330H280" />
      {/* left person */}
      <circle cx="150" cy="118" r="27" />
      <path d="M122 114C124 86 146 80 160 84C172 88 178 100 176 112" />
      <path d="M112 252C108 196 126 168 150 168S192 196 188 252" />
      <path d="M184 206C200 216 214 222 226 224" />
      <path d="M142 126q8 7 16 0" />
      {/* right person */}
      <circle cx="330" cy="118" r="27" />
      <path d="M358 114C356 86 334 80 320 84C308 88 302 100 304 112" />
      <path d="M368 252C372 196 354 168 330 168S288 196 292 252" />
      <path d="M296 206C280 216 266 222 254 224" />
      <path d="M322 126q8 7 16 0" />
      {/* cups with steam */}
      <path style={TINT} d="M206 226h28v16a14 14 0 0 1-28 0z" />
      <path d="M234 230h6a6 6 0 0 1 0 12h-6" />
      <path style={TINT} d="M246 226h28v16a14 14 0 0 1-28 0z" />
      <path d="M274 230h6a6 6 0 0 1 0 12h-6" />
      <path className="amb amb-rise" style={steam(5, 0)} d="M216 214q-6-8 0-16t0-14" />
      <path className="amb amb-rise" style={steam(6, -2)} d="M262 214q6-8 0-16t0-14" />
      {/* a heart above the table */}
      <path style={HEART} d="M240 84c-16-14-32 2-2 24 30-22 14-38 2-24z" transform="translate(0 -22)" />
    </Art>
  );
}

/** A couple sharing earphones (empty states). */
export function CoupleEarphones({ className }: { className?: string }) {
  return (
    <Art label="A couple sharing a pair of earphones" viewBox="0 0 240 180" className={className}>
      <circle cx="92" cy="70" r="24" />
      <circle cx="148" cy="70" r="24" />
      <path d="M62 150C60 112 76 100 92 100S124 112 122 150M118 150C116 112 132 100 148 100S180 112 178 150" />
      <path d="M104 74c6 18 26 18 32 0" />
      <path d="M96 90q24 30 48 0" />
      <path style={HEART} d="M120 28c-10-9-20 1-1 15 19-14 9-24 1-15z" />
    </Art>
  );
}

/** Two hands making a heart (the 404 page). */
export function HandsHeart({ className }: { className?: string }) {
  return (
    <Art label="Two hands making a heart shape" viewBox="0 0 240 180" className={className}>
      <path d="M120 150C70 120 48 96 56 66C64 42 98 44 120 74" />
      <path d="M120 150C170 120 192 96 184 66C176 42 142 44 120 74" />
      <path d="M62 108C50 112 40 126 52 140C64 152 84 150 98 136" />
      <path d="M178 108C190 112 200 126 188 140C176 152 156 150 142 136" />
      <path style={HEART} d="M120 56c-10-9-20 1-1 15 19-14 9-24 1-15z" transform="translate(0 14) scale(1)" />
    </Art>
  );
}

/** A couple reading together on a sofa. */
export function CoupleSofa({ className }: { className?: string }) {
  return (
    <Art label="A couple reading together on a sofa" viewBox="0 0 240 180" className={className}>
      <path d="M30 130V96a14 14 0 0 1 14-14h152a14 14 0 0 1 14 14v34" />
      <path d="M22 130h196v26H22zM40 156v10M200 156v10" />
      <circle cx="96" cy="58" r="18" />
      <circle cx="148" cy="60" r="18" />
      <path d="M78 130c0-30 8-40 18-40s18 10 18 40M130 130c0-30 8-40 18-40s18 10 18 40" />
      <path style={TINT} d="M100 112l20-8 20 8v20l-20-8-20 8z" />
    </Art>
  );
}

/** A couple sharing a dessert (waiting and quiet screens). */
export function CoupleDessert({ className }: { className?: string }) {
  return (
    <Art label="A couple sharing a dessert with two spoons" viewBox="0 0 240 180" className={className}>
      <circle cx="70" cy="62" r="20" />
      <circle cx="170" cy="62" r="20" />
      <path d="M44 150C44 112 56 98 70 98S96 112 96 150M144 150C144 112 156 98 170 98S196 112 196 150" />
      <path style={TINT} d="M96 140h48l-6 22h-36z" />
      <path d="M104 140q16-26 32 0" />
      <path d="M92 118L108 138M148 118L132 138" />
      <path style={HEART} d="M120 70c-8-7-16 1-1 12 15-11 7-19 1-12z" />
    </Art>
  );
}

/** A couple walking their dog (the signed-out pages). */
export function CoupleWalk({ className }: { className?: string }) {
  return (
    <Art label="A couple walking a dog together" viewBox="0 0 240 180" className={className}>
      <circle cx="62" cy="46" r="16" />
      <circle cx="108" cy="46" r="16" />
      <path d="M44 128C42 94 52 80 62 80S82 94 80 128M90 128C88 94 98 80 108 80S128 94 126 128" />
      <path d="M44 128v28M62 128v28M90 128v28M108 128v28" />
      <path d="M78 96q14 8 14 0" />
      <path d="M126 98C148 104 160 122 168 134" />
      <path d="M160 140c0-14 24-14 28-4l18 2v14h-8v-8h-24v8h-8z" />
      <circle cx="190" cy="132" r="3" style={HEART} />
    </Art>
  );
}
