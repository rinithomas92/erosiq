import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { C, HEART, Letter } from './art';

// The seven Sweetheart moments (spec p.7). Inline SVG with CSS keyframes (opacity and transform only); every
// animated element is inside `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.sw *{transform-box:fill-box;transform-origin:center}
@keyframes sw-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes sw-petal{0%{transform:translate(-50px,-70px) rotate(0);opacity:0}30%{opacity:1}100%{transform:translate(0,0) rotate(200deg);opacity:1}}
@keyframes sw-seal{0%{transform:scale(2.4);opacity:0}60%{transform:scale(0.9);opacity:1}100%{transform:scale(1);opacity:1}}
@keyframes sw-away{0%,30%{transform:translateX(0);opacity:1}100%{transform:translateX(220px) translateY(-40px);opacity:0}}
@keyframes sw-way{0%{transform:translate(0,0);opacity:0}15%,85%{opacity:1}100%{transform:translate(110px,-30px);opacity:0}}
@keyframes sw-meetL{0%,10%{transform:translateX(0);opacity:1}55%,100%{transform:translateX(52px);opacity:0}}
@keyframes sw-meetR{0%,10%{transform:translateX(0);opacity:1}55%,100%{transform:translateX(-52px);opacity:0}}
@keyframes sw-one{0%,45%{opacity:0;transform:scale(0.5)}65%{opacity:1;transform:scale(1.2)}80%,100%{opacity:1;transform:scale(1)}}
@keyframes sw-breakL{from{transform:translate(0,0) rotate(0)}to{transform:translate(-18px,10px) rotate(-30deg);opacity:0}}
@keyframes sw-breakR{from{transform:translate(0,0) rotate(0)}to{transform:translate(18px,10px) rotate(30deg);opacity:0}}
@keyframes sw-flap{from{transform:scaleY(1)}to{transform:scaleY(-0.2);opacity:0.2}}
@keyframes sw-paper{from{transform:translateY(40px);opacity:0}to{transform:translateY(-30px);opacity:1}}
`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="sw size-full" aria-hidden>
      <style>{CSS}</style>
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });
const Heart = ({ s = 1 }: { s?: number }) => <path d={HEART} transform={`scale(${s})`} fill={C.seal} />;

/** 2. Home hero: two sealed letters floating side by side, petals drifting. */
function Hero() {
  return (
    <Svg>
      <g style={anim('sw-bob', '6s', 'ease-in-out infinite')}>
        <g transform="translate(130 125) rotate(-9)">
          <Letter />
        </g>
      </g>
      <g style={anim('sw-bob', '6s', 'ease-in-out -2.4s infinite')}>
        <g transform="translate(262 105) rotate(8)">
          <Letter />
        </g>
      </g>
      <ellipse cx="60" cy="60" rx="12" ry="7" fill={C.petal} />
      <ellipse cx="340" cy="190" rx="12" ry="7" fill={C.petal} transform="rotate(30 340 190)" />
    </Svg>
  );
}

/** 4. Section complete: a petal flutters onto the card. */
function SectionComplete() {
  return (
    <Svg>
      <rect x="110" y="60" width="180" height="120" rx="16" fill={C.paper} stroke={C.edge} strokeWidth="4" />
      <path d={HEART} transform="translate(200 110) scale(2.2)" fill={C.seal} />
      <rect x="140" y="150" width="120" height="8" rx="4" fill={C.hillBack} />
      <ellipse cx="250" cy="72" rx="16" ry="9" fill={C.petal} style={anim('sw-petal', '2.4s', 'ease-out both')} />
    </Svg>
  );
}

/** 5. Invite sent: a letter is sealed with a wax heart and floats off-screen. */
function InviteSent() {
  return (
    <Svg>
      <g style={anim('sw-away', '3.2s', 'ease-in 0.6s both')}>
        <g transform="translate(200 125)">
          <Letter seal={false} />
          <g style={anim('sw-seal', '0.9s', 'ease-out both')}>
            <path d={HEART} transform="translate(0 6) scale(1.5)" fill={C.seal} />
          </g>
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: one letter waits on a windowsill; the other is on its way (dotted path). */
function Waiting() {
  return (
    <Svg>
      <rect x="70" y="30" width="110" height="120" rx="8" fill={C.cloud} stroke={C.edge} strokeWidth="4" />
      <path d="M125 30V150M70 90H180" stroke={C.edge} strokeWidth="3" />
      <rect x="56" y="150" width="138" height="12" rx="4" fill={C.hillFront} />
      <g transform="translate(125 134) scale(0.42)">
        <g style={anim('sw-bob', '6s', 'ease-in-out infinite')}>
          <Letter />
        </g>
      </g>
      <path d="M215 180Q280 200 330 150" fill="none" stroke={C.ink} strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      <g transform="translate(225 175) scale(0.32)">
        <g style={anim('sw-way', '5s', 'ease-in-out infinite')}>
          <Letter />
        </g>
      </g>
    </Svg>
  );
}

/** 7. Calculating: two hearts drift together and merge into one (loop). */
function Calculating() {
  return (
    <Svg>
      <g transform="translate(130 120)">
        <g style={anim('sw-meetL', '5s', 'ease-in-out infinite')}>
          <Heart s={2.6} />
        </g>
      </g>
      <g transform="translate(270 120)">
        <g style={anim('sw-meetR', '5s', 'ease-in-out infinite')}>
          <Heart s={2.6} />
        </g>
      </g>
      <g transform="translate(200 120)">
        <g style={anim('sw-one', '5s', 'ease-in-out infinite')}>
          <Heart s={3.4} />
        </g>
      </g>
    </Svg>
  );
}

/** 8. Results reveal: the wax seal breaks, the letter unfolds, the score appears on it. */
function Results() {
  return (
    <Svg>
      <g transform="translate(200 135)">
        <rect x="-65" y="-44" width="130" height="88" rx="8" fill={C.paper} stroke={C.edge} strokeWidth="4" />
        <path
          d="M-62 -40 L0 8 L62 -40Z"
          fill={C.paper}
          stroke={C.edge}
          strokeWidth="4"
          strokeLinejoin="round"
          style={{ transformOrigin: '50% 0%', ...anim('sw-flap', '0.8s', 'ease-in 0.7s both') }}
        />
        <g transform="translate(0 6)">
          <path d="M0 9C-12 0-9-10-3-10-1-10 0-8 0-7Z" transform="scale(1.5)" fill={C.sealDark} style={anim('sw-breakL', '0.8s', 'ease-out 0.2s both')} />
          <path d="M0-7C0-8 1-10 3-10 9-10 12 0 0 9Z" transform="scale(1.5)" fill={C.seal} style={anim('sw-breakR', '0.8s', 'ease-out 0.2s both')} />
        </g>
      </g>
      <g style={{ opacity: 0, ...anim('sw-paper', '1.4s', 'ease-out 0.9s both') }}>
        <rect x="140" y="70" width="120" height="100" rx="8" fill={C.paper} stroke={C.edge} strokeWidth="3" />
        <rect x="160" y="92" width="80" height="8" rx="4" fill={C.hillBack} />
        <rect x="160" y="112" width="60" height="8" rx="4" fill={C.hillBack} />
        <path d={HEART} transform="translate(200 146) scale(1.3)" fill={C.seal} opacity="0.85" />
      </g>
    </Svg>
  );
}

/** Empty state and 404: a blank letter waiting to be written. */
function Empty() {
  return (
    <Svg>
      <g style={anim('sw-bob', '6s', 'ease-in-out infinite')}>
        <rect x="130" y="55" width="140" height="130" rx="10" fill={C.paper} stroke={C.edge} strokeWidth="4" />
        <path d="M152 100H248M152 124H248M152 148H214" stroke={C.hillBack} strokeWidth="5" strokeLinecap="round" />
        <path d="M285 70l-40 56 6 10 14-5 26-52z" fill={C.gold} stroke={C.edge} strokeWidth="3" strokeLinejoin="round" />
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
