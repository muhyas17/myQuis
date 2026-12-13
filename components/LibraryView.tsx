'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  FileEdit,
  FilePlus2,
  FileUp,
  HardDrive,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { StudyDeck } from '../data/quiz-data';
import type { QuizHistoryEntry } from '../lib/quiz-engine';
import {
  createBackupBundle,
  parseAndValidateBackup,
  type BackupBundle,
} from '../lib/deck-store';

interface LibraryViewProps {
  decks: StudyDeck[];
  activeDeckId: string;
  history: QuizHistoryEntry[];
  bookmarks: string[];
  onSelectDeck: (deckId: string) => void;
  onStartDeckQuiz: (deckId: string) => void;
  onEditDeck: (deckId: string) => void;
  onRenameDeck: (deckId: string, newTitle: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onOpenCreator: () => void;
  onOpenManualCreator: () => void;
  onApplyBackup: (bundle: BackupBundle, strategy: 'merge' | 'replace') => {
    addedDecks: number;
    addedHistory: number;
  };
}

function downloadJsonFile(filename: string, payload: unknown) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function LibraryView({
  decks,
  activeDeckId,
  history,
  bookmarks,
  onSelectDeck,
  onStartDeckQuiz,
  onEditDeck,
  onRenameDeck,
  onDeleteDeck,
  onOpenCreator,
  onOpenManualCreator,
  onApplyBackup,
}: LibraryViewProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pendingBackup, setPendingBackup] = useState<BackupBundle | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const totalQuestionCount = decks.reduce((sum, d) => sum + d.questions.length, 0);

