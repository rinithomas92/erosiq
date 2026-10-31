// Theme registry (Theme System Spec: Engine). Every theme fills the same roles and slots, so screens never check
// which theme is active. Configs are plain data and always loaded; scenes, tiles and moments load on demand
// (themes/loaders.ts), so only the active theme's art is fetched.
import { cloudNine } from './cloud-nine/config';
import { goldenBoardwalk } from './golden-boardwalk/config';
import { moonlit } from './moonlit/config';
import { plushPicnic } from './plush-picnic/config';
import { rainyCafe } from './rainy-cafe/config';
import { sweetheart } from './sweetheart/config';
import { velvetRose } from './velvet-rose/config';

export const THEME_IDS = ['sweetheart', 'plush-picnic', 'rainy-cafe', 'golden-boardwalk', 'cloud-nine', 'moonlit', 'velvet-rose'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** The cookie and localStorage key the choice is saved under (the cookie lets the server paint the right theme). */
export const THEME_KEY = 'erosiq-theme';
export const DECOR_KEY = 'erosiq-decor';
export const DECOR_LEVELS = ['full', 'calm', 'off'] as const;
export type Decor = (typeof DECOR_LEVELS)[number];

export type IconName = 'heart' | 'paw' | 'cup' | 'shell' | 'balloon' | 'star' | 'diamond';
export type MomentName = 'hero' | 'section-complete' | 'invite-sent' | 'waiting' | 'calculating' | 'results' | 'empty';

export interface ThemeCopy {
  /** Chip under the card when a section is done; n is the 1-based section number. */
  sectionComplete: (n: number) => string;
  /** One short caption per moment (alt text for the art, and the line shown under it). */
  captions: Record<MomentName, string>;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  mood: string;
  mode: 'light' | 'dark';
  /** Browser chrome colour (the theme-color meta tag); equals the theme's background token. */
  chrome: string;
  /** Romance meter on the picker: 0 to 3 hearts. */
  romance: 1 | 2 | 3;
  progressIcon: IconName;
  selectedIcon: IconName;
  /** Mirrors the --progress-style shape token: a row of icons, or Velvet Rose's thin line with a diamond. */
  progressStyle: 'icons' | 'line';
  /** The selected-answer marker for Sweetheart is a wax-seal heart; other themes use the plain icon. */
  seal?: boolean;
  copy: ThemeCopy;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  sweetheart,
  'plush-picnic': plushPicnic,
  'rainy-cafe': rainyCafe,
  'golden-boardwalk': goldenBoardwalk,
  'cloud-nine': cloudNine,
  moonlit,
  'velvet-rose': velvetRose,
};

export const DEFAULT_LIGHT: ThemeId = 'sweetheart';
export const DEFAULT_DARK: ThemeId = 'moonlit';

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}

export function isDecor(v: unknown): v is Decor {
  return typeof v === 'string' && (DECOR_LEVELS as readonly string[]).includes(v);
}

/** The first valid theme id among the candidates (account, then cookie), else Sweetheart. */
export function pickTheme(...candidates: unknown[]): ThemeId {
  return candidates.find(isThemeId) ?? DEFAULT_LIGHT;
}

/** The first valid level among the candidates (account, then cookie), else Full. The old stored word "subtle" means Calm. */
export function pickDecor(...candidates: unknown[]): Decor {
  const norm = (v: unknown) => (v === 'subtle' ? 'calm' : v);
  return candidates.map(norm).find(isDecor) ?? 'full';
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);
