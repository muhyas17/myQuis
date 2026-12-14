'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Compass,
  Play,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { CategoryId, QuizQuestion, StudyDeck } from '../data/quiz-data';
import {
  findWeakestCategory,
  type CategoryMasteryStat,
  type QuizHistoryEntry,
  type SessionScope,
} from '../lib/quiz-engine';
import { RichText } from './RichText';

interface HistoryViewProps {
  activeDeck: StudyDeck | null;
  allDecks: StudyDeck[];
  history: QuizHistoryEntry[];
  mastery: Record<CategoryId, CategoryMasteryStat>;
  bookmarkedIds: string[];
  onToggleBookmark: (questionId: string) => void;
  onStartQuiz: (scope: SessionScope) => void;
  onOpenStudyCategory?: (categoryId: string) => void;
  onPracticeBookmarked?: (questions: QuizQuestion[], targetDeck?: StudyDeck) => void;
  onClearHistory: () => void;
  onOpenCreator: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

function formatCompletedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function HistoryView({
  activeDeck,
  allDecks,
  history,
  mastery,
  bookmarkedIds,
  onToggleBookmark,
  onStartQuiz,
  onOpenStudyCategory,
  onPracticeBookmarked,
  onClearHistory,
  onOpenCreator,
}: HistoryViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [bookmarkScope, setBookmarkScope] = useState<'all' | 'active'>('all');

  const weakestTopic = useMemo(
    () =>
      activeDeck ? findWeakestCategory(activeDeck.categories, mastery) : null,
    [activeDeck, mastery]
  );

  const bookmarkedQuestions = useMemo(() => {
    const bookmarkSet = new Set(bookmarkedIds);
    const seen = new Set<string>();
    const results: { deck: StudyDeck; question: QuizQuestion }[] = [];

    for (const d of allDecks) {
      for (const q of d.questions) {
        if (bookmarkSet.has(q.id) && !seen.has(q.id)) {
          seen.add(q.id);
          results.push({ deck: d, question: q });
        }
      }
    }
    return results;
  }, [allDecks, bookmarkedIds]);

  const activeDeckBookmarks = useMemo(
    () =>
      activeDeck
        ? bookmarkedQuestions.filter((item) => item.deck.id === activeDeck.id)
        : [],
    [bookmarkedQuestions, activeDeck]
  );

  const visibleBookmarks =
    bookmarkScope === 'active' && activeDeck
      ? activeDeckBookmarks
      : bookmarkedQuestions;

  const catCount = activeDeck?.categories.length ?? 0;
  const masteryGridCols =
    catCount <= 2
      ? 'sm:grid-cols-2'
      : catCount === 3
        ? 'sm:grid-cols-3'
        : catCount === 4
          ? 'sm:grid-cols-2 lg:grid-cols-4'
          : 'sm:grid-cols-2 lg:grid-cols-5';

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            {activeDeck
              ? `Rekam Jejak Belajar · Materi Aktif: ${activeDeck.title}`
              : 'Rekam Jejak Belajar · Belum Ada Materi Aktif'}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
            Riwayat Skor &amp; Penguasaan Bab
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Pantau perkembangan nilai akademik, akurasi tiap kategori pada
            materi aktif, serta ulas kembali soal yang ditandai di seluruh
            pustaka.
          </p>
        </div>

        {history.length > 0 && (
          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Riwayat</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 transition-colors whitespace-nowrap"
                >
                  Konfirmasi Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Weakest Topic Recommendation Card */}
      {weakestTopic && activeDeck && (
        <section
          aria-label="Rekomendasi topik terlemah"
          className="mt-7 flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50/70 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white text-amber-700">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-900">
                Rekomendasi Tindak Lanjut Belajar
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                Fokuskan Ulasan pada: {weakestTopic.category.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-700">
                Akurasi terbaik di topik ini baru mencapai{' '}
                <span className="font-mono font-bold text-amber-900">
                  {weakestTopic.stat.overallAccuracy}%
                </span>
                . Pelajari ringkasan konsepnya terlebih dahulu sebelum mengulang
                latihan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenStudyCategory && (
              <button
                type="button"
                onClick={() => onOpenStudyCategory(weakestTopic.category.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Baca Ringkasan Materi</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartQuiz(weakestTopic.category.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <Play className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>Latih Ulang Topik</span>
            </button>
          </div>
        </section>
      )}

      {/* Category Mastery Matrix for Active Deck */}
      <section className="mt-8">
        <h2 className="font-display text-xl font-bold text-slate-900">
          {activeDeck
            ? `Penguasaan Kategori (${activeDeck.title})`
            : 'Penguasaan Kategori'}
        </h2>

        {!activeDeck ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-sm text-slate-600">
              Belum ada materi aktif yang dipilih. Tambahkan materi terlebih
              dahulu untuk memantau penguasaan tiap kategori soal.
            </p>
            <button
              type="button"
              onClick={onOpenCreator}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Materi Baru</span>
            </button>
          </div>
        ) : (
          <div className={`mt-4 grid grid-cols-1 gap-4 ${masteryGridCols}`}>
            {activeDeck.categories.map((cat) => {
              const stat = mastery[cat.id];
              const pct = stat?.bestAccuracy ?? 0;

              return (
                <div
                  key={cat.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <p className="text-xs text-slate-500">{cat.code}</p>
                    <h3 className="mt-1 text-sm font-bold text-slate-900 leading-snug">
                      {cat.title}
                    </h3>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500">Akurasi Terbaik</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-700">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {stat?.attempts ?? 0} sesi
                      </span>
                      <div className="flex items-center gap-2.5">
                        {onOpenStudyCategory && (
                          <button
                            type="button"
                            onClick={() => onOpenStudyCategory(cat.id)}
                            className="font-medium text-slate-600 hover:text-emerald-800 hover:underline"
                          >
                            Materi
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onStartQuiz(cat.id)}
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          Latih
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Attempt History Table / List */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-slate-900">
          Riwayat Sesi Terakhir ({history.length})
        </h2>

        {history.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <Trophy
              className="mx-auto h-8 w-8 text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Belum ada riwayat kuis yang tersimpan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Selesaikan satu sesi kuis atau ujian untuk melihat rincian skor di
              sini.
            </p>
            <button
              type="button"
              onClick={() =>
                activeDeck ? onStartQuiz('full-deck') : onOpenCreator()
              }
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              <span>
                {activeDeck
                  ? 'Mulai Simulasi Paket Ini'
                  : 'Tambah Materi Pertama'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">Materi &amp; Kategori</th>
                  <th className="px-5 py-3.5">Mode</th>
                  <th className="px-5 py-3.5 text-right">Nilai</th>
                  <th className="px-5 py-3.5 text-right">Poin Kombo</th>
                  <th className="px-5 py-3.5 text-right">Benar</th>
                  <th className="px-5 py-3.5">Predikat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">
                        {entry.scopeTitle}
                      </p>
                      <p className="text-xs text-slate-500">
                        {entry.deckTitle ? `${entry.deckTitle} · ` : ''}
                        {formatCompletedAt(entry.completedAt)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {entry.mode === 'exam'
                        ? 'Ujian Tertutup'
                        : entry.mode === 'timed'
                          ? 'Tantangan 30d'
                          : 'Latihan Terbimbing'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold tabular-nums text-emerald-700">
                      {entry.academicScore100}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-800">
                      {entry.totalScore.toLocaleString('id-ID')}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                      {entry.correctCount}/{entry.totalQuestions}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                      {entry.gradeLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bookmarked Questions Across All Decks */}
      <section className="mt-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Soal yang Ditandai ({bookmarkedQuestions.length})
          </h2>

          {bookmarkedQuestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {activeDeck && (
                <div
                  role="group"
                  aria-label="Filter soal ditandai"
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1"
                >
                  <button
                    type="button"
                    onClick={() => setBookmarkScope('all')}
                    aria-pressed={bookmarkScope === 'all'}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      bookmarkScope === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua ({bookmarkedQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookmarkScope('active')}
                    aria-pressed={bookmarkScope === 'active'}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      bookmarkScope === 'active'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Materi Aktif ({activeDeckBookmarks.length})
                  </button>
                </div>
              )}

              {visibleBookmarks.length > 0 && onPracticeBookmarked && (
                <button
                  type="button"
                  onClick={() =>
                    onPracticeBookmarked(
                      visibleBookmarks.map((b) => b.question),
                      bookmarkScope === 'active' && activeDeck
                        ? activeDeck
                        : visibleBookmarks[0]?.deck
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Latih Soal Ditandai ({visibleBookmarks.length})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {visibleBookmarks.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            {bookmarkedQuestions.length === 0
              ? 'Belum ada soal yang ditandai. Klik tombol “Tandai” saat mengerjakan kuis untuk menyimpan referensi atau kasus sulit di sini.'
              : 'Belum ada soal yang ditandai pada materi aktif ini. Pilih tab “Semua” untuk melihat tanda dari materi lain.'}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {visibleBookmarks.map(({ deck, question: q }) => (
              <article
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-500">
                      {deck.title} · {q.cognitiveLabel} · {q.dalilRef}
                    </p>
                    <div className="mt-1.5 text-sm font-semibold text-slate-900">
                      <RichText content={q.prompt} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(q.id)}
                    aria-label={`Hapus tanda soal ${q.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 shrink-0"
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-emerald-950">
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold flex flex-wrap items-baseline gap-1">
                      <span>
                        Jawaban Tepat ({OPTION_LETTERS[q.correctIndex] ?? 'A'}):
                      </span>
                      <RichText
                        content={q.options[q.correctIndex] ?? ''}
                        inline
                      />
                    </div>
                    <div className="mt-1 text-emerald-900 leading-relaxed">
                      <RichText content={q.explanation} />
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
