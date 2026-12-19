import { ShieldFrame } from '../shield-parts';

// Cloud nine: a sky-blue shield resting on a soft cloud, with a small rainbow.
const BANDS: [string, number][] = [
  ['#f59db5', 46],
  ['#f7d070', 38],
  ['#9ad7b4', 30],
];

export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#e4f2ff', bottom: '#a8d4ff', stroke: '#4a6fa5', glow: '#ffffff', check: '#2f4a78' }} unlocked={unlocked}>
      {!unlocked && (
        <g>
          {BANDS.map(([c, r]) => (
            <path key={c} d={`M${100 - r} 126 a${r} ${r} 0 0 1 ${r * 2} 0`} fill="none" stroke={c} strokeWidth="8" strokeLinecap="round" />
          ))}
          <path d="M52 156 a20 20 0 0 1 14 -34 a26 26 0 0 1 50 -2 a18 18 0 0 1 28 22 a16 16 0 0 1 -6 14Z" fill="#ffffff" stroke="#4a6fa5" strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      )}
      <g className="sh-float">
        <circle cx="56" cy="60" r="5" fill="#ffffff" stroke="#4a6fa5" strokeWidth="2" />
        <circle cx="146" cy="70" r="4" fill="#ffffff" stroke="#4a6fa5" strokeWidth="2" />
      </g>
    </ShieldFrame>
  );
}
