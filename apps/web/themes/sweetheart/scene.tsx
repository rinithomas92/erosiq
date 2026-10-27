import type { CSSProperties } from 'react';
import { Blossom, C, HEART, Letter } from './art';

// Sweetheart scene (spec: blush sky with soft clouds and a heart-shaped cloud, two rolling pink hills, a cherry
// blossom tree on the right edge, blossom branch bottom-left, two sealed letters as the pair).

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={C.cloud}>
      <rect x="0" y="60" width="250" height="56" rx="28" />
      <circle cx="90" cy="56" r="52" />
      <circle cx="165" cy="70" r="36" />
    </g>
  );
}

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.skyTop} />
          <stop offset="1" stopColor={C.sky} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sw-sky)" />
      <Cloud x={150} y={150} />
      <Cloud x={1010} y={40} s={0.7} />
      <path d="M0 720C260 640 520 620 800 690S1300 780 1600 700V900H0Z" fill={C.hillBack} />
      <path d="M0 800C300 740 560 760 860 810S1330 850 1600 790V900H0Z" fill={C.hillFront} />
      {/* cherry blossom tree on the right edge */}
      <rect x="1530" y="470" width="34" height="320" fill={C.trunk} />
      <circle cx="1500" cy="330" r="150" fill={C.bloomB} />
      <circle cx="1590" cy="250" r="130" fill={C.bloomA} />
      <circle cx="1440" cy="440" r="95" fill={C.bloomC} />
      <circle cx="1580" cy="470" r="90" fill={C.bloomB} />
    </svg>
  );
}

/** Heart cloud and falling petals: the slow ambient layer, only on moment pages. */
export function Ambient() {
  const petals = [
    { x: 8, d: 10, delay: 0, s: 1 },
    { x: 28, d: 12, delay: -4, s: 0.8 },
    { x: 48, d: 11, delay: -7, s: 1.1 },
    { x: 66, d: 13, delay: -2, s: 0.9 },
  ];
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <g className="amb amb-sideways" style={{ '--d': '40s' } as CSSProperties}>
        <path d={HEART} transform="translate(1110 120) scale(7)" fill={C.cloud} />
      </g>
      {petals.map((p, i) => (
        <g key={i} transform={`translate(${p.x * 16} 0)`}>
          <ellipse className="amb amb-drift-diag" style={{ '--d': `${p.d}s`, '--delay': `${p.delay}s` } as CSSProperties} cx="0" cy="0" rx={14 * p.s} ry={8 * p.s} fill={C.petal} />
        </g>
      ))}
    </svg>
  );
}

export function Prop() {
  return (
    <svg viewBox="0 0 320 250" className="block w-full">
      <path d="M-10 190C60 170 120 190 190 230 230 250 280 250 330 240" fill="none" stroke={C.trunk} strokeWidth="14" strokeLinecap="round" />
      <ellipse cx="150" cy="175" rx="34" ry="14" transform="rotate(-35 150 175)" fill={C.leaf} />
      <ellipse cx="225" cy="215" rx="30" ry="12" transform="rotate(-60 225 215)" fill={C.leaf} />
      <Blossom x={70} y={150} r={34} />
      <Blossom x={140} y={205} r={28} color="#f9d3dc" />
      <Blossom x={238} y={232} r={24} />
    </svg>
  );
}

/** Two sealed love letters floating side by side. */
export function Pair() {
  return (
    <svg viewBox="0 0 300 220" className="block h-full w-full">
      <g className="amb amb-bob" style={{ '--d': '6s' } as CSSProperties}>
        <g transform="translate(95 125) rotate(-10)">
          <Letter />
        </g>
      </g>
      <g className="amb amb-bob" style={{ '--d': '6s', '--delay': '-2.4s' } as CSSProperties}>
        <g transform="translate(200 95) rotate(8)">
          <Letter />
        </g>
      </g>
    </svg>
  );
}

/** Picker tile: sky, hills, the tree and the letters in a 4:3 frame. */
export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="300" fill={C.sky} />
      <Cloud x={20} y={20} s={0.38} />
      <path d="M0 215C90 190 170 195 250 215S350 235 400 210V300H0Z" fill={C.hillBack} />
      <path d="M0 255C100 235 200 245 300 260S370 265 400 250V300H0Z" fill={C.hillFront} />
      <rect x="372" y="150" width="12" height="100" fill={C.trunk} />
      <circle cx="372" cy="110" r="50" fill={C.bloomB} />
      <circle cx="400" cy="85" r="42" fill={C.bloomA} />
      <g transform="translate(150 150) rotate(-10) scale(0.7)">
        <Letter />
      </g>
      <g transform="translate(250 130) rotate(8) scale(0.7)">
        <Letter />
      </g>
    </svg>
  );
}
