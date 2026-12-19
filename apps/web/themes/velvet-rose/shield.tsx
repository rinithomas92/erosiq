import { ShieldFrame } from '../shield-parts';

// Velvet Rose: black and wine silk with fine gold line art: an art-deco fan and a single rose.
const GOLD = '#d4af6a';
const SHIELD_INNER = 'M100 22 L164 46 V108 C164 152 136 188 100 204 C64 188 36 152 36 108 V46 Z';

export function ShieldEmblem({ unlocked = false }: { unlocked?: boolean }) {
  return (
    <ShieldFrame p={{ top: '#2a0d14', bottom: '#0b0708', stroke: GOLD, glow: '#a3142a', check: GOLD, strokeWidth: 2 }} unlocked={unlocked} inner={false}>
      <g fill="none" stroke={GOLD} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M100 196 V64 M100 196 L60 80 M100 196 L140 80 M100 196 L36 110 M100 196 L164 110" opacity="0.55" />
        <path d={SHIELD_INNER} opacity="0.7" />
        {!unlocked && (
          <g transform="translate(100 112)">
            <path d="M0 -8 C8 -8 10 0 4 4 C-2 8 -10 4 -9 -4 C-8 -13 6 -17 14 -8 C22 2 16 16 2 18 C-14 20 -24 6 -20 -8" />
            <path d="M-2 22 C-2 40 -4 52 -12 62 M-2 36 C8 30 16 32 22 38 C14 44 6 44 -2 36Z" />
          </g>
        )}
      </g>
      <path className="sh-twinkle" d="M100 30 L103 38 L111 41 L103 44 L100 52 L97 44 L89 41 L97 38Z" fill={GOLD} />
    </ShieldFrame>
  );
}
