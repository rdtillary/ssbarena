import type { MetadataRoute } from 'next';

// Web app manifest: makes the site installable and is what the Play Store app is built from.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'SSB Arena — SSB Simulator',
    short_name: 'SSB Arena',
    description:
      'SSB simulator: PPDT, OIR, TAT, WAT, SRT, Lecturette and OLQ analysis for NDA, CDS, AFCAT and TES aspirants.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#090D16',
    theme_color: '#090D16',
    categories: ['education'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
