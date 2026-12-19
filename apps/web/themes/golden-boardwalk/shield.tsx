import { ShieldFrame } from '../shield-parts';

// Golden boardwalk: a sunset shield with the sun on the horizon and the Ferris wheel on the pier.
export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#ffe2b8', bottom: '#ff9e7a', stroke: '#7a3b2a', glow: '#ffd27a', check: '#5a2418' }} unlocked={unlocked}>
      {!unlocked && (
        <g>
          <circle cx="100" cy="132" r="26" fill="#ffd27a" stroke="#7a3b2a" strokeWidth="3" />
          <g className="sh-wheel" transform="translate(100 96)">
            <circle r="22" fill="none" stroke="#7a3b2a" strokeWidth="3" />
            {[0, 45, 90, 135].map((a) => (
              <line key={a} x1="0" y1="-22" x2="0" y2="22" stroke="#7a3b2a" strokeWidth="2" transform={`rotate(${a})`} />
            ))}
          </g>
          <path d="M44 150 q14 -9 28 0 t28 0 t28 0 t28 0 V168 H44Z" fill="#4f9bb8" stroke="#7a3b2a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 172 q14 -9 28 0 t28 0 t28 0 t28 0" fill="none" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      <path className="sh-float" d="M58 64 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#7a3b2a" strokeWidth="2.5" strokeLinecap="round" />
    </ShieldFrame>
  );
}
