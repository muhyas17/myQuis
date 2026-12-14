import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
        404 · Halaman Tidak Ditemukan
      </p>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900">
        Halaman myQuis Tidak Tersedia
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
        Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia di
        penerbitan statis ini.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Beranda myQuis</span>
      </Link>
    </main>
  );
}