  const handleExportAll = () => {
    setBackupError(null);
    const bundle = createBackupBundle({ decks, history, bookmarks });
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`myquis-cadangan-${dateStamp}.json`, bundle);
    setBackupNotice(
      `Berhasil mengekspor cadangan lengkap (${bundle.decks.length} paket materi & ${bundle.history.length} riwayat skor).`
    );
  };

  const handleExportSingleDeck = (deck: StudyDeck) => {
    const bundle = createBackupBundle({
      decks,
      history,
      bookmarks,
      onlyDeckId: deck.id,
    });
    const safeSlug = deck.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    downloadJsonFile(`paket-${safeSlug || deck.id}.json`, bundle);
    setBackupNotice(`Paket "${deck.title}" berhasil diekspor ke file JSON.`);
  };

  const handleBackupFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setBackupError(null);
    setBackupNotice(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (!parsed.ok) {
        setBackupError(parsed.error);
        setPendingBackup(null);
        return;
      }
      setPendingBackup(parsed.bundle);
    } catch {
      setBackupError('Gagal membaca file cadangan dari perangkat Anda.');
    }
  };

  const handleConfirmRestore = (strategy: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const result = onApplyBackup(pendingBackup, strategy);
    setPendingBackup(null);
    setBackupError(null);
    setBackupNotice(
      strategy === 'replace'
        ? `Pemulihan penuh selesai: ${result.addedDecks} paket materi dan ${result.addedHistory} riwayat skor dimuat.`
        : `Penggabungan selesai: ${result.addedDecks} paket materi baru dan ${result.addedHistory} riwayat baru ditambahkan.`
    );
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            Manajemen Multi-Materi · {decks.length} Paket Tersimpan ·{' '}
            {totalQuestionCount} Butir Soal
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
            Pustaka Materi &amp; Bank Soal
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Kelola seluruh koleksi materi dari unggahan dokumen maupun
            penyusunan manual. Beralih topik kapan saja tanpa kehilangan progres
            dan riwayat nilai.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreator}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Materi Baru</span>
        </button>
      </div>

      {/* Decks Grid or Empty State */}
      <section aria-label="Daftar paket materi">
        {decks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
              Pustaka Materi Masih Kosong
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              Belum ada paket materi atau bank soal yang tersimpan. Unggah modul
              PDF/teks agar AI menyusun soal secara otomatis, susun paket secara
              manual, atau pulihkan data dari file cadangan JSON di bawah.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenCreator}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Unggah Dokumen Pertama</span>
              </button>
              <button
                type="button"
                onClick={onOpenManualCreator}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <FilePlus2 className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span>Buat Paket Manual</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {decks.map((deck) => {
              const isActive = deck.id === activeDeckId;
              const isRenaming = renamingId === deck.id;
              const isConfirmDelete = confirmDeleteId === deck.id;

              return (
                <article
                  key={deck.id}
                  className={`flex flex-col justify-between rounded-2xl border p-6 transition-shadow hover:shadow-md ${
                    isActive
                      ? 'border-emerald-400 bg-emerald-50/25'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-500">
                        {deck.sourceFileName ? 'Materi Dokumen' : 'Paket Manual'}{' '}
                        · {deck.categories.length} Kategori ·{' '}
                        <span className="font-mono font-semibold text-slate-700">
                          {deck.questions.length} Soal
                        </span>
                      </span>

                      {isActive && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Materi Aktif</span>
                        </span>
                      )}
                    </div>

                    {isRenaming ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label="Nama baru paket materi"
                          className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (renameDraft.trim()) {
                              onRenameDeck(deck.id, renameDraft.trim());
                            }
                            setRenamingId(null);
                          }}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <h2 className="mt-3 font-display text-xl font-bold text-slate-900 leading-snug">
                        {deck.title}
                      </h2>
                    )}

                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {deck.sourceLabel}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600 line-clamp-3">
                      {deck.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => onStartDeckQuiz(deck.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mulai Kuis Paket Ini</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectDeck(deck.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Gunakan Materi</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditDeck(deck.id)}
                        aria-label={`Sunting soal ${deck.title}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sunting Soal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(deck.id);
                          setRenameDraft(deck.title);
                          setConfirmDeleteId(null);
                        }}
                        aria-label={`Ubah nama ${deck.title}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ubah Nama</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportSingleDeck(deck)}
                        aria-label={`Ekspor ${deck.title}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ekspor</span>
                      </button>

                      {!isConfirmDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(deck.id)}
                          aria-label={`Hapus ${deck.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteDeck(deck.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-rose-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                          >
                            Konfirmasi
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Long-Term Backup & Restore Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 shrink-0">
              <HardDrive className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Cadangan &amp; Pemulihan Data Jangka Panjang
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                Seluruh bank soal, riwayat skor, dan soal bertanda disimpan
                langsung di penyimpanan browser Anda. Ekspor file{' '}
                <span className="font-mono text-xs font-semibold">.json</span>{' '}
                secara berkala untuk memindahkan atau mengamankan data ke perangkat
                lain.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Ekspor Semua Cadangan (.json)</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Impor Cadangan (.json)</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileSelected}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {backupError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900"
          >
            <AlertCircle className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{backupError}</span>
          </div>
        )}

        {backupNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{backupNotice}</span>
          </div>
        )}

        {pendingBackup && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 space-y-4">
            <div>
              <p className="text-sm font-bold text-slate-900">
                File Cadangan Siap Dipulihkan
              </p>
              <p className="mt-1 text-xs sm:text-sm text-slate-700">
                Terbaca{' '}
                <span className="font-mono font-semibold">
                  {pendingBackup.decks.length}
                </span>{' '}
                paket materi,{' '}
                <span className="font-mono font-semibold">
                  {pendingBackup.history.length}
                </span>{' '}
                riwayat skor, dan{' '}
                <span className="font-mono font-semibold">
                  {pendingBackup.bookmarks.length}
                </span>{' '}
                soal ditandai.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleConfirmRestore('merge')}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Gabungkan dengan Data Saat Ini
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore('replace')}
                className="rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
              >
                Pulihkan Penuh (Timpa Data Saat Ini)
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
