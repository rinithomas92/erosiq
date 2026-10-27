import type { CSSProperties } from 'react';
import { C, Fan, Flute, Rose, Sparkle } from './art';

// Velvet Rose scene (spec): near-black with a faint warm wine glow in the middle, two deep red silk drapes (top-left
// and bottom-right) with a pink sheen, gold art-deco fans in the other two corners and a hairline gold frame at low
// opacity, a long-stem gold line-art rose bottom-left, and two champagne flutes clinking under a sparkle as the pair.

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <radialGradient id="vr-glow" cx="50%" cy="52%" r="60%">
          <stop offset="0" stopColor={C.glow} />
          <stop offset="1" stopColor={C.black} />
        </radialGradient>
        <linearGradient id="vr-silk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.silkDark} />
          <stop offset="0.55" stopColor={C.silkMid} />
          <stop offset="1" stopColor={C.silkLight} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#vr-glow)" />
      {/* silk, top-left */}
      <path d="M0 0H430C390 120 300 190 250 300 200 410 120 520 0 560Z" fill="url(#vr-silk)" />
      <path d="M390 0C340 130 260 200 210 310 160 410 90 500 0 540" fill="none" stroke={C.sheen} strokeWidth="14" opacity="0.35" strokeLinecap="round" />
      {/* silk, bottom-right */}
      <path d="M1600 900H1080C1240 880 1340 800 1420 730 1500 660 1550 650 1600 640Z" fill="url(#vr-silk)" />
      <path d="M1130 900C1260 870 1350 800 1440 730 1510 676 1560 662 1600 654" fill="none" stroke={C.sheen} strokeWidth="12" opacity="0.35" strokeLinecap="round" />
      {/* art-deco fans in the other two corners, and the hairline frame */}
      <g opacity="0.22" transform="translate(1600 0) scale(-1 1)">
        <Fan />
      </g>
      <g opacity="0.22" transform="translate(0 900) scale(1 -1)">
        <Fan />
      </g>
      <rect x="40" y="40" width="1520" height="820" fill="none" stroke={C.gold} strokeWidth="1" opacity="0.3" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The silk sheen drifting very slowly (20 s) and a few gold specks floating. */
export function Ambient() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <path className="amb amb-sideways" style={{ '--d': '20s' } as CSSProperties} d="M390 0C340 130 260 200 210 310" fill="none" stroke={C.sheen} strokeWidth="10" opacity="0.3" strokeLinecap="round" />
      {[[420, 380], [1180, 260], [900, 700], [250, 780], [1330, 500]].map(([x, y], i) => (
        <circle key={i} className="amb amb-bob" style={{ '--d': `${7 + i}s`, '--delay': `${-i * 1.5}s` } as CSSProperties} cx={x} cy={y} r="3" fill={C.gold} opacity="0.6" />
      ))}
    </svg>
  );
}

/** One long-stem rose in gold line art, bottom-left. */
export function Prop() {
  return (
    <svg viewBox="0 0 240 420" className="block w-full">
      <g transform="translate(110 100) scale(0.9)">
        <Rose />
      </g>
    </svg>
  );
}

/** Two champagne flutes in gold line art, clinking under a gold sparkle, with a soft champagne glow behind them. */
export function Pair() {
  return (
    <svg viewBox="0 0 320 260" className="block h-full w-full">
      <defs>
        <radialGradient id="vr-flute-glow">
          <stop offset="0" stopColor={C.gold} stopOpacity="0.28" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="120" r="130" fill="url(#vr-flute-glow)" />
      <g transform="translate(108 232) scale(0.9)">
        <Flute tilt={9} />
      </g>
      <g transform="translate(212 232) scale(0.9)">
        <Flute tilt={-9} />
      </g>
      <g transform="translate(160 62)">
        <g className="amb amb-twinkle" style={{ '--d': '8s' } as CSSProperties}>
          <Sparkle />
        </g>
      </g>
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <radialGradient id="vr-tile" cx="50%" cy="55%" r="65%">
          <stop offset="0" stopColor={C.glow} />
          <stop offset="1" stopColor={C.black} />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#vr-tile)" />
      <path d="M0 0H110C90 40 50 70 0 90Z" fill={C.silkMid} />
      <path d="M400 300H290C340 285 380 260 400 240Z" fill={C.silkMid} />
      <rect x="10" y="10" width="380" height="280" fill="none" stroke={C.gold} strokeWidth="1" opacity="0.4" />
      <g transform="translate(168 250) scale(0.58)">
        <Flute tilt={9} />
      </g>
      <g transform="translate(232 250) scale(0.58)">
        <Flute tilt={-9} />
      </g>
      <g transform="translate(200 120)">
        <Sparkle r={10} />
      </g>
    </svg>
  );
}
