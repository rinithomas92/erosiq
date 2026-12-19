import { ShieldFrame } from '../shield-parts';

// Rainy café: a warm cream shield with a steaming cup and a few raindrops outside the window.
export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#f1e4d3', bottom: '#cfa985', stroke: '#5a3b2a', glow: '#ffd59a', check: '#3a2418' }} unlocked={unlocked}>
      {!unlocked && (
        <g>
          <path d="M70 118 H130 V146 a22 22 0 0 1 -22 22 H92 a22 22 0 0 1 -22 -22Z" fill="#fff7ec" stroke="#5a3b2a" strokeWidth="4" strokeLinejoin="round" />
          <path d="M130 126 h8 a10 10 0 0 1 0 22 h-8" fill="none" stroke="#5a3b2a" strokeWidth="4" strokeLinecap="round" />
          <path className="sh-steam" d="M88 106 q-6 -8 0 -16 t0 -16" fill="none" stroke="#fff7ec" strokeWidth="4" strokeLinecap="round" />
          <path className="sh-steam" style={{ ['--delay' as string]: '1s' }} d="M108 106 q-6 -8 0 -16 t0 -16" fill="none" stroke="#fff7ec" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {[52, 148, 160].map((x, i) => (
        <path key={x} className="sh-rain" style={{ ['--delay' as string]: `${i * 0.7}s` }} d={`M${x} 52 q-3 6 0 9 q3 -3 0 -9Z`} fill="#7fa6c9" />
      ))}
    </ShieldFrame>
  );
}
