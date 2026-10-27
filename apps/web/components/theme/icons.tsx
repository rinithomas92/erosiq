import type { CSSProperties } from 'react';
import type { IconName } from '@/themes';

// Original, flat icons for the progress tracker and the selected-answer marker (one per theme).
const PATHS: Record<IconName, string> = {
  heart: 'M12 21s-7.5-4.6-9.6-9.2C.9 8.2 3 4.5 6.6 4.5c2 0 3.7 1.1 5.4 3.2 1.7-2.1 3.4-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.3C19.5 16.4 12 21 12 21z',
  paw: 'M12 12.5c-2.7 0-5.3 2.6-5.3 5 0 1.6 1.3 2.5 2.7 2.5 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.4 0 2.7-.9 2.7-2.5 0-2.4-2.6-5-5.3-5zM5.2 9.2a2 2.6 0 1 0 0 .01zM9.2 5.2a2 2.8 0 1 0 0 .01zM14.8 5.2a2 2.8 0 1 0 0 .01zM18.8 9.2a2 2.6 0 1 0 0 .01z',
  cup: 'M4 8h13v5.5a5.5 5.5 0 0 1-5.5 5.5h-2A5.5 5.5 0 0 1 4 13.5V8zM17 9.5h1.5a2.5 2.5 0 0 1 0 5H16.6M6 20.5h9',
  shell: 'M12 3.5c-4.4 0-8 3.8-8 8.4 0 3.4 2.2 5.7 4 6.6l1-4.8m3-10.2c-1.6 3.2-1.7 8.3-.5 16m.5-16c4.4 0 8 3.8 8 8.4 0 3.400-2.200 5.700-4 6.600l-1-4.800m-3-10.200c3 2.800 4 8.600 3.400 16',
  balloon: 'M12 2.5c-3.700 0-6.500 2.800-6.500 6.600 0 3.800 2.800 6.800 6.500 8.400 3.700-1.600 6.500-4.600 6.500-8.400C18.500 5.300 15.700 2.500 12 2.500zM10.500 18.500h3l-.7 2h-1.600l-.7-2z',
  star: 'M12 2.800l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 16.700l-5.500 3.100 1.200-6.200L3.100 9.300l6.200-.8L12 2.800z',
  diamond: 'M12 2.500l7 9.500-7 9.500L5 12l7-9.500z',
};

/** Shapes that read as an outline-only glyph (drawn with strokes, not filled). */
const STROKE_ONLY = new Set<IconName>(['cup', 'shell']);

export function ThemeIcon({ name, filled = true, className, style }: { name: IconName; filled?: boolean; className?: string; style?: CSSProperties }) {
  const stroke = STROKE_ONLY.has(name);
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} style={style} fill={filled && !stroke ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={stroke ? 1.9 : 1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} fill={filled && stroke && name === 'cup' ? 'currentColor' : undefined} fillOpacity={filled && stroke && name === 'cup' ? 0.35 : undefined} />
    </svg>
  );
}
