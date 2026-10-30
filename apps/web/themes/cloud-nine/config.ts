import type { ThemeConfig } from '../index';

export const cloudNine: ThemeConfig = {
  id: 'cloud-nine',
  name: 'Cloud nine',
  mood: 'Airy. Hopeful. Floating.',
  mode: 'light',
  chrome: '#d3e6f8',
  romance: 1,
  progressIcon: 'balloon',
  selectedIcon: 'balloon',
  progressStyle: 'icons',
  copy: {
    sectionComplete: () => 'Floating higher',
    captions: {
      hero: 'Two hot-air balloons drifting side by side',
      'section-complete': 'Both balloons rise a little higher',
      'invite-sent': 'A paper plane loops and flies off with your invite',
      waiting: 'One balloon hovers; the other is still inflating',
      calculating: 'The clouds part slowly',
      results: 'The two balloons drift together',
      empty: 'An empty sky with one paper plane',
    },
  },
};
