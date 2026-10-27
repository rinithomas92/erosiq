import type { CSSProperties } from 'react';
import { C, CottonCandy, Foot, Gull, SandHeart, Wheel, WheelStand } from './art';

// Golden boardwalk scene (spec): peach sunset bands with gulls and the sun on the horizon at left, aqua sea with
// wave lines, a wooden pier on the right with a pastel Ferris wheel, sand along the bottom, cotton candy
// bottom-left, and a heart in the sand with two sets of footprints as the pair.

export function Backdrop() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="1600" height="230" fill={C.skyTop} />
      <rect y="230" width="1600" height="290" fill={C.skyLow} />
      <circle cx="310" cy="520" r="128" fill={C.sun} />
      <rect y="520" width="1600" height="190" fill={C.sea} />
      <g transform="translate(480 250)">
        <Gull s={1.2} />
      </g>
      <path d="M80 610q50 -24 100 0t100 0" fill="none" stroke={C.seaLine} strokeWidth="6" strokeLinecap="round" />
      <path d="M520 650q50 -22 100 0t100 0" fill="none" stroke={C.seaLine} strokeWidth="6" strokeLinecap="round" />
      {/* pier with the Ferris wheel */}
      <g transform="translate(1365 330)">
        <WheelStand />
      </g>
      <g transform="translate(1365 318)">
        <Wheel />
      </g>
      <rect x="1080" y="520" width="520" height="30" fill={C.pier} />
      {[1100, 1230, 1360, 1490, 1580].map((x) => (
        <rect key={x} x={x} y="550" width="14" height="150" fill={C.pierPost} />
      ))}
      <path d="M0 700C300 680 600 690 900 700S1400 700 1600 690V900H0Z" fill={C.sand} />
    </svg>
  );
}

/** The wheel turning (60 s a turn), waves shimmering, a gull gliding across every 15 s. */
export function Ambient() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <g transform="translate(1365 318)">
        <g className="amb amb-spin" style={{ '--d': '60s' } as CSSProperties}>
          <Wheel />
        </g>
      </g>
      {[[100, 610], [540, 650], [900, 600]].map(([x, y], i) => (
        <path key={i} className="amb amb-twinkle" style={{ '--d': '5s', '--delay': `${-i * 1.7}s` } as CSSProperties} d={`M${x} ${y}q50 -24 100 0t100 0`} fill="none" stroke={C.seaLine} strokeWidth="6" strokeLinecap="round" />
      ))}
      <g transform="translate(0 150)">
        <g className="amb amb-drift-x" style={{ '--d': '15s' } as CSSProperties}>
          <Gull />
        </g>
      </g>
    </svg>
  );
}

/** Cotton candy on its stick, bottom-left. */
export function Prop() {
  return (
    <svg viewBox="0 0 220 300" className="block w-full">
      <g transform="translate(110 70) scale(0.9)">
        <CottonCandy />
      </g>
    </svg>
  );
}

/** A heart drawn in the sand with two sets of footprints walking toward it. */
export function Pair() {
  return (
    <svg viewBox="0 0 320 240" className="block h-full w-full">
      <g transform="translate(160 95)">
        <SandHeart />
      </g>
      {[[70, 200, -8], [90, 170, -8], [112, 140, -8]].map(([x, y, r], i) => (
        <Foot key={i} x={x!} y={y!} r={r!} />
      ))}
      {[[250, 200, 8], [230, 170, 8], [208, 140, 8]].map(([x, y, r], i) => (
        <Foot key={i} x={x!} y={y!} r={r!} />
      ))}
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="150" fill={C.skyLow} />
      <rect width="400" height="60" fill={C.skyTop} />
      <circle cx="90" cy="140" r="36" fill={C.sun} />
      <rect y="140" width="400" height="60" fill={C.sea} />
      <g transform="translate(320 80) scale(0.3)">
        <Wheel />
      </g>
      <rect x="260" y="140" width="140" height="8" fill={C.pier} />
      <path d="M0 190C100 180 300 185 400 190V300H0Z" fill={C.sand} />
      <g transform="translate(200 235) scale(0.55)">
        <SandHeart />
      </g>
      {[[160, 270, -8], [150, 255, -8], [245, 270, 8], [255, 255, 8]].map(([x, y, r], i) => (
        <g key={i} transform="scale(0.8)">
          <Foot x={x! / 0.8} y={y! / 0.8} r={r!} />
        </g>
      ))}
    </svg>
  );
}
