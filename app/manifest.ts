import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

export default function manifest(): MetadataRoute.Manifest {
  const scopeUrl = `${basePath || ''}/`;

  return {
    name: 'myQuis — Bank Materi & Bank Soal Interaktif',
    short_name: 'myQuis',
    description:
      'Platform Bank Materi & Bank Soal lintas mata pelajaran dengan Mode Ujian tertutup, rumus STEM, dan dukungan belajar offline.',
    id: scopeUrl,
    start_url: scopeUrl,
    scope: scopeUrl,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f8fafc',
    theme_color: '#047857',
    lang: 'id',
    categories: ['education', 'productivity'],
    icons: [
      {
        src: `${basePath}/pwa-192x192.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${basePath}/pwa-512x512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${basePath}/pwa-maskable-512x512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: `${basePath}/icon.svg`,
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
