import { ShieldFrame, Sparkle } from '../shield-parts';

// Moonlit: a midnight shield with a crescent moon and a few twinkling stars.
export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#34407a', bottom: '#1a2148', stroke: '#c9d2ff', glow: '#8fa0ff', check: '#fff3c4' }} unlocked={unlocked}>
      {!unlocked && <path d="M120 82 a40 40 0 1 0 14 66 a32 32 0 1 1 -14 -66Z" fill="#fff3c4" stroke="#c9d2ff" strokeWidth="2.5" strokeLinejoin="round" />}
      <Sparkle x={66} y={70} s={0.9} c="#fff3c4" className="sh-twinkle" />
      <Sparkle x={146} y={66} s={0.7} c="#ffffff" className="sh-twinkle" />
      <Sparkle x={140} y={162} s={0.6} c="#c9d2ff" className="sh-twinkle" />
    </ShieldFrame>
  );
}
