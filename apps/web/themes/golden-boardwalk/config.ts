import type { ThemeConfig } from '../index';

export const goldenBoardwalk: ThemeConfig = {
  id: 'golden-boardwalk',
  name: 'Golden boardwalk',
  mood: 'Breezy. Giddy. Fun.',
  mode: 'light',
  chrome: '#ffe3cf',
  romance: 1,
  progressIcon: 'shell',
  selectedIcon: 'shell',
  progressStyle: 'icons',
  copy: {
    sectionComplete: () => 'One more turn of the wheel',
    captions: {
      hero: 'Two sets of footprints walking toward a heart in the sand',
      'section-complete': 'The Ferris wheel turns one notch',
      'invite-sent': 'A message in a bottle bobs out to sea',
      waiting: 'One set of footprints waits at the heart; the other is still on its way',
      calculating: 'Waves wash in and out over the sand',
      results: 'The footprints meet and two cabins reach the top together',
      empty: 'A lone sandcastle',
    },
  },
};
