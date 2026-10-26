// Colour tokens for scenes. On screen they resolve to the live CSS variables (so dark mode works); in the PDF
// they resolve to the explicit light-theme values copied from app/globals.css (:root, the Branding doc).
export const TOKENS = ['page', 'surface', 'tint', 'blush', 'text', 'muted', 'line', 'ctl', 'mark', 'rose', 'premium', 'insight', 'onMark'] as const;
export type Token = (typeof TOKENS)[number];

/** CSS variable behind each token (theme-aware). `rose` is the progress and selection accent. */
export const CSS_VAR: Record<Token, string> = {
  page: '--bg',
  surface: '--surface',
  tint: '--tint',
  blush: '--blush',
  text: '--text',
  muted: '--muted',
  line: '--line',
  ctl: '--ctl',
  mark: '--mark',
  rose: '--prog',
  premium: '--premium',
  insight: '--insight',
  onMark: '--on-action',
};

/** Light-theme hex values (globals.css :root). The PDF always uses these. */
export const LIGHT_HEX: Record<Token, string> = {
  page: '#FAF6F3',
  surface: '#FFFDFB',
  tint: '#F3E6E2',
  blush: '#EAD3CE',
  text: '#48283F',
  muted: '#634E5B',
  line: '#E6D6D3',
  ctl: '#9C7F8E',
  mark: '#48283F',
  rose: '#C98295',
  premium: '#963F55',
  insight: '#849C8A',
  onMark: '#FAF6F3',
};
