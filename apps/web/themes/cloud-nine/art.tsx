// Cloud nine art parts: pastel sky, a three-band rainbow, puffy clouds, two hot-air balloons, a paper plane with a
// dashed trail. Hearts: one small heart above the balloons and nowhere else (spec). Colours live here only.
export const HEART = 'M0 9C-12 0-9-10-3-10-1-10 0-8 0-7 0-8 1-10 3-10 9-10 12 0 0 9Z';

export const C = {
  sky: '#d3e6f8',
  skyLow: '#e4f0fb',
  cloud: '#ffffff',
  rainPink: '#f8b9c9',
  rainButter: '#fedf8e',
  rainMint: '#bfe2c8',
  balloonA: '#f59ab0',
  balloonAShine: '#fbd0da',
  balloonB: '#fdd171',
  balloonBShine: '#fee8b0',
  basket: '#c8955c',
  rope: '#9aa8c6',
  plane: '#ffffff',
  planeEdge: '#9aa8c6',
  heart: '#e0587a',
};

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={C.cloud}>
      <rect x="0" y="70" width="300" height="70" rx="35" />
      <circle cx="105" cy="68" r="62" />
      <circle cx="195" cy="86" r="44" />
    </g>
  );
}

/** A hot-air balloon with its basket hanging from (0,0) at the envelope centre; about 90 wide, 150 tall. */
export function Balloon({ color = C.balloonA, shine = C.balloonAShine }: { color?: string; shine?: string }) {
  return (
    <g>
      <path d="M-28 52L-18 96M28 52L18 96" stroke={C.rope} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="0" cy="0" rx="46" ry="58" fill={color} />
      <path d="M-8 -56C-26 -20 -20 26 -4 56" fill="none" stroke={shine} strokeWidth="8" strokeLinecap="round" />
      <rect x="-20" y="94" width="40" height="30" rx="7" fill={C.basket} />
    </g>
  );
}

export function Plane({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <path d="M-60 -6L60 -34 6 40 -4 8Z" fill={C.plane} stroke={C.planeEdge} strokeWidth="5" strokeLinejoin="round" />
      <path d="M-4 8L60 -34" stroke={C.planeEdge} strokeWidth="4" />
    </g>
  );
}
