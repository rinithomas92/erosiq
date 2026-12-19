'use client';

import { lazy, Suspense } from 'react';
import { SHIELDS } from '@/themes/shield-loaders';
import { THEME_IDS, type ThemeId } from '@/themes';
import { cn } from '@/lib/utils';
import { useVibe } from './use-vibe';

// The ErosShield emblem for the active theme, loaded on demand like the other theme art. A screen never checks which
// theme is active; it renders <ThemedShield />.
const EMBLEMS = Object.fromEntries(THEME_IDS.map((id) => [id, lazy(() => SHIELDS[id]().then((m) => ({ default: m.ShieldEmblem })))])) as unknown as Record<
  ThemeId,
  React.LazyExoticComponent<(p: { unlocked?: boolean }) => React.JSX.Element>
>;

export function ThemedShield({ unlocked = false, className, label }: { unlocked?: boolean; className?: string; label?: string }) {
  const { id } = useVibe();
  const Emblem = EMBLEMS[id];
  return (
    <div role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('sh-art aspect-[200/230]', className)}>
      <Suspense fallback={null}>
        <Emblem unlocked={unlocked} />
      </Suspense>
    </div>
  );
}
