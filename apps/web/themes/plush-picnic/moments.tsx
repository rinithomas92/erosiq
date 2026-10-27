import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { Basket, Blanket, C, HEART, Kitten, Strawberry, Teddy } from './art';

// The seven Plush picnic moments (spec p.9). Inline SVG with CSS keyframes (opacity and transform only); all inside
// `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.pp *{transform-box:fill-box;transform-origin:center}
@keyframes pp-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes pp-wave{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
@keyframes pp-out{0%,25%{transform:translateX(0);opacity:1}100%{transform:translateX(230px);opacity:0}}
@keyframes pp-zzz{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(12px,-26px);opacity:0}}
@keyframes pp-passL{0%,100%{transform:translateX(0)}50%{transform:translateX(70px)}}
@keyframes pp-pop{0%,40%{transform:scale(0);opacity:0}70%{transform:scale(1.3);opacity:1}100%{transform:scale(1);opacity:1}}
@keyframes pp-tail{0%,80%,100%{transform:rotate(0)}88%{transform:rotate(22deg)}95%{transform:rotate(-16deg)}}
@keyframes pp-hug{from{transform:translateX(0)}to{transform:translateX(var(--x))}}
`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="pp size-full" aria-hidden>
      <style>{CSS}</style>
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });
const Ground = () => (
  <>
    <path d="M0 175C100 160 300 160 400 175V240H0Z" fill={C.hillBack} />
    <g transform="translate(200 205)">
      <Blanket />
    </g>
  </>
);
const Heart = ({ s = 1 }: { s?: number }) => <path d={HEART} transform={`scale(${s})`} fill={C.heart} />;

/** 2. Home hero: teddy and kitten on the blanket, a heart bobbing between them. */
function Hero() {
  return (
    <Svg>
      <Ground />
      <g transform="translate(140 130) scale(0.78)">
        <Teddy />
      </g>
      <g transform="translate(262 132) scale(0.74)">
        <g style={anim('pp-tail', '6s', 'ease-in-out infinite')}>
          <Kitten />
        </g>
      </g>
      <g style={anim('pp-bob', '5s', 'ease-in-out infinite')}>
        <g transform="translate(201 78)">
          <Heart s={1.8} />
        </g>
      </g>
      <g transform="translate(180 215)">
        <Strawberry />
      </g>
      <g transform="translate(215 218)">
        <Strawberry s={0.9} />
      </g>
    </Svg>
  );
}

/** 4. Section complete: the teddy waves. */
function SectionComplete() {
  return (
    <Svg>
      <Ground />
      <g transform="translate(200 120)">
        <Teddy />
      </g>
      <g transform="translate(272 128)"><g style={anim('pp-wave', '1.2s', 'ease-in-out infinite')}>
        <ellipse cx="0" cy="0" rx="12" ry="20" fill={C.bear} transform="rotate(30)" />
      </g></g>
    </Svg>
  );
}

/** 5. Invite sent: the kitten carries a little envelope out of frame. */
function InviteSent() {
  return (
    <Svg>
      <Ground />
      <g style={anim('pp-out', '3.4s', 'ease-in 0.4s both')}>
        <g transform="translate(180 130) scale(0.8)">
          <Kitten />
        </g>
        <g transform="translate(238 160)">
          <rect x="-24" y="-16" width="48" height="32" rx="4" fill="#fffdf8" stroke={C.basketDark} strokeWidth="3" />
          <path d="M-22 -14L0 4 22 -14" fill="none" stroke={C.basketDark} strokeWidth="3" strokeLinejoin="round" />
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: the teddy naps with a "zzz"; an empty cushion waits beside it. */
function Waiting() {
  return (
    <Svg>
      <Ground />
      <g transform="translate(135 135) scale(0.8)"><g style={anim('pp-bob', '6s', 'ease-in-out infinite')}>
        <Teddy eyesClosed />
      </g></g>
      <text x="196" y="86" fontSize="22" fontWeight="700" fill={C.basketDark} style={anim('pp-zzz', '3s', 'ease-out infinite')}>
        z
      </text>
      <text x="212" y="70" fontSize="16" fontWeight="700" fill={C.basketDark} style={anim('pp-zzz', '3s', 'ease-out 1s infinite')}>
        z
      </text>
      <ellipse cx="284" cy="178" rx="44" ry="26" fill="none" stroke={C.blanketLine} strokeWidth="5" strokeDasharray="6 8" />
    </Svg>
  );
}

/** 7. Calculating: the two share a strawberry, passing it back and forth (loop). */
function Calculating() {
  return (
    <Svg>
      <Ground />
      <g transform="translate(130 130) scale(0.72)">
        <Teddy />
      </g>
      <g transform="translate(272 132) scale(0.7)">
        <Kitten />
      </g>
      <g transform="translate(160 176)">
        <g style={anim('pp-passL', '4s', 'ease-in-out infinite')}>
          <Strawberry s={1.3} />
        </g>
      </g>
    </Svg>
  );
}

/** 8. Results reveal: they hug, and a heart pops above them. */
function Results() {
  return (
    <Svg>
      <Ground />
      <g transform="translate(150 132) scale(0.78)"><g style={{ ...anim('pp-hug', '1.4s', 'ease-out both'), '--x': '18px' } as CSSProperties}>
        <Teddy />
      </g></g>
      <g transform="translate(252 134) scale(0.74)"><g style={{ ...anim('pp-hug', '1.4s', 'ease-out both'), '--x': '-18px' } as CSSProperties}>
        <Kitten />
      </g></g>
      <g transform="translate(201 60)"><g style={anim('pp-pop', '2s', 'ease-out 0.6s both')}>
        <Heart s={2.4} />
      </g></g>
    </Svg>
  );
}

/** Empty state and 404: an empty basket with a single strawberry. */
function Empty() {
  return (
    <Svg>
      <path d="M0 175C100 160 300 160 400 175V240H0Z" fill={C.hillBack} />
      <g transform="translate(200 150) scale(1.2)"><g style={anim('pp-bob', '6s', 'ease-in-out infinite')}>
        <Basket />
      </g></g>
      <g transform="translate(200 108)">
        <Strawberry s={1.2} />
      </g>
    </Svg>
  );
}

export const Moments: MomentMap = {
  hero: Hero,
  'section-complete': SectionComplete,
  'invite-sent': InviteSent,
  waiting: Waiting,
  calculating: Calculating,
  results: Results,
  empty: Empty,
};
