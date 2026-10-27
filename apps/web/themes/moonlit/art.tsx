// Moonlit art parts: navy night, crescent moon, mountains, a still lake, a camp on the left shore and a rowboat with
// two lanterns as the pair. Original flat illustrations; colours live here, never in UI components.
export const C = {
  skyTop: '#1c2140',
  skyLow: '#242b55',
  mountBack: '#2b3163',
  mountFront: '#222851',
  lake: '#262d58',
  lakeLine: '#8b7f8a',
  moon: '#f5d98b',
  star: '#f4f0ff',
  tent: '#f2a65a',
  tentShade: '#c9783c',
  fire: '#ffb347',
  pine: '#151a38',
  shore: '#1f2547',
  boat: '#8d6aa0',
  lantern: '#ffd271',
  pole: '#b6a0cc',
  dim: '#5b5679',
  firefly: '#e8d48c',
};

/** Four-point sparkle star centred on (0,0), radius r. */
export function Sparkle({ r = 10, fill = C.star }: { r?: number; fill?: string }) {
  const k = r * 0.22;
  return <path d={`M0 ${-r}L${k} ${-k}L${r} 0L${k} ${k}L0 ${r}L${-k} ${k}L${-r} 0L${-k} ${-k}Z`} fill={fill} />;
}

export function Lantern({ lit = true }: { lit?: boolean }) {
  return (
    <g>
      <rect x="-2" y="0" width="4" height="46" fill={C.pole} />
      {lit && <circle cy="-4" r="26" fill={C.lantern} opacity="0.18" />}
      <circle cy="-4" r="15" fill={lit ? C.lantern : 'none'} stroke={lit ? 'none' : C.dim} strokeWidth="3" strokeDasharray={lit ? undefined : '4 4'} />
    </g>
  );
}

export function Boat({ left = true, right = true }: { left?: boolean; right?: boolean }) {
  return (
    <g>
      <g transform="translate(-36 -44)">
        <Lantern lit={left} />
      </g>
      <g transform="translate(36 -44)">
        <Lantern lit={right} />
      </g>
      <path d="M-70 0H70L50 34H-50Z" fill={C.boat} />
    </g>
  );
}

export function Pine({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`} fill={C.pine}>
      <path d="M0 -150L45 -70H20L60 0H-60L-20 -70H-45Z" />
      <rect x="-6" y="0" width="12" height="16" />
    </g>
  );
}

export function Tent() {
  return (
    <g>
      <path d="M-100 0L0 -150L100 0Z" fill={C.tent} />
      <path d="M0 -150L-26 0H26Z" fill={C.tentShade} />
    </g>
  );
}

export function Flame() {
  return <path d="M0 0C-26 0-30 -34-8 -70-6 -52 4 -48 6 -66 30 -40 28 0 0 0Z" fill={C.fire} />;
}
