import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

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

export const metadata: Metadata = {
  title: 'Fikih Munakahat — Kuis Interaktif ASAS',
  description:
    'Platform kuis interaktif Fikih Munakahat (Kitab Nikah sampai Talak & Rujuk) dengan sistem skor kombo, analisis dalil shahih, dan simulasi ujian ASAS.',
  openGraph: {
    title: 'Fikih Munakahat — Kuis Interaktif ASAS',
    description:
      'Platform kuis interaktif Fikih Munakahat (Kitab Nikah sampai Talak & Rujuk) dengan sistem skor kombo, analisis dalil shahih, dan simulasi ujian ASAS.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Fikih Munakahat — Kuis Interaktif ASAS',
    description:
      'Platform kuis interaktif Fikih Munakahat (Kitab Nikah sampai Talak & Rujuk) dengan sistem skor kombo, analisis dalil shahih, dan simulasi ujian ASAS.',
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
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
