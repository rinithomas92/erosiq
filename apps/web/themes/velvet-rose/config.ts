import { roman, type ThemeConfig } from '../index';

export const velvetRose: ThemeConfig = {
  id: 'velvet-rose',
  name: 'Velvet Rose',
  mood: 'Bold. Luxe. Devoted.',
  mode: 'dark',
  chrome: '#0b0708',
  romance: 3,
  progressIcon: 'diamond',
  selectedIcon: 'diamond',
  progressStyle: 'line',
  copy: {
    sectionComplete: (n) => `Section ${roman(n)} complete — a toast to you both`,
    captions: {
      hero: 'Two champagne flutes clinking in gold line art',
      'section-complete': 'The sparkle glints above the flutes',
      'invite-sent': 'A black envelope sealed in gold slides away',
      waiting: 'One flute is filled; the other waits empty',
      calculating: 'Gold dust drifts down and settles',
      results: 'The flutes clink and the rose blooms open',
      empty: 'A single empty flute in the glow',
    },
  },
};
