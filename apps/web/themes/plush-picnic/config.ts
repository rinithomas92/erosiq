import type { ThemeConfig } from '../index';

export const plushPicnic: ThemeConfig = {
  id: 'plush-picnic',
  name: 'Plush picnic',
  mood: 'Cuddly. Cozy. Comfy.',
  mode: 'light',
  chrome: '#ddf0f8',
  romance: 2,
  progressIcon: 'paw',
  selectedIcon: 'paw',
  progressStyle: 'icons',
  copy: {
    sectionComplete: () => 'Picnic packed',
    captions: {
      hero: 'A teddy and a kitten on a picnic blanket',
      'section-complete': 'The teddy waves',
      'invite-sent': 'The kitten carries your invite away',
      waiting: 'The teddy naps; an empty cushion waits beside it',
      calculating: 'The two share a strawberry',
      results: 'They hug, and a heart pops up',
      empty: 'An empty basket with a single strawberry',
    },
  },
};
