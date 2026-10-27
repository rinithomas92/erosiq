import type { CSSProperties } from 'react';

// Velvet Rose art parts: fine gold line art (champagne flutes, a long-stem rose, art-deco fans) and deep red silk.
// Vector only, so the whole theme ships as inline SVG. Colours live here, never in UI components.
export const C = {
  gold: '#d4af6a',
  goldLight: '#ecd49a',
  goldDeep: '#b8924a',
  wine: '#3a0c16',
  wineBloom: '#5a1020',
  black: '#0b0708',
  glow: '#3b1a1c',
  silkDark: '#6e0f1d',
  silkMid: '#a3142a',
  silkLight: '#c4283f',
  sheen: '#e68a9c',
  bubble: '#f4e3b8',
  envelope: '#17100f',
};

/** One flute centred on its base at (0,0), leaning by `tilt` degrees; `filled` adds champagne with bubbles. */
export function Flute({ filled = true, tilt = 0 }: { filled?: boolean; tilt?: number }) {
  return (
    <g transform={`rotate(${tilt})`}>
      <path d="M-18 -170L18 -170 13 -96Q0 -70 -13 -96Z" fill="none" stroke={C.gold} strokeWidth="3" strokeLinejoin="round" />
      {filled && <path d="M-16 -140L16 -140 13 -96Q0 -70 -13 -96Z" fill={C.gold} fillOpacity="0.32" />}
      <path d="M0 -76V-8M-30 0Q0 -10 30 0Q0 6 -30 0" fill="none" stroke={C.gold} strokeWidth="3" strokeLinecap="round" />
      {filled &&
        [[-5, -118], [4, -108], [-2, -128], [6, -126]].map(([x, y], i) => (
          <circle key={i} className="amb amb-rise" cx={x} cy={y} r="2" fill={C.bubble} style={{ '--d': '6s', '--delay': `${-i * 1.4}s` } as CSSProperties} />
        ))}
    </g>
  );
}

export function Sparkle({ r = 14 }: { r?: number }) {
  const k = r * 0.2;
  return <path d={`M0 ${-r}L${k} ${-k}L${r} 0L${k} ${k}L0 ${r}L${-k} ${k}L${-r} 0L${-k} ${-k}Z`} fill={C.goldLight} />;
}

/** A long-stem rose in gold line art, its bloom filled with deep wine; `open` scales the bloom (0 to 1). */
export function Rose({ bloom = 1 }: { bloom?: number }) {
  return (
    <g fill="none" stroke={C.gold} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M0 0C14 70 30 150 60 330" />
      <path d="M40 220C60 190 100 170 130 168 108 196 80 214 40 220Z" />
      <path d="M52 290C20 296-20 300-60 296 -30 280 10 278 52 290Z" />
      <g transform={`translate(0 -2) scale(${bloom})`}>
        <circle cx="0" cy="-6" r="56" fill={C.wine} />
        <path d="M-52 -14C-48 -60 -4 -78 28 -64 56 -52 58 -14 38 6" />
        <path d="M-30 -22C-26 -50 6 -56 22 -40 34 -26 26 -8 8 -8 -6 -8 -10 -26 4 -28" />
        <path d="M-40 18C-20 46 18 50 40 22" />
      </g>
    </g>
  );
}

/** Art-deco fan: concentric arcs and rays from the corner point (0,0), radius 260. */
export function Fan() {
  return (
    <g fill="none" stroke={C.gold} strokeWidth="1.4">
      {[70, 130, 190, 250].map((r) => (
        <path key={r} d={`M${r} 0A${r} ${r} 0 0 1 0 ${r}`} />
      ))}
      {Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * (Math.PI / 2);
        return <path key={i} d={`M0 0L${Math.cos(a) * 260} ${Math.sin(a) * 260}`} />;
      })}
    </g>
  );
}

export function Envelope() {
  return (
    <g>
      <rect x="-70" y="-46" width="140" height="92" rx="3" fill={C.envelope} stroke={C.gold} strokeWidth="2.5" />
      <path d="M-68 -44L0 8 68 -44" fill="none" stroke={C.gold} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="0" cy="8" r="14" fill={C.goldDeep} stroke={C.goldLight} strokeWidth="2" />
      <path d="M0 -2L6 8 0 18 -6 8Z" fill={C.goldLight} />
    </g>
  );
}
