import type { ThemeConfig } from '../index';

export const rainyCafe: ThemeConfig = {
  id: 'rainy-cafe',
  name: 'Rainy café',
  mood: 'Warm. Slow. Close.',
  mode: 'light',
  chrome: '#f3e4d4',
  romance: 2,
  progressIcon: 'cup',
  selectedIcon: 'cup',
  progressStyle: 'icons',
  copy: {
    sectionComplete: () => 'Another cup poured',
    captions: {
      hero: 'Two mugs with latte-art hearts by the rainy window',
      'section-complete': 'One mug gets a refill',
      'invite-sent': 'A folded note slides out from under a saucer',
      waiting: 'One mug steams; the other seat is reserved',
      calculating: 'Latte art slowly forms a heart',
      results: 'The two mugs clink and the steam curls into a heart',
      empty: 'An empty table with one mug',
    },
  },
};
