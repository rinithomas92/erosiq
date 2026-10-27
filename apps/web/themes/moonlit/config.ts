import type { ThemeConfig } from '../index';

export const moonlit: ThemeConfig = {
  id: 'moonlit',
  name: 'Moonlit',
  mood: 'Quiet. Dreamy. Together.',
  mode: 'dark',
  chrome: '#1c2140',
  romance: 2,
  progressIcon: 'star',
  selectedIcon: 'star',
  progressStyle: 'icons',
  copy: {
    sectionComplete: () => 'Two more stars found',
    captions: {
      hero: 'Two lanterns glowing on a small rowboat',
      'section-complete': 'A shooting star crosses the sky',
      'invite-sent': 'A paper lantern floats up into the sky',
      waiting: 'One lantern glows on the boat; the other is a dim outline',
      calculating: 'Stars connect one by one',
      results: 'Your two stars join into a constellation',
      empty: 'A quiet lake with one firefly',
    },
  },
};
