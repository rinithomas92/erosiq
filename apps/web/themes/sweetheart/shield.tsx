import { ShieldFrame, Sparkle } from '../shield-parts';

// Sweetheart: a blush shield with a plump heart and two small hearts floating up.
const HEART = 'M0 9C-12 0-9-10-3-10-1-10 0-8 0-7 0-8 1-10 3-10 9-10 12 0 0 9Z';

export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#fde8ee', bottom: '#f4a9bd', stroke: '#8a5a72', glow: '#f59db5', check: '#48283f' }} unlocked={unlocked}>
      {!unlocked && <path d={HEART} transform="translate(100 118) scale(5.4)" fill="#e2587a" stroke="#8a5a72" strokeWidth="0.5" strokeLinejoin="round" />}
      <path className="sh-float" d={HEART} transform="translate(60 70) scale(1.4)" fill="#f59db5" />
      <path className="sh-float" style={{ ['--delay' as string]: '1.2s' }} d={HEART} transform="translate(142 84) scale(1.1)" fill="#f9d3dc" />
      <Sparkle x={150} y={44} s={0.8} c="#fffdfb" className="sh-twinkle" />
    </ShieldFrame>
  );
}
