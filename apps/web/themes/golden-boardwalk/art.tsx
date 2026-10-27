// Golden boardwalk art parts: peach sunset, aqua sea, a pier with a pastel Ferris wheel, sand with a heart and
// two sets of footprints, cotton candy. Colours live here, never in UI components.
export const C = {
  skyTop: '#ffd5c0',
  skyLow: '#ffe3d1',
  sun: '#ffb287',
  sea: '#9fd5e0',
  seaLine: '#e6f6f8',
  sand: '#f6ddb3',
  sandDark: '#e7c68f',
  heart: '#d9a56d',
  foot: '#e7c68f',
  pier: '#b98c68',
  pierPost: '#a07454',
  wheelRim: '#b48be0',
  wheelSpoke: '#dccaf2',
  cabins: ['#7ec6d9', '#fdd170', '#f59ab4', '#b6e2a1'],
  gull: '#7d8fa0',
  candy: '#f7b8d4',
  stick: '#e8d3b0',
  castle: '#ecc98f',
  castleDark: '#d4a96b',
  bottle: '#bfe6ee',
  paper: '#fffaf5',
  flag: '#f28c6b',
};

const HEART_LINE = 'M0 46C-60 4-52-44-24-44-8-44 0-30 0-24 0-30 8-44 24-44 52-44 60 4 0 46Z';

export function SandHeart({ s = 1 }: { s?: number }) {
  return <path d={HEART_LINE} transform={`scale(${s})`} fill="none" stroke={C.heart} strokeWidth="9" strokeLinejoin="round" />;
}

export function Foot({ x, y, r = 0 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`} fill={C.foot}>
      <ellipse cx="0" cy="0" rx="9" ry="14" />
      <ellipse cx="2" cy="-20" rx="5" ry="6" />
    </g>
  );
}

/** A Ferris wheel centred on (0,0), radius 120, eight cabins; the rim and spokes can spin as one group. */
export function Wheel({ cabins = 8 }: { cabins?: number }) {
  return (
    <g>
      <circle r="120" fill="none" stroke={C.wheelRim} strokeWidth="9" />
      <g stroke={C.wheelSpoke} strokeWidth="4">
        {[0, 45, 90, 135].map((a) => (
          <path key={a} d="M-120 0H120" transform={`rotate(${a})`} />
        ))}
      </g>
      {Array.from({ length: cabins }, (_, i) => {
        const a = (i / cabins) * Math.PI * 2;
        return <circle key={i} cx={Math.sin(a) * 120} cy={-Math.cos(a) * 120} r="17" fill={C.cabins[i % 4]} />;
      })}
    </g>
  );
}

export function WheelStand() {
  return <path d="M-6 0L-62 150H-40L0 28 40 150H62L6 0Z" fill={C.wheelRim} />;
}

export function Gull({ s = 1 }: { s?: number }) {
  return <path d="M-34 6Q-17 -14 0 4Q17 -14 34 6" fill="none" stroke={C.gull} strokeWidth="6" strokeLinecap="round" transform={`scale(${s})`} />;
}

export function CottonCandy() {
  return (
    <g>
      <path d="M-4 40L-14 250" stroke={C.stick} strokeWidth="12" strokeLinecap="round" />
      <circle cx="0" cy="-30" r="58" fill={C.candy} />
      <circle cx="-48" cy="2" r="34" fill={C.candy} />
      <circle cx="46" cy="4" r="34" fill={C.candy} />
      <rect x="-70" y="0" width="140" height="42" rx="21" fill={C.candy} />
    </g>
  );
}

export function Sandcastle() {
  return (
    <g>
      <rect x="-60" y="-40" width="120" height="60" fill={C.castle} />
      <rect x="-72" y="-70" width="40" height="90" fill={C.castle} />
      <rect x="32" y="-70" width="40" height="90" fill={C.castle} />
      <path d="M-72 -70h12v-12h12v12h16v-12h12v12M32 -70h12v-12h12v12h16" fill="none" stroke={C.castleDark} strokeWidth="5" />
      <rect x="-14" y="-12" width="28" height="32" rx="14" fill={C.castleDark} />
      <path d="M0 -70V-104" stroke={C.pier} strokeWidth="4" />
      <path d="M0 -104l24 8-24 8Z" fill={C.flag} />
    </g>
  );
}
