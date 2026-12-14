'use client';

import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../lib/use-pwa-install';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!canInstall && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (canInstall) {
      void promptInstall();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap'
        }
      >
        {isIOS && !canInstall ? (
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>Pasang Aplikasi</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Panduan iPhone &amp; iPad (Safari)
                </p>
                <h2
                  id="ios-install-title"
                  className="mt-1 font-display text-lg font-bold text-slate-900"
                >
                  Pasang myQuis ke Layar Utama
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Tutup panduan"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-bold text-emerald-700">1.</span>
                <span>
                  Ketuk ikon{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    Bagikan <Share className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  </span>{' '}
                  pada bilah bawah Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-bold text-emerald-700">2.</span>
                <span>
                  Gulir ke bawah lalu pilih{' '}
                  <strong className="font-semibold text-slate-900">
                    Tambah ke Layar Utama
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-bold text-emerald-700">3.</span>
                <span>
                  Ketuk <strong className="font-semibold text-slate-900">Tambah</strong>{' '}
                  di pojok kanan atas untuk membuka myQuis seperti aplikasi native.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
