import type { CSSProperties, ReactNode } from 'react';
import type { Moments as MomentMap } from '../loaders';
import { Boat, C, Sparkle } from './art';

// The seven Moonlit moments (spec p.17). Inline SVG with CSS keyframes (opacity and transform only); all inside
// `.moment`, so Subtle and reduced motion switch the animation off (styles/theme-motion.css).

const CSS = `
.ml *{transform-box:fill-box;transform-origin:center}
@keyframes ml-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes ml-twink{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes ml-shootm{0%{transform:translate(-120px,-50px);opacity:0}15%{opacity:1}100%{transform:translate(150px,60px);opacity:0}}
@keyframes ml-up{0%{transform:translateY(40px);opacity:0}20%{opacity:1}100%{transform:translateY(-170px);opacity:0}}
@keyframes ml-glow{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes ml-line{0%,8%{opacity:0}20%,70%{opacity:.55}85%,100%{opacity:0}}
@keyframes ml-join-l{from{transform:translateX(-44px)}to{transform:translateX(0)}}
@keyframes ml-join-r{from{transform:translateX(44px)}to{transform:translateX(0)}}
@keyframes ml-appear{from{opacity:0}to{opacity:.7}}
@keyframes ml-fly{0%{transform:translate(0,0)}25%{transform:translate(40px,-20px)}50%{transform:translate(10px,-34px)}75%{transform:translate(-30px,-12px)}100%{transform:translate(0,0)}}
`;

function Svg({ children, sky = true }: { children: ReactNode; sky?: boolean }) {
  return (
    <svg viewBox="0 0 400 240" className="ml size-full" aria-hidden>
      <style>{CSS}</style>
      {sky && <rect width="400" height="240" rx="18" fill={C.skyTop} />}
      {children}
    </svg>
  );
}

const anim = (name: string, dur: string, extra = ''): CSSProperties => ({ animation: `${name} ${dur} ${extra}` });
const Lake = () => (
  <>
    <rect y="170" width="400" height="70" fill={C.lake} />
    <path d="M60 190H130M80 204H120" stroke={C.lakeLine} strokeWidth="3" strokeLinecap="round" />
  </>
);
const Stars = () => (
  <>
    {[[50, 40, 5], [120, 80, 4], [300, 50, 5], [350, 110, 4], [210, 30, 4]].map(([x, y, r], i) => (
      <g key={i} transform={`translate(${x} ${y})`} style={anim('ml-twink', `${3 + i}s`, `ease-in-out ${-i}s infinite`)}>
        <Sparkle r={r!} />
      </g>
    ))}
  </>
);

/** 2. Home hero: the rowboat with two lanterns on the lake under the stars. */
function Hero() {
  return (
    <Svg>
      <Stars />
      <path d="M300 30A26 26 0 1 0 334 68 22 22 0 0 1 300 30Z" fill={C.moon} />
      <Lake />
      <g transform="translate(200 160)"><g style={anim('ml-bob', '6s', 'ease-in-out infinite')}>
        <Boat />
      </g></g>
    </Svg>
  );
}

/** 4. Section complete: a shooting star crosses the sky. */
function SectionComplete() {
  return (
    <Svg>
      <Stars />
      <g transform="translate(200 90)"><g style={anim('ml-shootm', '2.6s', 'ease-out both')}>
        <path d="M-70 -30L-6 -3" stroke={C.moon} strokeWidth="5" strokeLinecap="round" />
        <Sparkle r={14} fill={C.moon} />
      </g></g>
      <Lake />
    </Svg>
  );
}

/** 5. Invite sent: a paper lantern floats up into the sky. */
function InviteSent() {
  return (
    <Svg>
      <Stars />
      <g transform="translate(200 190)"><g style={anim('ml-up', '4s', 'ease-in 0.2s both')}>
        <rect x="-20" y="-26" width="40" height="52" rx="12" fill={C.lantern} />
        <circle cy="0" r="34" fill={C.lantern} opacity="0.16" />
      </g></g>
      <Lake />
    </Svg>
  );
}

/** 6. Waiting for your partner: one lantern glows on the boat; the other is a dim outline. */
function Waiting() {
  return (
    <Svg>
      <Stars />
      <Lake />
      <g transform="translate(200 160)"><g style={anim('ml-bob', '6s', 'ease-in-out infinite')}>
        <Boat right={false} />
      </g></g>
    </Svg>
  );
}

/** 7. Calculating: stars connect one by one with faint lines (loop). */
function Calculating() {
  const pts = [[70, 150], [140, 80], [215, 130], [290, 60], [340, 140]] as const;
  return (
    <Svg>
      {pts.slice(1).map(([x, y], i) => {
        const [px, py] = pts[i]!;
        return <path key={i} d={`M${px} ${py}L${x} ${y}`} stroke={C.star} strokeWidth="2" style={{ ...anim('ml-line', '6s', `linear ${i * 0.9}s infinite`), opacity: 0 }} />;
      })}
      {pts.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`} style={anim('ml-twink', '4s', `ease-in-out ${-i}s infinite`)}>
          <Sparkle r={8} />
        </g>
      ))}
    </Svg>
  );
}

/** 8. Results reveal: your two stars join into a constellation, and both lanterns glow. */
function Results() {
  return (
    <Svg>
      <Stars />
      <g transform="translate(150 70)">
        <g style={anim('ml-join-l', '2s', 'ease-out both')}>
          <Sparkle r={13} fill={C.moon} />
        </g>
      </g>
      <g transform="translate(250 70)">
        <g style={anim('ml-join-r', '2s', 'ease-out both')}>
          <Sparkle r={13} fill={C.moon} />
        </g>
      </g>
      <path d="M150 70L200 40L250 70" stroke={C.star} strokeWidth="2" fill="none" style={{ opacity: 0, ...anim('ml-appear', '1s', 'ease-out 1.8s both') }} />
      <Lake />
      <g transform="translate(200 160)"><g style={anim('ml-glow', '4s', 'ease-in-out infinite')}>
        <Boat />
      </g></g>
    </Svg>
  );
}

/** Empty state and 404: a quiet lake with one firefly. */
function Empty() {
  return (
    <Svg>
      <Stars />
      <Lake />
      <g transform="translate(220 140)"><g style={anim('ml-fly', '8s', 'ease-in-out infinite')}>
        <circle r="14" fill={C.firefly} opacity="0.2" />
        <circle r="5" fill={C.firefly} />
      </g></g>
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
