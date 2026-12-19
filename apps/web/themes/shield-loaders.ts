import type { ComponentType } from 'react';
import type { ThemeId } from './index';

// One dynamic import per theme, so only the active theme's ErosShield emblem is fetched (and only on the screens that show it).
export interface ShieldModule {
  ShieldEmblem: ComponentType<{ unlocked?: boolean }>;
}

export const SHIELDS: Record<ThemeId, () => Promise<ShieldModule>> = {
  sweetheart: () => import('./sweetheart/shield'),
  'plush-picnic': () => import('./plush-picnic/shield'),
  'rainy-cafe': () => import('./rainy-cafe/shield'),
  'golden-boardwalk': () => import('./golden-boardwalk/shield'),
  'cloud-nine': () => import('./cloud-nine/shield'),
  moonlit: () => import('./moonlit/shield'),
  'velvet-rose': () => import('./velvet-rose/shield'),
};
