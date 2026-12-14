'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Home,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '../data/quiz-data';
import type { AnswerRecord, QuizResultSummary } from '../lib/quiz-engine';
import { RichText } from './RichText';

interface ResultsViewProps {
  scopeTitle: string;
  deckTitle?: string;
  referenceLabel?: string;
  summary: QuizResultSummary;
  questions: QuizQuestion[];
  answers: AnswerRecord[];
  bookmarkedIds: string[];
  onRetry: () => void;
  onRetryWrong?: (wrongQuestions: QuizQuestion[]) => void;
  onBackHome: () => void;
  onOpenStudyHub: () => void;
}

type ReviewFilter = 'all' | 'correct' | 'wrong' | 'bookmarked';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function ResultsView({
  scopeTitle,
  deckTitle,
  referenceLabel = 'Referensi & Konsep',
  summary,
  questions,
  answers,
  bookmarkedIds,
  onRetry,
  onRetryWrong,
  onBackHome,
  onOpenStudyHub,
}: ResultsViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    questions[0]?.id ?? null
  );

  const reviewItems = questions.map((question, idx) => ({
    index: idx,
    question,
    answer: answers[idx],
    isBookmarked: bookmarkedIds.includes(question.id),
  }));

  const wrongQuestions = reviewItems
    .filter((item) => !item.answer?.isCorrect)
    .map((item) => item.question);

  const filteredItems = reviewItems.filter((item) => {
    if (filter === 'correct') return item.answer?.isCorrect;
    if (filter === 'wrong') return !item.answer?.isCorrect;
    if (filter === 'bookmarked') return item.isBookmarked;
    return true;
  });

  const scoreTone =
    summary.academicScore100 >= 80
      ? 'text-emerald-700'
      : summary.academicScore100 >= 60
        ? 'text-amber-700'
        : 'text-rose-700';

  const modeLabel =
    summary.mode === 'exam'
      ? 'Mode Ujian Tertutup'
      : summary.mode === 'timed'
        ? 'Mode Tantangan 30d'
        : 'Mode Latihan Terbimbing';

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12 print-only-container">
      {/* Score Summary Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Hasil Evaluasi{deckTitle ? ` · ${deckTitle}` : ''} · {scopeTitle}{' '}
              · {modeLabel}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-slate-900 sm:text-4xl">
              {summary.gradeLabel}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              {summary.gradeSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 shrink-0">
            <Award className={`h-8 w-8 ${scoreTone}`} aria-hidden="true" />
            <div>
              <span className="block text-xs text-slate-500">
                Nilai Akademik
              </span>
              <span
                className={`font-mono text-3xl font-bold tabular-nums ${scoreTone}`}
              >
                {summary.academicScore100}
                <span className="text-base font-normal text-slate-400">
                  /100
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Accuracy Progress Bar */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
            <span>Tingkat Ketepatan Jawaban</span>
            <span className="font-mono font-semibold tabular-nums">
              {summary.correctCount} dari {summary.totalQuestions} benar (
              {summary.accuracyPercent}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${summary.accuracyPercent}%` }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full bg-emerald-600"
            />
          </div>
        </div>

        {/* 4 Tabular Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-100 py-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Total Skor Kombo</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {summary.totalScore.toLocaleString('id-ID')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Jawaban Benar</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700">
              {summary.correctCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Kurang Tepat</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-700">
              {summary.wrongCount + summary.timeoutCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Rekor Beruntun</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700">
              {summary.maxStreak}x
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3 no-print">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ulangi Kuis Ini</span>
          </button>
          {wrongQuestions.length > 0 && onRetryWrong && (
            <button
              type="button"
              onClick={() => onRetryWrong(wrongQuestions)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-900 hover:bg-rose-100 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-rose-700" aria-hidden="true" />
              <span>Ulangi Soal Salah ({wrongQuestions.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Pilih Kategori Lain</span>
          </button>
          <button
            type="button"
            onClick={onOpenStudyHub}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Pelajari Materi</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Hasil</span>
          </button>
        </div>
      </motion.section>

      {/* Review List Section */}
      <section className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Pembahasan Tiap Butir Soal
          </h2>

          {/* Segmented Filter Control */}
          <div
            role="group"
            aria-label="Filter pembahasan soal"
            className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1 no-print"
          >
            {(
              [
                { id: 'all', label: `Semua (${reviewItems.length})` },
                { id: 'correct', label: `Benar (${summary.correctCount})` },
                {
                  id: 'wrong',
                  label: `Salah (${summary.wrongCount + summary.timeoutCount})`,
                },
                {
                  id: 'bookmarked',
                  label: `Ditandai (${reviewItems.filter((i) => i.isBookmarked).length})`,
                },
              ] as { id: ReviewFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Tidak ada soal yang sesuai dengan filter yang dipilih.
            </div>
          ) : (
            filteredItems.map(({ index, question, answer }) => {
              const isExpanded = expandedId === question.id;
              const isCorrect = answer?.isCorrect ?? false;
              const hasAnswer =
                answer?.selectedIndex !== null &&
                answer?.selectedIndex !== undefined;

              return (
                <article
                  key={question.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden print-avoid-break"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedId(isExpanded ? null : question.id)
                    }
                    className="flex w-full items-start justify-between gap-4 p-5 text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {isCorrect ? (
                        <CheckCircle2
                          className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="h-5 w-5 text-rose-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">
                          Soal #{index + 1} · {question.cognitiveLabel} ·{' '}
                          <span
                            className={
                              isCorrect
                                ? 'text-emerald-700 font-semibold'
                                : 'text-rose-700 font-semibold'
                            }
                          >
                            {isCorrect ? 'Benar' : 'Kurang Tepat'}
                          </span>
                        </p>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          <RichText content={question.prompt} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 no-print">
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
                        +{answer?.pointsEarned ?? 0}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4 space-y-3 text-sm">
                      <div>
                        <span className="text-xs font-semibold text-slate-500">
                          Jawaban Anda:
                        </span>
                        <p
                          className={`mt-0.5 font-medium ${
                            isCorrect ? 'text-emerald-800' : 'text-rose-800'
                          }`}
                        >
                          {hasAnswer ? (
                            <>
                              {OPTION_LETTERS[answer!.selectedIndex!]}.{' '}
                              <RichText
                                content={question.options[answer!.selectedIndex!]}
                                inline
                              />
                            </>
                          ) : (
                            'Tidak dijawab'
                          )}
                        </p>
                      </div>

                      {!isCorrect && (
                        <div>
                          <span className="text-xs font-semibold text-slate-500">
                            Jawaban Tepat:
                          </span>
                          <p className="mt-0.5 font-medium text-emerald-800">
                            {OPTION_LETTERS[question.correctIndex]}.{' '}
                            <RichText
                              content={question.options[question.correctIndex]}
                              inline
                            />
                          </p>
                        </div>
                      )}

                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                        <p className="text-xs font-semibold text-emerald-900">
                          {referenceLabel} · {question.dalilRef}
                        </p>
                        <div className="mt-1 text-xs text-emerald-950 leading-relaxed">
                          <RichText content={question.dalilText} />
                        </div>
                      </div>

                      <div className="text-xs sm:text-sm leading-relaxed text-slate-700">
                        <RichText content={question.explanation} />
                      </div>

                      {question.analysisSteps.length > 0 && (
                        <ol className="list-decimal pl-5 space-y-1 text-xs leading-relaxed text-slate-600">
                          {question.analysisSteps.map((step, stepIdx) => (
                            <li key={stepIdx}>
                              <RichText content={step} inline />
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
