'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  Compass,
  FilePlus2,
  FileText,
  Flame,
  FolderOpen,
  GraduationCap,
  Layers,
  Play,
  RotateCcw,
  Scale,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Upload,
} from 'lucide-react';
import type {
  CategoryId,
  QuizCategory,
  StudyDeck,
} from '../data/quiz-data';
import type { BackupTrackingMeta } from '../lib/deck-store';
import type {
  CategoryMasteryStat,
  DifficultyFilter,
  QuizHistoryEntry,
  QuizMode,
  SavedQuizSession,
  SessionScope,
} from '../lib/quiz-engine';

interface HomeDashboardProps {
  deck: StudyDeck | null;
  selectedMode: QuizMode;
  onSelectMode: (mode: QuizMode) => void;
  examDurationMinutes: number | null;
  onSelectExamDuration: (minutes: number | null) => void;
  difficultyFilter: DifficultyFilter;
  onSelectDifficultyFilter: (filter: DifficultyFilter) => void;
  savedSession: SavedQuizSession | null;
  onResumeSavedSession: () => void;
  onDiscardSavedSession: () => void;
  backupMeta: BackupTrackingMeta;
  onLoadSampleDecks: () => void;
  onStartQuiz: (scope: SessionScope) => void;
  onOpenStudyHub: () => void;
  onOpenHistory: () => void;
  onOpenLibrary: () => void;
  onOpenCreator: () => void;
  onOpenManualCreator: () => void;
  history: QuizHistoryEntry[];
  mastery: Record<CategoryId, CategoryMasteryStat>;
  bookmarkCount: number;
  pwaInstallAction?: React.ReactNode;
}

const CATEGORY_ICONS = [
  BookOpen,
  Layers,
  Scale,
  Compass,
  FileText,
];

const DIFFICULTY_OPTIONS: { value: DifficultyFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'Dasar', label: 'Dasar' },
  { value: 'Menengah', label: 'Menengah' },
  { value: 'HOTS C4-C6', label: 'HOTS C4–C6' },
];

const EXAM_DURATION_PRESETS: { value: number | null; label: string }[] = [
  { value: 15, label: '15 Menit' },
  { value: 30, label: '30 Menit' },
  { value: 60, label: '60 Menit' },
  { value: null, label: 'Tanpa Batas' },
];

