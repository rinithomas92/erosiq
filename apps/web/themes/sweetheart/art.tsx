// Sweetheart art parts, shared by the scene and the moments. Original flat illustrations: blush sky, rolling hills,
// a cherry blossom tree, sealed love letters. Colours live here (illustration files), never in UI components.
export const HEART = 'M0 9C-12 0-9-10-3-10-1-10 0-8 0-7 0-8 1-10 3-10 9-10 12 0 0 9Z';

export const C = {
  sky: '#fbd9e2',
  skyTop: '#fde8ee',
  cloud: '#ffffff',
  hillBack: '#f5c6d4',
  hillFront: '#eda9bb',
  trunk: '#8f6d5d',
  bloomA: '#f4a9bd',
  bloomB: '#f7bfcd',
  bloomC: '#f9d3dc',
  paper: '#fffdfb',
  edge: '#d9b38c',
  seal: '#c94a63',
  sealDark: '#a93a52',
  petal: '#f59db5',
  leaf: '#9db9a0',
  gold: '#f2c76c',
  ink: '#8a5a72',
};

/** A sealed letter centred on (0,0), about 130 x 88. */
export function Letter({ seal = true }: { seal?: boolean }) {
  return (
    <g>
      <rect x="-65" y="-44" width="130" height="88" rx="8" fill={C.paper} stroke={C.edge} strokeWidth="4" />
      <path d="M-62 -40 L0 8 L62 -40" fill="none" stroke={C.edge} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      {seal && <path d={HEART} transform="translate(0 6) scale(1.5)" fill={C.seal} />}
    </g>
  );
}

export function Blossom({ x, y, r = 22, color = '#ffffff' }: { x: number; y: number; r?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={0} cy={-r * 0.62} r={r * 0.5} fill={color} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.3} fill={C.gold} />
    </g>
  );
}
