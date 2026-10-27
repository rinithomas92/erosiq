import type { ThemeConfig } from '../index';

export const sweetheart: ThemeConfig = {
  id: 'sweetheart',
  name: 'Sweetheart',
  mood: 'Soft. Sweet. Smitten.',
  mode: 'light',
  chrome: '#fce4ea',
  romance: 3,
  progressIcon: 'heart',
  selectedIcon: 'heart',
  progressStyle: 'icons',
  seal: true,
  copy: {
    sectionComplete: () => 'Another letter sealed',
    captions: {
      hero: 'Two sealed letters, floating side by side',
      'section-complete': 'A petal flutters onto the card',
      'invite-sent': 'Your letter is sealed and on its way',
      waiting: 'Your letter waits on the windowsill; theirs is on its way',
      calculating: 'Two hearts drift together and become one',
      results: 'The seal breaks and your letter unfolds',
      empty: 'A blank letter, waiting to be written',
    },
  },
};
