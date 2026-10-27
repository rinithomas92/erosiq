'use client';

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { C, HEART, Mug, seasonOf, Vessel, type Season } from './art';

// The seven Rainy café moments (spec p.11). Inline SVG with CSS keyframes (opacity and transform only); all inside
// `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.rc *{transform-box:fill-box;transform-origin:center}
@keyframes rc-steam{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(-6px);opacity:1}}
@keyframes rc-pour{0%{transform:rotate(0)}30%,70%{transform:rotate(-38deg)}100%{transform:rotate(0)}}
@keyframes rc-stream{0%,25%{transform:scaleY(0);opacity:0}40%,65%{transform:scaleY(1);opacity:1}80%,100%{transform:scaleY(0);opacity:0}}
@keyframes rc-slide{0%,30%{transform:translateX(0);opacity:1}100%{transform:translateX(190px);opacity:0}}
@keyframes rc-clinkL{0%,100%{transform:translateX(0)}45%,55%{transform:translateX(34px)}}
@keyframes rc-clinkR{0%,100%{transform:translateX(0)}45%,55%{transform:translateX(-34px)}}
@keyframes rc-heart{0%,40%{transform:translateY(20px) scale(.4);opacity:0}75%,100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes rc-form{0%{transform:scale(0);opacity:0}35%,60%{transform:scale(1);opacity:1}100%{transform:scale(1) rotate(200deg);opacity:0}}
@keyframes rc-swirl{0%,60%{transform:rotate(0)}100%{transform:rotate(360deg)}}
`;

const noop = () => () => {};
const useSeason = (): Season => useSyncExternalStore(noop, () => seasonOf(), () => 'everyday');

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="rc size-full" aria-hidden>
      <style>{CSS}</style>
      <rect width="400" height="240" rx="18" fill={C.wall} />
      <rect y="178" width="400" height="62" fill={C.counter} />
      <rect y="168" width="400" height="14" fill={C.counterEdge} />
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });

/** 2. Home hero: two mugs with latte hearts, steam rising. */
function Hero() {
  const season = useSeason();
  return (
    <Svg>
      <g transform="translate(130 205)">
        <g style={anim('rc-steam', '6s', 'ease-in-out infinite')}>
          <Vessel season={season} />
        </g>
      </g>
      <g transform="translate(272 208)">
        <g style={anim('rc-steam', '6s', 'ease-in-out -3s infinite')}>
          <Vessel season={season} alt />
        </g>
      </g>
      <path d={HEART} transform="translate(200 90) scale(1.6)" fill={C.heart} opacity="0.85" />
    </Svg>
  );
}

/** 4. Section complete: one mug gets a refill. */
function SectionComplete() {
  return (
    <Svg>
      <g transform="translate(200 205)">
        <Mug />
      </g>
      <g transform="translate(300 60)">
        <g style={anim('rc-pour', '3.6s', 'ease-in-out infinite')}>
          <rect x="-26" y="-20" width="52" height="40" rx="10" fill={C.mugB} />
          <path d="M-26 -8L-40 -14" stroke={C.mugB} strokeWidth="8" strokeLinecap="round" />
        </g>
      </g>
      <rect x="252" y="76" width="5" height="60" rx="2" fill={C.chai} style={{ transformOrigin: '50% 0%', ...anim('rc-stream', '3.6s', 'ease-in-out infinite') }} />
    </Svg>
  );
}

/** 5. Invite sent: a folded note is tucked under a saucer and slides away. */
function InviteSent() {
  return (
    <Svg>
      <g transform="translate(150 205)">
        <Mug />
      </g>
      <ellipse cx="150" cy="190" rx="64" ry="9" fill={C.frame} />
      <g style={anim('rc-slide', '3.2s', 'ease-in 0.6s both')}>
        <g transform="translate(236 184)">
          <rect x="-26" y="-12" width="52" height="22" rx="3" fill={C.paper} stroke={C.ink} strokeWidth="2.5" />
          <path d="M-24 -10L0 4 24 -10" fill="none" stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: one mug steams on the counter; the other seat has a "reserved" card. */
function Waiting() {
  return (
    <Svg>
      <g transform="translate(120 205)">
        <g style={anim('rc-steam', '6s', 'ease-in-out infinite')}>
          <Mug />
        </g>
      </g>
      <ellipse cx="290" cy="192" rx="52" ry="8" fill={C.frame} />
      <g transform="translate(290 168)">
        <path d="M-30 14L-24 -22H24L30 14Z" fill={C.paper} stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M-14 -6H14M-10 4H10" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      </g>
    </Svg>
  );
}

/** 7. Calculating: latte art slowly forms a heart, then swirls and re-forms (loop). */
function Calculating() {
  return (
    <Svg>
      <circle cx="200" cy="108" r="74" fill={C.mugA} />
      <circle cx="200" cy="108" r="62" fill={C.coffee} />
      <g transform="translate(200 108)">
        <g style={anim('rc-form', '6s', 'ease-in-out infinite')}>
          <path d={HEART} transform="scale(4.2)" fill={C.foam} />
        </g>
      </g>
      <g transform="translate(200 108)">
        <g style={anim('rc-swirl', '6s', 'linear infinite')}>
          <path d="M-30 0A30 30 0 0 1 30 0" fill="none" stroke={C.foam} strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        </g>
      </g>
    </Svg>
  );
}

/** 8. Results reveal: the two mugs clink and the steam curls into a heart. */
function Results() {
  const season = useSeason();
  return (
    <Svg>
      <g transform="translate(135 205)">
        <g style={anim('rc-clinkL', '3.4s', 'ease-in-out infinite')}>
          <Vessel season={season} />
        </g>
      </g>
      <g transform="translate(265 208)">
        <g style={anim('rc-clinkR', '3.4s', 'ease-in-out infinite')}>
          <Vessel season={season} alt />
        </g>
      </g>
      <g transform="translate(200 70)">
        <g style={anim('rc-heart', '3.4s', 'ease-out both')}>
          <path d={HEART} transform="scale(2.4)" fill={C.heart} />
        </g>
      </g>
    </Svg>
  );
}

/** Empty state and 404: an empty table with one mug. */
function Empty() {
  return (
    <Svg>
      <g transform="translate(200 205)">
        <Mug />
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
