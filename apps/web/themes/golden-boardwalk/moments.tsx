import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { C, Foot, Gull, SandHeart, Sandcastle, Wheel, WheelStand } from './art';

// The seven Golden boardwalk moments (spec p.13). Inline SVG with CSS keyframes (opacity and transform only); all
// inside `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.gb *{transform-box:fill-box;transform-origin:center}
@keyframes gb-notch{0%,20%{transform:rotate(0)}50%,100%{transform:rotate(45deg)}}
@keyframes gb-bottle{0%{transform:translate(0,0) rotate(-6deg)}50%{transform:translate(90px,-4px) rotate(6deg)}100%{transform:translate(190px,-2px) rotate(-6deg);opacity:0}}
@keyframes gb-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes gb-wash{0%,100%{transform:translateY(0)}50%{transform:translateY(-44px)}}
@keyframes gb-step{0%,15%{opacity:0}30%,100%{opacity:1}}
@keyframes gb-meetL{from{transform:translateX(-26px)}to{transform:translateX(0)}}
@keyframes gb-meetR{from{transform:translateX(26px)}to{transform:translateX(0)}}
@keyframes gb-top{from{transform:rotate(0)}to{transform:rotate(var(--r))}}
@keyframes gb-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 240" className="gb size-full" aria-hidden>
      <style>{CSS}</style>
      <rect width="400" height="240" rx="18" fill={C.skyLow} />
      <rect width="400" height="70" rx="18" fill={C.skyTop} />
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });
const Sea = () => <rect y="120" width="400" height="60" fill={C.sea} />;
const Sand = ({ y = 170 }: { y?: number }) => <path d={`M0 ${y}C100 ${y - 8} 300 ${y - 4} 400 ${y}V240H0Z`} fill={C.sand} />;

/** 2. Home hero: footprints walking toward a heart drawn in the sand, the pier behind. */
function Hero() {
  return (
    <Svg>
      <circle cx="90" cy="120" r="32" fill={C.sun} />
      <Sea />
      <g transform="translate(320 70) scale(0.35)">
        <Wheel />
      </g>
      <rect x="270" y="120" width="130" height="7" fill={C.pier} />
      <Sand />
      <g transform="translate(200 200) scale(0.8)">
        <SandHeart />
      </g>
      {[[110, 225, -8], [130, 205, -8], [152, 188, -8]].map(([x, y, r], i) => (
        <Foot key={i} x={x!} y={y!} r={r!} />
      ))}
      {[[290, 225, 8], [270, 205, 8], [248, 188, 8]].map(([x, y, r], i) => (
        <Foot key={i} x={x!} y={y!} r={r!} />
      ))}
    </Svg>
  );
}

/** 4. Section complete: the Ferris wheel turns one notch. */
function SectionComplete() {
  return (
    <Svg>
      <Sea />
      <Sand />
      <g transform="translate(200 128) scale(0.8)">
        <g transform="translate(0 20)">
          <WheelStand />
        </g>
        <g style={anim('gb-notch', '3.2s', 'ease-in-out infinite')}>
          <Wheel />
        </g>
      </g>
    </Svg>
  );
}

/** 5. Invite sent: a message in a bottle bobs out to sea. */
function InviteSent() {
  return (
    <Svg>
      <Sea />
      <Sand y={190} />
      <g transform="translate(130 150)">
        <g style={anim('gb-bottle', '4.4s', 'ease-in-out 0.3s both')}>
          <rect x="-12" y="-26" width="24" height="46" rx="10" fill={C.bottle} stroke={C.seaLine} strokeWidth="3" />
          <rect x="-5" y="-34" width="10" height="12" rx="2" fill={C.pier} />
          <rect x="-6" y="-12" width="12" height="22" rx="2" fill={C.paper} />
        </g>
      </g>
    </Svg>
  );
}

/** 6. Waiting for your partner: one set of footprints stops at the heart; the other is still on its way. */
function Waiting() {
  return (
    <Svg>
      <Sea />
      <Sand y={150} />
      <g transform="translate(200 160) scale(0.8)">
        <SandHeart />
      </g>
      {[[120, 215, -8], [135, 195, -8], [152, 176, -8]].map(([x, y, r], i) => (
        <Foot key={i} x={x!} y={y!} r={r!} />
      ))}
      {[[300, 226, 8], [282, 208, 8], [262, 190, 8]].map(([x, y, r], i) => (
        <g key={i} style={anim('gb-step', '4.5s', `ease-out ${i * 0.9}s infinite`)}>
          <Foot x={x!} y={y!} r={r!} />
        </g>
      ))}
    </Svg>
  );
}

/** 7. Calculating: waves wash in and out over the sand (loop). */
function Calculating() {
  return (
    <Svg>
      <Sea />
      <Sand y={150} />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${150 + i * 22})`}>
          <g style={anim('gb-wash', '5s', `ease-in-out ${-i * 0.8}s infinite`)}>
            <path d="M-20 0q40 -22 80 0t80 0 80 0 80 0 80 0 80 0 80 0V40H-20Z" fill={C.sea} opacity={0.65 - i * 0.12} />
          </g>
        </g>
      ))}
      <g transform="translate(60 40)">
        <Gull />
      </g>
    </Svg>
  );
}

/** 8. Results reveal: the footprints meet at the heart; two Ferris wheel cabins reach the top together. */
function Results() {
  return (
    <Svg>
      <Sea />
      <Sand y={160} />
      <g transform="translate(200 96) scale(0.55)">
        <g style={{ ...anim('gb-top', '2.4s', 'ease-in-out both'), '--r': '-22deg' } as CSSProperties}>
          <circle r="120" fill="none" stroke={C.wheelRim} strokeWidth="9" />
          <circle cx="-26" cy="-117" r="19" fill={C.cabins[1]} />
          <circle cx="26" cy="-117" r="19" fill={C.cabins[2]} />
        </g>
      </g>
      <g transform="translate(200 205) scale(0.7)"><g style={anim('gb-pulse', '3s', 'ease-in-out 1.6s infinite')}>
        <SandHeart />
      </g></g>
      <g style={anim('gb-meetL', '1.6s', 'ease-out both')}>
        <Foot x={165} y={210} r={-8} />
        <Foot x={178} y={192} r={-8} />
      </g>
      <g style={anim('gb-meetR', '1.6s', 'ease-out both')}>
        <Foot x={235} y={210} r={8} />
        <Foot x={222} y={192} r={8} />
      </g>
    </Svg>
  );
}

/** Empty state and 404: a lone sandcastle. */
function Empty() {
  return (
    <Svg>
      <Sea />
      <Sand y={150} />
      <g transform="translate(200 170) scale(0.9)">
        <Sandcastle />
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
