import type { MetadataRoute } from 'next';

// Installable PWA (architecture: Tech stack "PWA"). Icons are interim until the final app icon from
// the ErosIQ-Final-Logos kit arrives (docs/decisions.md D-002).
// TODO(technical architecture - mvp.md §Tech stack "PWA"; Milestone 4): Serwist service worker for the
// offline-tolerant questionnaire.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ErosIQ',
    short_name: 'ErosIQ',
    description: 'A private compatibility assessment for two people who already know each other.',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    background_color: '#FAF6F3',
    theme_color: '#48283F',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
