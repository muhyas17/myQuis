import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#047857',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'myQuis',
  description:
    'Platform Bank Materi & Bank Soal interaktif untuk menyusun soal analitis, latihan terarah, pembahasan terstruktur, dan ringkasan materi.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'myQuis',
  },
  icons: {
    icon: [
      { url: `${basePath}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' },
      { url: `${basePath}/pwa-512x512.png`, sizes: '512x512', type: 'image/png' },
    ],
    apple: `${basePath}/apple-touch-icon.png`,
  },
  openGraph: {
    title: 'myQuis',
    description:
      'Platform Bank Materi & Bank Soal interaktif untuk menyusun soal analitis, latihan terarah, pembahasan terstruktur, dan ringkasan materi.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'myQuis',
    description:
      'Platform Bank Materi & Bank Soal interaktif untuk menyusun soal analitis, latihan terarah, pembahasan terstruktur, dan ringkasan materi.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body
        className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
