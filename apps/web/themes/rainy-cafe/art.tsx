import type { CSSProperties } from 'react';
// Rainy café art parts: two mugs with latte-art hearts, steam, a rainy window, a plant, books and a croissant.
// Seasonal variants (spec): Monsoon (June to September) chai glasses and heavier rain; Winter (December to February)
// snow and cocoa with marshmallows; otherwise coffee and light rain. Colours live here, never in UI components.
export const HEART = 'M0 9C-12 0-9-10-3-10-1-10 0-8 0-7 0-8 1-10 3-10 9-10 12 0 0 9Z';

export type Season = 'monsoon' | 'winter' | 'everyday';

export function seasonOf(date = new Date()): Season {
  const m = date.getMonth() + 1;
  if (m >= 6 && m <= 9) return 'monsoon';
  if (m === 12 || m <= 2) return 'winter';
  return 'everyday';
}

export const C = {
  wall: '#f3e4d4',
  frame: '#fffaf3',
  glass: '#aec5db',
  hill: '#9bb0cb',
  hillFar: '#b9cce0',
  rain: '#ffffff',
  light: '#ffd36e',
  string: '#8a7360',
  counter: '#c9a886',
  counterEdge: '#b68f70',
  mugA: '#f2c79b',
  mugB: '#f5b8c8',
  coffee: '#8c5a3c',
  foam: '#fbeedd',
  steam: '#a39789',
  heart: '#e07a6b',
  pot: '#df7a68',
  leaf: '#7ea37b',
  bookA: '#f5b7c8',
  bookB: '#b9d3e8',
  croissant: '#e9b062',
  chai: '#e2a05a',
  glassRim: '#fff6ea',
  cocoa: '#6b4030',
  marsh: '#fff7f0',
  paper: '#fffbf6',
  ink: '#6e5546',
};

/** A mug centred on its base at (0,0), about 110 wide: coffee with a latte heart. */
export function Mug({ color = C.mugA, steam = true }: { color?: string; steam?: boolean }) {
  return (
    <g>
      {steam && <Steam />}
      <path d="M52 -62h22a24 24 0 0 1 0 48H50" fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" />
      <path d="M-52 -78H52V-36A38 38 0 0 1 14 0H-14A38 38 0 0 1 -52 -36Z" fill={color} />
      <ellipse cx="0" cy="-78" rx="52" ry="12" fill={C.coffee} />
      <path d={HEART} transform="translate(0 -78) scale(1.1,0.55)" fill={C.foam} />
    </g>
  );
}

/** A chai glass (Monsoon): a straight tumbler with tea and a rim. */
export function ChaiGlass() {
  return (
    <g>
      <Steam />
      <path d="M-34 -84H34L28 0H-28Z" fill={C.glassRim} fillOpacity="0.55" stroke={C.glassRim} strokeWidth="4" strokeLinejoin="round" />
      <path d="M-30 -66H30L26 -4H-26Z" fill={C.chai} />
      <path d={HEART} transform="translate(0 -66) scale(0.9,0.5)" fill={C.foam} />
    </g>
  );
}

/** Cocoa with marshmallows (Winter). */
export function Cocoa({ color = C.mugB }: { color?: string }) {
  return (
    <g>
      <Steam />
      <path d="M52 -62h22a24 24 0 0 1 0 48H50" fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" />
      <path d="M-52 -78H52V-36A38 38 0 0 1 14 0H-14A38 38 0 0 1 -52 -36Z" fill={color} />
      <ellipse cx="0" cy="-78" rx="52" ry="12" fill={C.cocoa} />
      <circle cx="-16" cy="-82" r="11" fill={C.marsh} />
      <circle cx="12" cy="-84" r="10" fill={C.marsh} />
      <circle cx="30" cy="-79" r="8" fill={C.marsh} />
    </g>
  );
}

/** The right vessel for the season; `alt` picks the second colour. */
export function Vessel({ season, alt = false }: { season: Season; alt?: boolean }) {
  if (season === 'monsoon') return <ChaiGlass />;
  if (season === 'winter') return <Cocoa color={alt ? C.mugB : C.mugA} />;
  return <Mug color={alt ? C.mugB : C.mugA} />;
}

export function Steam({ x = 0 }: { x?: number }) {
  return (
    <g transform={`translate(${x} -96)`} fill="none" stroke={C.steam} strokeWidth="6" strokeLinecap="round">
      {/* Steam curls rise 8px and fade (4s). Calm keeps them. */}
      <path className="rc rc-steam calm" style={{ '--d': '4s', '--delay': '-0.6s' } as CSSProperties} d="M-14 0C-26 -14 -2 -26 -14 -42" />
      <path className="rc rc-steam calm" style={{ '--d': '4s', '--delay': '-2.6s' } as CSSProperties} d="M14 0C2 -14 26 -26 14 -42" />
    </g>
  );
}

export function Plant() {
  return (
    <g>
      <path d="M0 -70C-30 -130 -34 -170 -22 -200M0 -70C10 -130 16 -170 8 -210M0 -70C34 -100 56 -130 66 -160" fill="none" stroke={C.leaf} strokeWidth="12" strokeLinecap="round" />
      <rect x="-42" y="-70" width="84" height="84" rx="12" fill={C.pot} />
    </g>
  );
}

export function Books() {
  return (
    <g>
      <rect x="-60" y="-34" width="120" height="34" rx="5" fill={C.bookB} />
      <rect x="-52" y="-66" width="108" height="32" rx="5" fill={C.bookA} />
    </g>
  );
}

export function Croissant() {
  return <path d="M-48 0C-40 -34 40 -34 48 0 30 -14 -30 -14 -48 0Z" fill={C.croissant} />;
}