function getCategoryIconStyle(accent: QuizCategory['accentColor']) {
  switch (accent) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'sky':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'amber':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'violet':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    case 'rose':
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function HomeDashboard({
  deck,
  selectedMode,
  onSelectMode,
  examDurationMinutes,
  onSelectExamDuration,
  difficultyFilter,
  onSelectDifficultyFilter,
  savedSession,
  onResumeSavedSession,
  onDiscardSavedSession,
  backupMeta,
  onLoadSampleDecks,
  onStartQuiz,
  onOpenStudyHub,
  onOpenHistory,
  onOpenLibrary,
  onOpenCreator,
  onOpenManualCreator,
  history,
  mastery,
  bookmarkCount,
  pwaInstallAction,
}: HomeDashboardProps) {
  const [customMinutes, setCustomMinutes] = useState('45');

  if (!deck) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10 space-y-6">
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div>
              <p className="text-xs font-medium text-emerald-800">
                myQuis · Bank Materi &amp; Bank Soal Interaktif
              </p>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.5rem] lg:leading-[1.15] [text-wrap:balance]">
                Ubah Dokumen &amp; Catatan Jadi Bank Soal Siap Uji
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
                Unggah modul PDF, tempel ringkasan catatan kuliah, atau coba
                langsung paket contoh bawaan. Dilengkapi dukungan rumus STEM,
                Mode Ujian tertutup, acak opsi otomatis, dan cetak lembar soal.
              </p>
            </div>

            <div className="mt-8 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onLoadSampleDecks}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Muat Paket Contoh</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onOpenCreator}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <Upload className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>Unggah / Tempel Materi</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenManualCreator}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <FilePlus2 className="h-4 w-4 text-slate-700" aria-hidden="true" />
                  <span>Buat Manual</span>
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Mendukung unggahan file{' '}
                <span className="font-mono font-semibold text-slate-700">.pdf</span>,{' '}
                <span className="font-mono font-semibold text-slate-700">.txt</span>, dan{' '}
                <span className="font-mono font-semibold text-slate-700">.md</span>{' '}
                hingga <span className="font-mono font-semibold text-slate-700">4 MB</span>,
                atau tempel teks catatan tanpa batas ukuran file.
              </p>
            </div>
          </motion.div>

          {/* Right Column: Alur Kerja Bank Materi */}
          <motion.aside
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Alur Kerja Bank Materi
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Dirancang untuk belajar mandiri maupun kelas lintas mata pelajaran.
              </p>

              <div className="mt-6 space-y-5">
                <div className="flex items-start gap-3">
                  <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      1. Pemetaan Topik, Rumus STEM &amp; Bab
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Susun paket baru atau gabungkan bab tambahan ke paket yang
                      sudah ada dengan rendering rumus matematika dan sains yang rapi.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                    <Target className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      2. Mode Latihan, 30 Detik, &amp; Ujian Tertutup
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Opsi A–E teracak tiap sesi, navigasi nomor dengan penanda
                      ragu-ragu, serta simpan progres otomatis jika sesi terputus.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      3. Bagikan Tautan, Cetak Soal &amp; Pasang PWA
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Semua paket tersimpan lokal di perangkat Anda, mudah dicetak,
                      dibagikan lewat tautan/JSON, serta bisa dipasang di layar utama HP.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900 transition-colors"
              >
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                <span>Buka Pustaka &amp; Impor JSON</span>
              </button>

              {pwaInstallAction}
            </div>
          </motion.aside>
        </section>

        {/* 4-Column Empty Status Strip */}
        <section
          aria-label="Ringkasan workspace myQuis"
          className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 sm:grid-cols-4"
        >
          <div>
            <p className="text-xs text-slate-500">Bank Soal Tersimpan</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              0 Butir
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Paket Contoh Siap Muat</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700">
              2 Paket
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Batas File / Jalur Teks</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 pt-1">
              ≤ 4 MB / Tempel Teks
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Penyimpanan Data</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 pt-1 truncate">
              Lokal Browser + JSON
            </p>
          </div>
        </section>
      </main>
    );
  }

  const deckHistory = history.filter((h) => h.deckId === deck.id);
  const totalAttempts = deckHistory.length;
  const bestTotalScore =
    deckHistory.length > 0
      ? Math.max(...deckHistory.map((h) => h.totalScore))
      : 0;
  const averageAccuracy =
    deckHistory.length > 0
      ? Math.round(
          deckHistory.reduce((sum, h) => sum + h.accuracyPercent, 0) /
            deckHistory.length
        )
      : 0;

  const filteredQuestions =
    difficultyFilter === 'all'
      ? deck.questions
      : deck.questions.filter((q) => q.difficulty === difficultyFilter);

  const hotsCount = deck.questions.filter(
    (q) => q.difficulty === 'HOTS C4-C6' || q.isOfficialHots
  ).length;
  const fullDeckCount = filteredQuestions.length;
  const mixedCount = Math.min(12, filteredQuestions.length);

  const savedAnsweredCount = savedSession
    ? savedSession.answersByIndex.filter((a) => a !== null).length
    : 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10 space-y-6">
      {/* Resume Saved Quiz Banner */}
      {savedSession && (
        <section
          aria-label="Sesi kuis tersimpan"
          className="flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white text-amber-700">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Ada Sesi Kuis yang Belum Selesai
              </p>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-700">
                {savedSession.deckTitle} · {savedSession.scopeTitle} ·{' '}
                <span className="font-mono font-semibold">
                  {savedAnsweredCount}/{savedSession.questions.length}
                </span>{' '}
                soal terjawab
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResumeSavedSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lanjutkan Sesi</span>
            </button>
            <button
              type="button"
              onClick={onDiscardSavedSession}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Buang Sesi
            </button>
          </div>
        </section>
      )}

      {/* Backup Reminder Banner when >= 3 unsaved changes */}
      {backupMeta.changesSinceBackup >= 3 && (
        <section
          aria-label="Pengingat cadangan lokal"
          className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <AlertTriangle
              className="h-4 w-4 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <span>
              Semua data tersimpan lokal di browser ini ({backupMeta.changesSinceBackup}{' '}
              perubahan baru belum diekspor ke cadangan{' '}
              <span className="font-mono font-semibold">.json</span>).
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap text-left"
          >
            Cadangkan di Pustaka
          </button>
        </section>
      )}

      {/* Hero Split Grid */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <motion.div
          key={deck.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {deck.subtitle}
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.5rem] lg:leading-[1.15] [text-wrap:balance]">
              {deck.title}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              {deck.description}
            </p>
          </div>

          <div className="mt-7 space-y-5">
            {/* Mode Segmented Selector (3 Modes) */}
            <div>
              <span className="block text-xs font-semibold text-slate-500 mb-2">
                Pilih Mode Latihan &amp; Evaluasi
              </span>
              <div
                role="group"
                aria-label="Mode permainan kuis"
                className="grid grid-cols-3 w-full rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1"
              >
                <button
                  type="button"
                  onClick={() => onSelectMode('practice')}
                  aria-pressed={selectedMode === 'practice'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap min-w-0 ${
                    selectedMode === 'practice'
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen
                    className="h-4 w-4 text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Latihan</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('timed')}
                  aria-pressed={selectedMode === 'timed'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap min-w-0 ${
                    selectedMode === 'timed'
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Timer
                    className="h-4 w-4 text-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Waktu 30d</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('exam')}
                  aria-pressed={selectedMode === 'exam'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap min-w-0 ${
                    selectedMode === 'exam'
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ClipboardCheck
                    className="h-4 w-4 text-sky-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Mode Ujian</span>
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {selectedMode === 'practice'
                  ? `Tanpa batas waktu, pembahasan langsung muncul tiap soal. Opsi A–E otomatis diacak.`
                  : selectedMode === 'timed'
                    ? '30 detik per soal dengan bonus kecepatan dan pengali kombo hingga 2.0x.'
                    : 'Ujian tertutup: bebas lompat nomor, tandai ragu-ragu, kunci & pembahasan terbuka di akhir.'}
              </p>
            </div>

            {/* Flexible Exam Timer Selector */}
            {selectedMode === 'exam' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Durasi Waktu Ujian
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {examDurationMinutes
                      ? `${examDurationMinutes} menit`
                      : 'Tanpa batas waktu'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {EXAM_DURATION_PRESETS.map((preset) => {
                    const active = examDurationMinutes === preset.value;
                    return (
                      <button
                        key={String(preset.value)}
                        type="button"
                        onClick={() => onSelectExamDuration(preset.value)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-emerald-600 bg-emerald-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}

                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-1">
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={customMinutes}
                      onChange={(e) => {
                        setCustomMinutes(e.target.value);
                        const parsed = Number(e.target.value);
                        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 180) {
                          onSelectExamDuration(Math.round(parsed));
                        }
                      }}
                      aria-label="Durasi menit khusus"
                      className="w-12 text-center font-mono text-xs text-slate-900 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-500">mnt</span>
                  </div>
                </div>
              </div>
            )}

            {/* Difficulty Filter Strip */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-500">
                  Filter Tingkat Kesulitan Soal
                </span>
                <span className="font-mono text-xs text-slate-600">
                  {fullDeckCount} soal tersedia
                </span>
              </div>
              <div
                role="group"
                aria-label="Filter tingkat kesulitan"
                className="flex flex-wrap gap-1.5"
              >
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const countForLevel =
                    opt.value === 'all'
                      ? deck.questions.length
                      : deck.questions.filter((q) => q.difficulty === opt.value)
                          .length;
                  const active = difficultyFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={countForLevel === 0}
                      onClick={() => onSelectDifficultyFilter(opt.value)}
                      aria-pressed={active}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label} ({countForLevel})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={fullDeckCount === 0}
                onClick={() => onStartQuiz('full-deck')}
                className="inline-flex items-center gap-2.5 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-40 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <span>Mulai Simulasi ({fullDeckCount} Soal)</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={mixedCount === 0}
                onClick={() => onStartQuiz('mixed-all')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-40 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>Acak Cepat ({mixedCount} Soal)</span>
              </button>

              {hotsCount > 0 && (
                <button
                  type="button"
                  onClick={() => onStartQuiz('hots-only')}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-950 hover:bg-amber-100 transition-colors whitespace-nowrap"
                >
                  <Target className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>Latihan Khusus HOTS ({hotsCount})</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right Column: Progress & Module Overview */}
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div>
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Papan Progres Materi
              </h2>
              <button
                type="button"
                onClick={onOpenHistory}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap"
              >
                Lihat Riwayat
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-100 py-5">
              <div>
                <p className="text-xs text-slate-500">Skor Tertinggi</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {bestTotalScore.toLocaleString('id-ID')}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Akurasi Rata-rata</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {averageAccuracy}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sesi Selesai</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-800">
                  {totalAttempts}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Soal Ditandai</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-800">
                  {bookmarkCount}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Fitur Evaluasi &amp; Kenyamanan
              </p>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                <Flame
                  className="h-4 w-4 text-amber-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold text-slate-800">
                    Kombo &amp; Acak Opsi:
                  </strong>{' '}
                  Urutan A–E teracak otomatis tiap sesi dengan pengali kombo hingga{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    2.0x
                  </span>
                  .
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                <Clock
                  className="h-4 w-4 text-sky-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold text-slate-800">
                    Pintasan &amp; Simpan Otomatis:
                  </strong>{' '}
                  Tekan A–E atau 1–5 di keyboard, plus progres tersimpan otomatis
                  jika halaman tertutup.
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onOpenStudyHub}
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900 transition-colors"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Buka Ringkasan Materi</span>
            </button>

            <div className="flex items-center gap-3">
              {pwaInstallAction}
              <button
                type="button"
                onClick={onOpenCreator}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-emerald-800 underline underline-offset-4 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Materi</span>
              </button>
            </div>
          </div>
        </motion.aside>
      </section>

      {/* 4-Column Summary Strip */}
      <section
        aria-label="Statistik paket materi aktif"
        className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 sm:grid-cols-4"
      >
        <div>
          <p className="text-xs text-slate-500">Bank Soal Paket Ini</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
            {deck.questions.length} Butir
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Kategori Tematik</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
            {deck.categories.length} Topik
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">
            {hotsCount > 0 ? 'Butir Soal HOTS C4–C6' : 'Mode Evaluasi'}
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
            {hotsCount > 0 ? `${hotsCount} Soal` : 'Latihan, 30d & Ujian'}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Sumber Referensi</p>
          <p className="mt-1 text-sm font-semibold text-slate-900 pt-1 truncate">
            {deck.sourceLabel}
          </p>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Pilih Kategori Soal
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Latih setiap topik secara terfokus atau langsung uji kesiapan
              dengan simulasi paket lengkap.
            </p>
          </div>
          <p className="text-xs text-slate-500 whitespace-nowrap">
            Mode aktif:{' '}
            <span className="font-semibold text-slate-800">
              {selectedMode === 'exam'
                ? 'Mode Ujian Tertutup'
                : selectedMode === 'timed'
                  ? 'Tantangan Waktu 30d'
                  : 'Latihan Terbimbing'}
            </span>
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {deck.categories.map((category, idx) => {
            const Icon = CATEGORY_ICONS[idx % CATEGORY_ICONS.length];
            const totalCatCount = deck.questions.filter(
              (q) => q.categoryId === category.id
            ).length;
            const filteredCatCount = filteredQuestions.filter(
              (q) => q.categoryId === category.id
            ).length;
            const catStat = mastery[category.id];

            return (
              <article
                key={category.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${getCategoryIconStyle(
                        category.accentColor
                      )}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                      {category.code} · {category.chapterRef}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-bold text-slate-900 leading-snug">
                    {category.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {category.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {category.description}
                  </p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    <span>
                      {difficultyFilter === 'all'
                        ? `${totalCatCount} Soal`
                        : `${filteredCatCount}/${totalCatCount} Soal`}
                    </span>
                    {catStat && catStat.attempts > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-emerald-700 font-semibold">
                          Terbaik {catStat.bestAccuracy}%
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={filteredCatCount === 0}
                    onClick={() => onStartQuiz(category.id)}
                    aria-label={`Mulai kuis ${category.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                  >
                    <span>Mulai Kuis</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}

          {/* Full Simulation Card */}
          <article className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 transition-shadow hover:shadow-md">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-700 text-white">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-emerald-800 whitespace-nowrap">
                  Evaluasi Menyeluruh
                </span>
              </div>

              <h3 className="mt-4 font-display text-lg font-bold text-slate-900 leading-snug">
                Simulasi Lengkap Seluruh Paket
              </h3>
              <p className="mt-1 text-xs font-medium text-emerald-800">
                {fullDeckCount} Butir Soal Lintas Kategori
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                Kerjakan {fullDeckCount} butir soal terpilih dari paket &ldquo;
                {deck.title}&rdquo; untuk mengukur penguasaan menyeluruh.
              </p>
            </div>

            <div className="mt-6 border-t border-emerald-200/70 pt-4 flex items-center justify-between gap-3">
              <div className="text-xs text-emerald-900 font-mono tabular-nums">
                <span>{fullDeckCount} Soal · Skala 100</span>
              </div>

              <button
                type="button"
                disabled={fullDeckCount === 0}
                onClick={() => onStartQuiz('full-deck')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <span>Mulai Simulasi</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
