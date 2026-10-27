import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { C, Envelope, Flute, Rose, Sparkle } from './art';

// The seven Velvet Rose moments (spec p.20). Gold line art on near-black; inline SVG with CSS keyframes (opacity and
// transform only); all inside `.moment`, so Subtle and reduced motion switch the animation off.

const CSS = `
.vr *{transform-box:fill-box;transform-origin:center}
@keyframes vr-clinkL{0%,100%{transform:rotate(-4deg)}45%,55%{transform:rotate(7deg)}}
@keyframes vr-clinkR{0%,100%{transform:rotate(4deg)}45%,55%{transform:rotate(-7deg)}}
@keyframes vr-glint{0%,70%,100%{opacity:.25;transform:scale(.7)}85%{opacity:1;transform:scale(1.25)}}
@keyframes vr-flare{0%,40%{opacity:0;transform:scale(.3)}60%{opacity:1;transform:scale(1.8)}100%{opacity:.85;transform:scale(1)}}
@keyframes vr-slide{0%,25%{transform:translateX(0);opacity:1}100%{transform:translateX(240px);opacity:0}}
@keyframes vr-dust{0%{transform:translateY(-30px);opacity:0}25%{opacity:.95}85%{opacity:.8}100%{transform:translateY(60px);opacity:0}}
@keyframes vr-bloom{from{transform:scale(.25);opacity:.2}to{transform:scale(1);opacity:1}}
@keyframes vr-fill{0%,100%{opacity:.25}50%{opacity:.5}}
`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="vr size-full" aria-hidden>
      <style>{CSS}</style>
      <defs>
        <radialGradient id="vr-m-glow">
          <stop offset="0" stopColor={C.gold} stopOpacity="0.25" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" rx="4" fill={C.black} stroke={C.gold} strokeOpacity="0.4" />
      <circle cx="200" cy="120" r="120" fill="url(#vr-m-glow)" />
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });

/** 2. Home hero: two champagne flutes clinking in gold line art under a sparkle. */
function Hero() {
  return (
    <Svg>
      <g transform="translate(168 200)">
        <g style={anim('vr-clinkL', '6s', 'ease-in-out infinite')}>
          <Flute tilt={0} />
        </g>
      </g>
      <g transform="translate(232 200)">
        <g style={anim('vr-clinkR', '6s', 'ease-in-out infinite')}>
          <Flute tilt={0} />
        </g>
      </g>
      <g transform="translate(200 38)">
        <g style={anim('vr-glint', '8s', 'ease-in-out infinite')}>
          <Sparkle r={16} />
        </g>
      </g>
    </Svg>
  );
}

/** 4. Section complete: the sparkle glints over the flutes (the italic chip is drawn by the page). */
function SectionComplete() {
  return (
    <Svg>
      <g transform="translate(170 200)">
        <Flute tilt={8} />
      </g>
      <g transform="translate(230 200)">
        <Flute tilt={-8} />
      </g>
      <g transform="translate(200 52)">
        <g style={anim('vr-flare', '1.6s', 'ease-out both')}>
          <Sparkle r={18} />
        </g>
      </g>
    </Svg>
  );
}

/** 5. Invite sent: a black envelope closed with a gold wax seal slides away. */
function InviteSent() {
  return (
    <Svg>
      <g transform="translate(200 120)">
        <g style={anim('vr-slide', '3.4s', 'ease-in 0.6s both')}>
          <Envelope />
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: one flute filled, the other waiting empty. */
function Waiting() {
  return (
    <Svg>
      <g transform="translate(160 200)">
        <Flute tilt={0} />
      </g>
      <g transform="translate(240 200)" opacity="0.7">
        <Flute filled={false} tilt={0} />
      </g>
    </Svg>
  );
}

/** 7. Calculating: gold dust drifts down slowly and settles (loop). */
function Calculating() {
  const grains = [[70, 40], [120, 20], [170, 60], [220, 30], [270, 70], [320, 25], [95, 80], [245, 90], [195, 100], [305, 95]] as const;
  return (
    <Svg>
      <path d="M60 196Q200 180 340 196" fill="none" stroke={C.gold} strokeWidth="2" opacity="0.6" />
      {grains.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y + 20} r="3" fill={C.gold} style={{ ...anim('vr-dust', '6s', `ease-in-out ${-i * 0.6}s infinite`), opacity: 0 }} />
      ))}
    </Svg>
  );
}

/** 8. Results reveal: the flutes clink, the sparkle flares, and the line-art rose blooms open. */
function Results() {
  return (
    <Svg>
      <g transform="translate(300 220)">
        <g transform="scale(0.35)">
          <g style={anim('vr-bloom', '2.4s', 'ease-out 1s both')}>
            <Rose />
          </g>
        </g>
      </g>
      <g transform="translate(130 200)">
        <g style={anim('vr-clinkL', '3s', 'ease-in-out infinite')}>
          <Flute tilt={0} />
        </g>
      </g>
      <g transform="translate(190 200)">
        <g style={anim('vr-clinkR', '3s', 'ease-in-out infinite')}>
          <Flute tilt={0} />
        </g>
      </g>
      <g transform="translate(160 40)">
        <g style={anim('vr-flare', '2s', 'ease-out 0.4s both')}>
          <Sparkle r={20} />
        </g>
      </g>
    </Svg>
  );
}

/** Empty state and 404: a single empty flute in the glow. */
function Empty() {
  return (
    <Svg>
      <g transform="translate(200 200)">
        <g style={anim('vr-fill', '8s', 'ease-in-out infinite')}>
          <circle cy="-90" r="60" fill={C.gold} opacity="0.12" />
        </g>
        <Flute filled={false} tilt={0} />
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
