import type { ComponentType } from 'react';
import type { MomentName, ThemeId } from './index';

// One dynamic import per theme and slot, so only the active theme's art is fetched (Theme System Spec: Engine).
export interface SceneModule {
  /** Full-page backdrop: sky, back and middle layers (one inline SVG that slices to the viewport). */
  Backdrop: ComponentType;
  /** Foreground prop, bottom-left; hidden on phones. */
  Prop: ComponentType;
  /** The pair that stands for the couple; used in the right margin and in the phone banner. */
  Pair: ComponentType;
  /** Slow ambient elements (3 to 6), drawn over the backdrop. */
  Ambient: ComponentType;
  /** Picker tile art: a compact scene with the pair. */
  Tile: ComponentType;
}
export type Moments = Record<MomentName, ComponentType>;
export interface MomentModule {
  Moments: Moments;
}

export const SCENES: Record<ThemeId, () => Promise<SceneModule>> = {
  sweetheart: () => import('./sweetheart/scene'),
  'plush-picnic': () => import('./plush-picnic/scene'),
  'rainy-cafe': () => import('./rainy-cafe/scene'),
  'golden-boardwalk': () => import('./golden-boardwalk/scene'),
  'cloud-nine': () => import('./cloud-nine/scene'),
  moonlit: () => import('./moonlit/scene'),
  'velvet-rose': () => import('./velvet-rose/scene'),
};

export const MOMENTS: Record<ThemeId, () => Promise<MomentModule>> = {
  sweetheart: () => import('./sweetheart/moments'),
  'plush-picnic': () => import('./plush-picnic/moments'),
  'rainy-cafe': () => import('./rainy-cafe/moments'),
  'golden-boardwalk': () => import('./golden-boardwalk/moments'),
  'cloud-nine': () => import('./cloud-nine/moments'),
  moonlit: () => import('./moonlit/moments'),
  'velvet-rose': () => import('./velvet-rose/moments'),
};
