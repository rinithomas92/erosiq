import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { Balloon, C, Cloud, HEART, Plane } from './art';

// The seven Cloud nine moments (spec p.15). Inline SVG with CSS keyframes (opacity and transform only); all inside
// `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.cn *{transform-box:fill-box;transform-origin:center}
@keyframes cn-bobA{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes cn-bobB{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes cn-rise{0%,15%{transform:translateY(0)}60%,100%{transform:translateY(-26px)}}
@keyframes cn-loop{0%{transform:translate(0,0) rotate(0)}35%{transform:translate(70px,-34px) rotate(-210deg)}55%{transform:translate(120px,-30px) rotate(-360deg)}100%{transform:translate(330px,-90px) rotate(-372deg);opacity:0}}
@keyframes cn-inflate{0%,100%{transform:scale(0.55)}60%{transform:scale(0.85)}}
@keyframes cn-partL{0%,100%{transform:translateX(0)}50%{transform:translateX(-90px)}}
@keyframes cn-partR{0%,100%{transform:translateX(0)}50%{transform:translateX(90px)}}
@keyframes cn-togetherL{from{transform:translateX(-38px)}to{transform:translateX(0)}}
@keyframes cn-togetherR{from{transform:translateX(38px)}to{transform:translateX(0)}}
@keyframes cn-fly{0%,100%{transform:translate(0,0) rotate(0)}50%{transform:translate(18px,-8px) rotate(4deg)}}
@keyframes cn-pop{0%,50%{opacity:0;transform:scale(.4)}80%,100%{opacity:1;transform:scale(1)}}
`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="cn size-full" aria-hidden>
      <style>{CSS}</style>
      <rect width="400" height="240" rx="18" fill={C.sky} />
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });
const Heart = () => <path d={HEART} transform="scale(1.3)" fill={C.heart} />;
const Floor = () => (
  <>
    <Cloud x={-50} y={170} s={0.55} />
    <Cloud x={130} y={185} s={0.6} />
    <Cloud x={290} y={172} s={0.55} />
  </>
);

/** 2. Home hero: two hot-air balloons drifting side by side, one small heart above. */
function Hero() {
  return (
    <Svg>
      <g transform="translate(140 80)">
        <g style={anim('cn-bobA', '7s', 'ease-in-out infinite')}>
          <Balloon />
        </g>
      </g>
      <g transform="translate(260 90)">
        <g style={anim('cn-bobB', '9s', 'ease-in-out -3s infinite')}>
          <Balloon color={C.balloonB} shine={C.balloonBShine} />
        </g>
      </g>
      <g transform="translate(200 24)">
        <Heart />
      </g>
      <Floor />
    </Svg>
  );
}

/** 4. Section complete: both balloons rise a little higher. */
function SectionComplete() {
  return (
    <Svg>
      <g transform="translate(140 100)">
        <g style={anim('cn-rise', '3.4s', 'ease-in-out infinite')}>
          <Balloon />
        </g>
      </g>
      <g transform="translate(260 108)">
        <g style={anim('cn-rise', '3.4s', 'ease-in-out 0.25s infinite')}>
          <Balloon color={C.balloonB} shine={C.balloonBShine} />
        </g>
      </g>
      <Floor />
    </Svg>
  );
}

/** 5. Invite sent: a paper plane loops and flies off with the invite. */
function InviteSent() {
  return (
    <Svg>
      <Cloud x={20} y={140} s={0.5} />
      <g transform="translate(80 150)">
        <g style={anim('cn-loop', '4s', 'ease-in-out 0.3s both')}>
          <Plane />
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: one balloon hovers; the other is still inflating on the ground. */
function Waiting() {
  return (
    <Svg>
      <g transform="translate(130 80)">
        <g style={anim('cn-bobA', '7s', 'ease-in-out infinite')}>
          <Balloon />
        </g>
      </g>
      <g transform="translate(280 150)">
        <g style={{ ...anim('cn-inflate', '6s', 'ease-in-out infinite'), transformOrigin: '50% 100%' }}>
          <Balloon color={C.balloonB} shine={C.balloonBShine} />
        </g>
      </g>
      <Floor />
    </Svg>
  );
}

/** 7. Calculating: clouds part slowly (loop). */
function Calculating() {
  return (
    <Svg>
      <circle cx="200" cy="110" r="46" fill={C.rainButter} opacity="0.7" />
      <g style={anim('cn-partL', '7s', 'ease-in-out infinite')}>
        <Cloud x={80} y={60} s={0.7} />
      </g>
      <g style={anim('cn-partR', '7s', 'ease-in-out infinite')}>
        <Cloud x={190} y={80} s={0.7} />
      </g>
    </Svg>
  );
}

/** 8. Results reveal: the two balloons drift together until their baskets almost touch. */
function Results() {
  return (
    <Svg>
      <g transform="translate(160 76)">
        <g style={anim('cn-togetherL', '3s', 'ease-out both')}>
          <Balloon />
        </g>
      </g>
      <g transform="translate(240 76)">
        <g style={anim('cn-togetherR', '3s', 'ease-out both')}>
          <Balloon color={C.balloonB} shine={C.balloonBShine} />
        </g>
      </g>
      <g transform="translate(200 20)">
        <g style={anim('cn-pop', '3s', 'ease-out both')}>
          <Heart />
        </g>
      </g>
      <Floor />
    </Svg>
  );
}

/** Empty state and 404: an empty sky with one paper plane. */
function Empty() {
  return (
    <Svg>
      <Cloud x={-30} y={150} s={0.5} />
      <Cloud x={250} y={160} s={0.45} />
      <g transform="translate(200 100)">
        <g style={anim('cn-fly', '8s', 'ease-in-out infinite')}>
          <Plane />
        </g>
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
