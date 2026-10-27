import type { CSSProperties } from 'react';
import { Boat, C, Flame, Pine, Sparkle, Tent } from './art';

// Moonlit scene (spec: deep navy with scattered stars, crescent moon top-right, shooting star top-left, layered
// mountain silhouettes, a still lake, tent + campfire + two pines on the left shore, rowboat with two lanterns).

const STARS = [
  [140, 150, 8], [290, 260, 6], [470, 120, 5], [640, 90, 9], [820, 210, 5], [980, 140, 6], [1120, 300, 5], [1250, 120, 7], [360, 400, 5], [1380, 360, 5],
] as const;

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <linearGradient id="ml-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.skyTop} />
          <stop offset="1" stopColor={C.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#ml-sky)" />
      {STARS.map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <Sparkle r={r} />
        </g>
      ))}
      <path d="M1312 100A120 120 0 1 0 1470 270 100 100 0 0 1 1312 100Z" fill={C.moon} />
      <path d="M200 700L480 400 780 640 1040 520 1250 720 1600 700V900H0V780Z" fill={C.mountBack} />
      <path d="M0 780C200 690 360 720 520 740L720 700 1100 640 1300 560 1600 700V900H0Z" fill={C.mountFront} />
      <path d="M0 700C200 660 400 700 560 720V900H0Z" fill={C.shore} />
      <rect y="700" x="520" width="1080" height="200" fill={C.lake} />
      <path d="M1340 730H1480M1380 750H1460M1410 770H1440" stroke={C.lakeLine} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Twinkling stars, drifting fireflies, the campfire flicker and a shooting star every 20 s. */
export function Ambient() {
  const tw = (d: number, delay: number): CSSProperties => ({ '--d': `${d}s`, '--delay': `${delay}s` }) as CSSProperties;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      {STARS.slice(0, 6).map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className="amb amb-twinkle" style={tw(3 + (i % 4), -i)}>
            <Sparkle r={r + 3} />
          </g>
        </g>
      ))}
      {[[300, 640], [900, 720], [1200, 640], [180, 560]].map(([x, y], i) => (
        <circle key={i} className="amb amb-bob" style={tw(8, -i * 2)} cx={x} cy={y} r="5" fill={C.firefly} />
      ))}
      <g transform="translate(560 740)">
        <g className="amb amb-pulse" style={{ '--d': '1.5s' } as CSSProperties}>
          <Flame />
        </g>
      </g>
      <g className="amb" style={{ '--d': '20s', animationName: 'ml-shoot' } as CSSProperties}>
        <path d="M200 120L330 175" stroke={C.moon} strokeWidth="5" strokeLinecap="round" />
        <g transform="translate(340 180)">
          <Sparkle r={16} fill={C.moon} />
        </g>
      </g>
      <style>{`@keyframes ml-shoot{0%,90%{opacity:0;transform:translate(0,0)}92%{opacity:1}100%{opacity:0;transform:translate(160px,70px)}}`}</style>
    </svg>
  );
}

/** Tent, campfire and pines on the left shore. */
export function Prop() {
  return (
    <svg viewBox="0 0 420 260" className="block w-full">
      <g transform="translate(60 250)">
        <Pine />
      </g>
      <g transform="translate(150 250)">
        <Pine s={0.75} />
      </g>
      <g transform="translate(260 250)">
        <Tent />
      </g>
      <g transform="translate(385 250)">
        <g transform="scale(1.1)">
          <Flame />
        </g>
      </g>
    </svg>
  );
}

/** Two lanterns on a small rowboat. */
export function Pair() {
  return (
    <svg viewBox="0 0 300 220" className="block h-full w-full">
      <g className="amb amb-bob" style={{ '--d': '6s' } as CSSProperties}>
        <g transform="translate(150 150) scale(1.2)">
          <Boat />
        </g>
      </g>
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="300" fill={C.skyTop} />
      {[[60, 50], [150, 90], [250, 40], [330, 120]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <Sparkle r={6} />
        </g>
      ))}
      <path d="M330 30A34 34 0 1 0 374 76 28 28 0 0 1 330 30Z" fill={C.moon} />
      <path d="M0 210L90 130 170 190 250 150 330 200 400 190V300H0Z" fill={C.mountBack} />
      <rect y="215" width="400" height="85" fill={C.lake} />
      <g transform="translate(60 240) scale(0.38)">
        <Tent />
      </g>
      <g transform="translate(260 262) scale(0.6)">
        <Boat />
      </g>
    </svg>
  );
}
