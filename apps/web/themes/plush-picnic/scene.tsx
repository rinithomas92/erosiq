import type { CSSProperties } from 'react';
import { Basket, Blanket, Butterfly, C, Daisy, HEART, Kitten, Strawberry, Teddy } from './art';

// Plush picnic scene (spec: soft blue sky with a big friendly sun and puffy clouds, two layers of meadow green, a
// picnic basket on the left, daisies bottom-left, a teddy and a kitten on a pink gingham blanket as the pair).

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={C.cloud}>
      <rect x="0" y="62" width="250" height="56" rx="28" />
      <circle cx="90" cy="58" r="52" />
      <circle cx="168" cy="72" r="36" />
    </g>
  );
}

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <linearGradient id="pp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.skyTop} />
          <stop offset="1" stopColor={C.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#pp-sky)" />
      <circle cx="1450" cy="145" r="100" fill={C.sun} />
      <Cloud x={150} y={90} />
      <Cloud x={740} y={50} s={0.55} />
      <path d="M0 520C300 470 600 460 900 520S1400 640 1600 480V900H0Z" fill={C.hillBack} />
      <g transform="translate(370 700)">
        <Basket />
      </g>
      <path d="M0 740C300 710 700 720 1000 760S1400 790 1600 760V900H0Z" fill={C.hillFront} />
    </svg>
  );
}

/** Two butterflies looping (8 s). The heart and the tail live in the pair. */
export function Ambient() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <g transform="translate(360 340)">
        <g className="amb amb-sway" style={{ '--d': '8s' } as CSSProperties}>
          <g className="amb amb-bob" style={{ '--d': '8s' } as CSSProperties}>
            <Butterfly />
          </g>
        </g>
      </g>
      <g transform="translate(1210 300)">
        <g className="amb amb-sway" style={{ '--d': '8s', '--delay': '-4s' } as CSSProperties}>
          <g className="amb amb-bob" style={{ '--d': '8s', '--delay': '-4s' } as CSSProperties}>
            <Butterfly color={C.wingY} />
          </g>
        </g>
      </g>
    </svg>
  );
}

/** White and yellow daisies with leaves, bottom-left. */
export function Prop() {
  return (
    <svg viewBox="0 0 320 250" className="block w-full">
      <path d="M60 250C60 210 70 190 70 160M170 250C170 220 160 200 160 190" stroke={C.stem} strokeWidth="8" fill="none" strokeLinecap="round" />
      <ellipse cx="30" cy="205" rx="30" ry="12" transform="rotate(-50 30 205)" fill={C.leaf} />
      <ellipse cx="130" cy="225" rx="26" ry="10" transform="rotate(-40 130 225)" fill={C.leaf} />
      <Daisy x={70} y={150} r={40} />
      <Daisy x={165} y={185} r={34} color={C.daisyY} />
      <Daisy x={20} y={235} r={24} />
    </svg>
  );
}

/** A teddy and a kitten on a pink gingham blanket, a small heart floating between them, strawberries. */
export function Pair() {
  return (
    <svg viewBox="0 0 320 240" className="block h-full w-full">
      <g transform="translate(160 170)">
        <Blanket />
      </g>
      <g transform="translate(110 130) scale(0.7)">
        <Teddy />
      </g>
      <g transform="translate(222 134) scale(0.68)">
        <Kitten />
      </g>
      <g className="amb amb-bob" style={{ '--d': '5s' } as CSSProperties}>
        <path d={HEART} transform="translate(166 70) scale(1.6)" fill={C.heart} />
      </g>
      <g transform="translate(120 190)">
        <Strawberry />
      </g>
      <g transform="translate(150 200)">
        <Strawberry s={0.9} />
      </g>
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="300" fill={C.skyTop} />
      <circle cx="350" cy="50" r="30" fill={C.sun} />
      <Cloud x={30} y={20} s={0.35} />
      <path d="M0 170C100 150 220 150 320 175S380 190 400 170V300H0Z" fill={C.hillBack} />
      <path d="M0 240C120 225 260 235 400 235V300H0Z" fill={C.hillFront} />
      <g transform="translate(200 215) scale(0.72)">
        <Blanket />
      </g>
      <g transform="translate(160 180) scale(0.5)">
        <Teddy />
      </g>
      <g transform="translate(245 182) scale(0.48)">
        <Kitten />
      </g>
    </svg>
  );
}
