import { ShieldFrame } from '../shield-parts';

// Plush picnic: a stitched felt patch in sage, with a cream daisy.
export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#dcebd8', bottom: '#a9cfae', stroke: '#6b4f3a', glow: '#f7e3a0', check: '#4a3426' }} unlocked={unlocked}>
      {!unlocked && (
        <g transform="translate(100 116)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <ellipse key={a} cx="0" cy="-30" rx="11" ry="21" fill="#fffaf0" stroke="#6b4f3a" strokeWidth="2.5" transform={`rotate(${a})`} />
          ))}
          <circle r="15" fill="#f2c76c" stroke="#6b4f3a" strokeWidth="2.5" />
        </g>
      )}
      <circle className="sh-float" cx="52" cy="62" r="5" fill="#fffaf0" stroke="#6b4f3a" strokeWidth="2" />
      <circle className="sh-float" style={{ ['--delay' as string]: '1.5s' }} cx="150" cy="70" r="4" fill="#f2c76c" stroke="#6b4f3a" strokeWidth="2" />
    </ShieldFrame>
  );
}
