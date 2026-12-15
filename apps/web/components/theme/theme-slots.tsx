'use client';

import { lazy, Suspense } from 'react';
import { MOMENTS, SCENES } from '@/themes/loaders';
import { THEME_IDS, THEMES, type MomentName, type ThemeId } from '@/themes';
import { cn } from '@/lib/utils';
import { ThemeExtras } from './theme-extras';
import { useVibe } from './use-vibe';

// The slots screens use: <ThemeScene />, <ThemePair />, <ThemeTile id /> and <ThemeMoment name />. Each loads
// only the active theme's module on demand; a screen never checks which theme is active.

const SCENE_KEYS = ['Backdrop', 'Prop', 'Pair', 'Ambient', 'Tile'] as const;
const MOMENT_NAMES = ['hero', 'section-complete', 'invite-sent', 'waiting', 'calculating', 'results', 'empty'] as const;

function record<K extends string, V>(keys: readonly K[], make: (k: K) => V): Record<K, V> {
  const out = {} as Record<K, V>;
  for (const k of keys) out[k] = make(k);
  return out;
}

// Built once at module level (lazy() fetches nothing until the component renders), one per theme and slot.
const SCENE_SLOTS = record(THEME_IDS, (id) => record(SCENE_KEYS, (k) => lazy(() => SCENES[id]().then((m) => ({ default: m[k] })))));
const MOMENT_SLOTS = record(THEME_IDS, (id) => record(MOMENT_NAMES, (n) => lazy(() => MOMENTS[id]().then((m) => ({ default: m.Moments[n] })))));

/**
 * The page background: sky, back and middle layers, the foreground prop (bottom-left) and the pair (right margin).
 * Fixed behind everything and decorative. Focus pages show the layers and the prop; pages that render
 * <MomentPage /> also show the pair and the ambient motion (scene density, see styles/theme-motion.css).
 */
export function ThemeScene() {
  const { id } = useVibe();
  const Backdrop = SCENE_SLOTS[id].Backdrop;
  const Prop = SCENE_SLOTS[id].Prop;
  const Pair = SCENE_SLOTS[id].Pair;
  const Ambient = SCENE_SLOTS[id].Ambient;
  return (
    <div aria-hidden className="scene-art pointer-events-none fixed inset-x-0 top-[calc(var(--header-h)+var(--sat))] bottom-0 -z-10 overflow-hidden">
      <Suspense fallback={null}>
        <div className="absolute inset-0">
          <Backdrop />
        </div>
        <div className="scene-ambient absolute inset-0">
          <Ambient />
          <ThemeExtras />
        </div>
        <div className="scene-pair absolute top-1/2 right-[1.5vw] w-[clamp(140px,14vw,210px)] -translate-y-1/2">
          <Pair />
        </div>
        <div className="scene-prop absolute bottom-14 left-0 w-[clamp(150px,19vw,290px)]">
          <Prop />
        </div>
      </Suspense>
    </div>
  );
}

/** Marks a page as a moment page: the scene shows the pair and ambient motion behind it. */
export function MomentPage() {
  return <span hidden data-density="moment" />;
}

/** The pair in a 120 px banner above the card on narrow screens (the right margin has no room there). */
export function PairBanner({ className }: { className?: string }) {
  const { id } = useVibe();
  const Pair = SCENE_SLOTS[id].Pair;
  return (
    <div aria-hidden className={cn('moment-art mx-auto flex h-[120px] items-center justify-center min-[900px]:hidden', className)}>
      <Suspense fallback={null}>
        <div className="h-full">
          <Pair />
        </div>
      </Suspense>
    </div>
  );
}

/** Picker tile art for one theme (scene plus the pair), drawn at a fixed 4:3 so the grid never shifts. */
export function ThemeTile({ id }: { id: ThemeId }) {
  const Tile = SCENE_SLOTS[id].Tile;
  return (
    <div aria-hidden className="aspect-[4/3] w-full overflow-hidden bg-tint">
      <Suspense fallback={null}>
        <Tile />
      </Suspense>
    </div>
  );
}

/**
 * One of the themed moments: art in a fixed-ratio box (no layout shift) with its caption. The caption doubles as
 * the art's text alternative. Under Decorations: Off the art is hidden and the caption remains.
 */
export function ThemeMoment({ name, caption = false, className }: { name: MomentName; caption?: boolean; className?: string }) {
  const { id } = useVibe();
  const Moment = MOMENT_SLOTS[id][name];
  const text = THEMES[id].copy.captions[name];
  return (
    <figure className={cn('flex flex-col items-center gap-2', className)}>
      <div role="img" aria-label={text} className="moment moment-art aspect-[5/3] w-full max-w-sm">
        <Suspense fallback={null}>
          <Moment />
        </Suspense>
      </div>
      {caption && <figcaption className="text-center text-small text-muted">{text}</figcaption>}
    </figure>
  );
}
