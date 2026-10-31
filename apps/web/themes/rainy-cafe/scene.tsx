'use client';

import { useSyncExternalStore, type CSSProperties } from 'react';
import { Books, C, Croissant, HEART, Plant, seasonOf, Vessel, type Season } from './art';

// Rainy café scene (spec): a wide café window with rain streaking down the glass and soft blue hills outside, a
// string of fairy lights, a wooden counter along the bottom, two mugs with latte hearts as the pair, and a plant,
// books and a croissant as the foreground prop. Season (by date) swaps the weather and the drinks.

const noop = () => () => {};
/** The season for today's date; the server renders the everyday scene and the client corrects it after hydration. */
function useSeason(): Season {
  return useSyncExternalStore(noop, () => seasonOf(), () => 'everyday');
}

const DROPS = [[260, 300], [520, 260], [800, 340], [1060, 280], [1290, 330], [1450, 270], [380, 440], [700, 420], [1180, 460], [1420, 430]] as const;

export function Backdrop() {
  const season = useSeason();
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="1600" height="900" fill={C.wall} />
      <rect x="80" y="130" width="1440" height="560" rx="46" fill={C.frame} />
      <rect x="112" y="162" width="1376" height="500" rx="30" fill={season === 'winter' ? '#c4d2e2' : C.glass} />
      <path d="M112 600L330 470 520 560 780 430 960 520 1180 400 1488 540V662H112Z" fill={C.hillFar} />
      <path d="M112 640L380 520 600 610 860 500 1100 600 1488 470V662H112Z" fill={C.hill} />
      {/* a few still streaks so Subtle and reduced motion still read as rain (or snow) */}
      {season === 'winter'
        ? DROPS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={C.rain} opacity="0.85" />)
        : DROPS.map(([x, y], i) => <path key={i} d={`M${x} ${y}l-14 ${season === 'monsoon' ? 60 : 44}`} stroke={C.rain} strokeWidth="5" strokeLinecap="round" opacity="0.75" />)}
      <rect y="640" width="1600" height="260" fill={C.counter} />
      <rect y="610" width="1600" height="40" fill={C.counterEdge} />
      {/* fairy lights */}
      <path d="M0 80C300 120 500 130 800 130S1300 120 1600 80" fill="none" stroke={C.string} strokeWidth="4" />
      {[220, 520, 800, 1080, 1380].map((x) => (
        <circle key={x} cx={x} cy={x === 800 ? 130 : 124} r="17" fill={C.light} />
      ))}
    </svg>
  );
}

/**
 * Ambient loops (UI brief "Theme animations", Rainy café). Full: 14 rain streaks at a 15° slant on 1.4–2.2s loops, a droplet
 * sliding down the glass about every 12s, string-light bulbs glowing 70% → 100% (3s, staggered), steam curls (in art.tsx).
 * Calm keeps the bulb glow and the steam. Snow in Winter. The layer is masked to the side gutters (theme-motion.css).
 */
export function Ambient() {
  const season = useSeason();
  const n = 14;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <svg x="112" y="162" width="1376" height="500" viewBox="0 0 1376 500" overflow="hidden">
        {Array.from({ length: n }, (_, i) => (
          <g key={i} transform={`translate(${150 + ((i * 97) % 1250)} -40)`}>
            {season === 'winter' ? (
              <circle className="rc rc-rain" style={{ '--d': `${6 + (i % 4)}s`, '--delay': `${-i * 0.9}s` } as CSSProperties} r="6" fill={C.rain} />
            ) : (
              <path
                className="rc rc-rain"
                style={{ '--d': `${1.4 + ((i * 3) % 5) * 0.2}s`, '--delay': `${-i * 0.37}s` } as CSSProperties}
                d={i % 2 ? 'M0 0l-12 46' : 'M0 0l-8 30'}
                stroke={C.rain}
                strokeWidth="5"
                strokeLinecap="round"
              />
            )}
          </g>
        ))}
        {[260, 1100].map((x, i) => (
          <g key={x} transform={`translate(${x} 30)`}>
            <circle className="rc rc-drop" style={{ '--d': '12s', '--delay': `${-i * 6.5 - 2}s` } as CSSProperties} r="6" fill={C.rain} />
          </g>
        ))}
      </svg>
      {[220, 520, 800, 1080, 1380].map((x, i) => (
        <circle key={x} className="rc rc-glow calm" style={{ '--d': '3s', '--delay': `${-i * 0.7}s` } as CSSProperties} cx={x} cy={x === 800 ? 130 : 124} r="26" fill={C.light} opacity="0.5" />
      ))}
    </svg>
  );
}

/** A terracotta plant, two books and a croissant on the counter, bottom-left. */
export function Prop() {
  return (
    <svg viewBox="0 0 400 250" className="block w-full">
      <g transform="translate(70 238)">
        <Plant />
      </g>
      <g transform="translate(210 238)">
        <Books />
      </g>
      <g transform="translate(335 240)">
        <Croissant />
      </g>
    </svg>
  );
}

/** Two mugs (chai glasses, cocoa by season) with a small heart floating between them. */
export function Pair() {
  const season = useSeason();
  return (
    <svg viewBox="0 0 320 240" className="block h-full w-full">
      <g transform="translate(95 215) scale(0.9)">
        <Vessel season={season} />
      </g>
      <g transform="translate(225 218) scale(0.9)">
        <Vessel season={season} alt />
      </g>
      <g className="amb amb-bob" style={{ '--d': '6s' } as CSSProperties}>
        <path d={HEART} transform="translate(160 60) scale(1.5)" fill={C.heart} opacity="0.85" />
      </g>
    </svg>
  );
}

export function Tile() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="size-full">
      <rect width="400" height="300" fill={C.wall} />
      <rect x="30" y="40" width="340" height="150" rx="14" fill={C.frame} />
      <rect x="40" y="50" width="320" height="130" rx="8" fill={C.glass} />
      <path d="M40 150L110 110 170 140 240 100 300 135 360 110V180H40Z" fill={C.hill} />
      {[90, 160, 230, 300].map((x) => (
        <path key={x} d={`M${x} 62l-6 24`} stroke={C.rain} strokeWidth="3" strokeLinecap="round" />
      ))}
      <rect y="190" width="400" height="110" fill={C.counter} />
      <path d="M0 24C100 40 300 40 400 24" fill="none" stroke={C.string} strokeWidth="2" />
      {[60, 160, 250, 340].map((x) => (
        <circle key={x} cx={x} cy="38" r="6" fill={C.light} />
      ))}
      <g transform="translate(145 270) scale(0.7)">
        <Vessel season="everyday" />
      </g>
      <g transform="translate(255 272) scale(0.7)">
        <Vessel season="everyday" alt />
      </g>
    </svg>
  );
}
