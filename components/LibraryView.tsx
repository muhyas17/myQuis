'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileEdit,
  FilePlus2,
  FileUp,
  HardDrive,
  Link2,
  Pencil,
  Play,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { StudyDeck } from '../data/quiz-data';
import type { QuizHistoryEntry } from '../lib/quiz-engine';
import {
  createBackupBundle,
  encodeDeckShareToken,
  parseAndValidateBackup,
  type BackupBundle,
  type BackupTrackingMeta,
} from '../lib/deck-store';
import { PrintDeckSheet } from './PrintDeckSheet';

interface LibraryViewProps {
  decks: StudyDeck[];
  activeDeckId: string;
  history: QuizHistoryEntry[];
  bookmarks: string[];
  backupMeta: BackupTrackingMeta;
  onBackupExported: () => void;
  onLoadSampleDecks: () => number;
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

const APP_BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(
  /\/$/,
  ''
);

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

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function formatBackupTime(iso: string | null): string {
  if (!iso) return 'Belum pernah diekspor';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return 'Tercatat';
  }
}

export function LibraryView({
  decks,
  activeDeckId,
  history,
  bookmarks,
  backupMeta,
  onBackupExported,
  onLoadSampleDecks,
  onSelectDeck,
  onStartDeckQuiz,
  onEditDeck,
  onRenameDeck,
  onDeleteDeck,
  onOpenCreator,
  onOpenManualCreator,
  onApplyBackup,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [printingDeck, setPrintingDeck] = useState<StudyDeck | null>(null);
  const [copiedState, setCopiedState] = useState<{
    deckId: string;
    kind: 'link' | 'json';
  } | null>(null);

  const [showPasteJson, setShowPasteJson] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [pendingBackup, setPendingBackup] = useState<BackupBundle | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const totalQuestionCount = decks.reduce(
    (sum, d) => sum + d.questions.length,
    0
  );

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter((deck) => {
      const catText = deck.categories
        .map((c) => `${c.code} ${c.title} ${c.subtitle}`)
        .join(' ')
        .toLowerCase();
      return (
        deck.title.toLowerCase().includes(q) ||
        deck.subtitle.toLowerCase().includes(q) ||
        deck.description.toLowerCase().includes(q) ||
        deck.sourceLabel.toLowerCase().includes(q) ||
        catText.includes(q)
      );
    });
  }, [decks, searchQuery]);

  if (printingDeck) {
    return (
      <PrintDeckSheet
        deck={printingDeck}
        onClose={() => setPrintingDeck(null)}
      />
    );
  }

  const handleExportAll = () => {
    setBackupError(null);
    const bundle = createBackupBundle({ decks, history, bookmarks });
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`myquis-cadangan-${dateStamp}.json`, bundle);
    onBackupExported();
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

  const handleCopyShareLink = async (deck: StudyDeck) => {
    setBackupError(null);
    const encoded = encodeDeckShareToken(deck);
    if (!encoded.ok) {
      const singleBundle = createBackupBundle({
        decks,
        history: [],
        bookmarks: [],
        onlyDeckId: deck.id,
      });
      const copied = await copyTextToClipboard(
        JSON.stringify(singleBundle, null, 2)
      );
      setBackupNotice(
        copied
          ? `Paket "${deck.title}" memiliki banyak soal/pembahasan sehingga melebihi batas panjang tautan URL. JSON paket telah disalin ke clipboard — teman Anda cukup menempelnya di menu "Tempel Teks JSON".`
          : `Paket "${deck.title}" terlalu panjang untuk tautan URL. Gunakan tombol "Salin JSON" atau "Ekspor" untuk membagikannya.`
      );
      return;
    }

    const shareUrl = `${window.location.origin}${APP_BASE_PATH}/#share=${encoded.token}`;
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedState({ deckId: deck.id, kind: 'link' });
      window.setTimeout(() => setCopiedState(null), 2600);
      setBackupNotice(
        `Tautan berbagi untuk "${deck.title}" berhasil disalin. Bagikan tautan tersebut agar penerima dapat langsung mengimpor paket.`
      );
    } else {
      setBackupError(
        'Browser memblokir akses clipboard. Gunakan tombol "Ekspor" untuk membagikan paket ini.'
      );
    }
  };

  const handleCopyDeckJson = async (deck: StudyDeck) => {
    setBackupError(null);
    const bundle = createBackupBundle({
      decks,
      history: [],
      bookmarks: [],
      onlyDeckId: deck.id,
    });
    const copied = await copyTextToClipboard(JSON.stringify(bundle, null, 2));
    if (copied) {
      setCopiedState({ deckId: deck.id, kind: 'json' });
      window.setTimeout(() => setCopiedState(null), 2600);
      setBackupNotice(
        `Teks JSON paket "${deck.title}" disalin ke clipboard. Penerima dapat menempelkannya lewat tombol "Tempel Teks JSON".`
      );
    } else {
      setBackupError('Gagal menyalin JSON ke clipboard.');
    }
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

  const handleParsePastedJson = () => {
    setBackupError(null);
    setBackupNotice(null);
    if (!pastedJson.trim()) {
      setBackupError('Tempel terlebih dahulu teks JSON paket atau cadangan.');
      return;
    }
    const parsed = parseAndValidateBackup(pastedJson);
    if (!parsed.ok) {
      setBackupError(parsed.error);
      setPendingBackup(null);
      return;
    }
    setPendingBackup(parsed.bundle);
    setShowPasteJson(false);
    setPastedJson('');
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

  const handleLoadSamples = () => {
    const added = onLoadSampleDecks();
    setBackupError(null);
    if (added > 0) {
      setBackupNotice(
        `${added} paket contoh (STEM & Literasi) berhasil ditambahkan ke Pustaka Anda.`
      );
    } else {
      setBackupNotice(
        'Seluruh paket contoh sudah tersedia di Pustaka Materi Anda.'
      );
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10 space-y-8">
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
            Kelola koleksi materi, cari topik dengan cepat, bagikan lewat tautan
            atau JSON, dan cetak lembar soal siap uji.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Muat Paket Contoh</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreator}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Materi Baru</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      {decks.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-lg">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul paket, mata pelajaran, atau nama bab..."
              aria-label="Cari paket materi"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Menampilkan {filteredDecks.length} dari {decks.length} paket
          </p>
        </div>
      )}

      {/* Decks Grid or Empty State */}
      <section aria-label="Daftar paket materi">
        {decks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center">
            <BookOpen
              className="mx-auto h-9 w-9 text-slate-300"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
              Pustaka Materi Masih Kosong
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              Unggah dokumen atau tempel catatan agar AI menyusun bank soal,
              buat paket secara manual, atau coba langsung dengan paket contoh
              bawaan.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleLoadSamples}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Coba Paket Contoh</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreator}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Unggah / Tempel Materi</span>
              </button>
              <button
                type="button"
                onClick={onOpenManualCreator}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <FilePlus2
                  className="h-4 w-4 text-slate-700"
                  aria-hidden="true"
                />
                <span>Buat Paket Manual</span>
              </button>
            </div>
          </div>
        ) : filteredDecks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <Search
              className="mx-auto h-8 w-8 text-slate-300"
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Tidak Ada Paket yang Cocok
            </h2>
            <p className="text-sm text-slate-600">
              Tidak ditemukan paket materi untuk kata kunci &ldquo;{searchQuery}
              &rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Reset Pencarian
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredDecks.map((deck) => {
              const isActive = deck.id === activeDeckId;
              const isRenaming = renamingId === deck.id;
              const isConfirmDelete = confirmDeleteId === deck.id;
              const isLinkCopied =
                copiedState?.deckId === deck.id && copiedState.kind === 'link';
              const isJsonCopied =
                copiedState?.deckId === deck.id && copiedState.kind === 'json';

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
                        {deck.sourceFileName ? 'Materi Dokumen' : 'Paket Materi'}{' '}
                        · {deck.categories.length} Kategori ·{' '}
                        <span className="font-mono font-semibold text-slate-700">
                          {deck.questions.length} Soal
                        </span>
                      </span>

                      {isActive && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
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

                  <div className="mt-6 space-y-3 border-t border-slate-200/70 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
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

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditDeck(deck.id)}
                          aria-label={`Sunting soal ${deck.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sunting</span>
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
                          <span>Nama</span>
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

                    {/* Share & Print Row */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink(deck)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition-colors"
                      >
                        {isLinkCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isLinkCopied ? 'Tautan Disalin' : 'Salin Tautan'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyDeckJson(deck)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                      >
                        {isJsonCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isJsonCopied ? 'JSON Disalin' : 'Salin JSON'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPrintingDeck(deck)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cetak Soal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportSingleDeck(deck)}
                        aria-label={`Ekspor file JSON ${deck.title}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ekspor .json</span>
                      </button>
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
                Penyimpanan Lokal &amp; Cadangan Data
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                Seluruh paket soal dan riwayat nilai tersimpan aman langsung di
                browser perangkat ini (tidak sinkron otomatis antar perangkat).
                Ekspor file{' '}
                <span className="font-mono text-xs font-semibold">.json</span>{' '}
                atau tempel JSON di sini untuk memindahkan data ke HP/laptop lain.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>
                  Cadangan terakhir:{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatBackupTime(backupMeta.lastExportedAt)}
                  </strong>
                </span>
                {backupMeta.changesSinceBackup > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {backupMeta.changesSinceBackup} perubahan belum dicadangkan
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportAll}
              disabled={decks.length === 0 && history.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Ekspor Semua (.json)</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Impor File (.json)</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileSelected}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowPasteJson((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <ClipboardPaste className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span>Tempel Teks JSON</span>
            </button>
          </div>
        </div>

        {showPasteJson && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Tempel teks JSON paket soal atau file cadangan di sini:
            </label>
            <textarea
              rows={5}
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              placeholder='{ "schemaVersion": 1, "decks": [ ... ] }'
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleParsePastedJson}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Periksa &amp; Muat JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPasteJson(false);
                  setPastedJson('');
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {backupError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900"
          >
            <AlertCircle
              className="h-4 w-4 text-rose-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{backupError}</span>
          </div>
        )}

        {backupNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-900"
          >
            <CheckCircle2
              className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{backupNotice}</span>
          </div>
        )}

        {pendingBackup && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 space-y-4">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Data JSON Siap Dipulihkan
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
