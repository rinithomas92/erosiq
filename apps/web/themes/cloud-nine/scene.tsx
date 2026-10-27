import type { CSSProperties } from 'react';
import { Balloon, C, Cloud, HEART, Plane } from './art';

// Cloud nine scene (spec): clear pastel-blue sky, a soft three-band rainbow on the left with a paper plane and
// dashed trail, puffy clouds at mid-height, a floor of big soft clouds along the bottom edge, and two hot-air
// balloons (pink and butter yellow) as the pair, with one small heart above them.

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <linearGradient id="cn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.sky} />
          <stop offset="1" stopColor={C.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#cn-sky)" />
      <g fill="none" strokeWidth="46">
        <path d="M-20 700A360 360 0 0 1 700 700" stroke={C.rainPink} />
        <path d="M30 700A310 310 0 0 1 650 700" stroke={C.rainButter} />
        <path d="M80 700A260 260 0 0 1 600 700" stroke={C.rainMint} />
      </g>
      <path d="M110 250C250 120 380 120 430 160" fill="none" stroke={C.planeEdge} strokeWidth="5" strokeDasharray="22 16" strokeLinecap="round" />
      <g transform="translate(470 150) rotate(-12)">
        <Plane s={0.9} />
      </g>
      <Cloud x={-60} y={500} s={0.9} />
      <Cloud x={560} y={520} s={0.55} />
      {/* the cloud floor */}
      <Cloud x={-60} y={700} s={1.5} />
      <Cloud x={520} y={760} s={1.7} />
      <Cloud x={1130} y={700} s={1.6} />
    </svg>
  );
}

/** Clouds drifting sideways very slowly (40 s). The balloons bob in the pair. */
export function Ambient() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <g className="amb amb-sideways" style={{ '--d': '40s' } as CSSProperties}>
        <Cloud x={800} y={200} s={0.6} />
      </g>
      <g className="amb amb-sideways" style={{ '--d': '40s', '--delay': '-20s' } as CSSProperties}>
        <Cloud x={1180} y={470} s={0.5} />
      </g>
    </svg>
  );
}

/** The foreground floor of big soft clouds (its own layer, bottom-left). */
export function Prop() {
  return (
    <svg viewBox="0 0 420 240" className="block w-full">
      <Cloud x={-50} y={90} s={1.3} />
      <Cloud x={120} y={140} s={1.1} />
    </svg>
  );
}

/** Two hot-air balloons drifting side by side, a small heart above them. */
export function Pair() {
  return (
    <svg viewBox="0 0 300 260" className="block h-full w-full">
      <g className="amb amb-bob" style={{ '--d': '7s' } as CSSProperties}>
        <g transform="translate(95 100) scale(0.9)">
          <Balloon />
        </g>
      </g>
      <g className="amb amb-bob" style={{ '--d': '9s', '--delay': '-3s' } as CSSProperties}>
        <g transform="translate(210 130) scale(0.9)">
          <Balloon color={C.balloonB} shine={C.balloonBShine} />
        </g>
      </g>
      <path d={HEART} transform="translate(180 18) scale(1.4)" fill={C.heart} />
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="300" fill={C.sky} />
      <g fill="none" strokeWidth="16">
        <path d="M0 230A100 100 0 0 1 200 230" stroke={C.rainPink} />
        <path d="M12 230A88 88 0 0 1 188 230" stroke={C.rainButter} />
        <path d="M24 230A76 76 0 0 1 176 230" stroke={C.rainMint} />
      </g>
      <g transform="translate(270 110) scale(0.5)">
        <Balloon />
      </g>
      <g transform="translate(335 135) scale(0.5)">
        <Balloon color={C.balloonB} shine={C.balloonBShine} />
      </g>
      <Cloud x={-40} y={200} s={0.7} />
      <Cloud x={130} y={220} s={0.8} />
      <Cloud x={290} y={210} s={0.7} />
    </svg>
  );
}
