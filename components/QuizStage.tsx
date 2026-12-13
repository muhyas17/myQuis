'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  ListChecks,
  Pause,
  Play,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '../data/quiz-data';
import {
  calculateQuestionPoints,
  getBasePoints,
  getStreakMultiplier,
  TIMED_MODE_SECONDS,
  type AnswerRecord,
  type QuizMode,
} from '../lib/quiz-engine';

interface QuizStageProps {
  scopeTitle: string;
  referenceLabel?: string;
  mode: QuizMode;
  questions: QuizQuestion[];
  bookmarkedIds: string[];
  onToggleBookmark: (questionId: string) => void;
  onFinish: (answers: AnswerRecord[]) => void;
  onExit: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function QuizStage({
  scopeTitle,
  referenceLabel = 'Referensi & Konsep',
  mode,
  questions,
  bookmarkedIds,
  onToggleBookmark,
  onFinish,
  onExit,
}: QuizStageProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [streak, setStreak] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMED_MODE_SECONDS);
  const [isPaused, setIsPaused] = useState(false);
  const [showSteps, setShowSteps] = useState(true);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;
  const isBookmarked = currentQuestion
    ? bookmarkedIds.includes(currentQuestion.id)
    : false;

  // Countdown timer in Timed Mode
  useEffect(() => {
    if (mode !== 'timed' || isRevealed || isPaused || !currentQuestion) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (timeLeft <= 1) {
        const timeoutRecord: AnswerRecord = {
          questionId: currentQuestion.id,
          selectedIndex: null,
          isCorrect: false,
          timeRemainingSec: 0,
          pointsEarned: 0,
        };
        setTimeLeft(0);
        setStreak(0);
        setLastPointsEarned(0);
        setSelectedOption(null);
        setIsRevealed(true);
        setAnswers((prev) => [...prev, timeoutRecord]);
      } else {
        setTimeLeft((t) => t - 1);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [mode, isRevealed, isPaused, timeLeft, currentQuestion]);

  // Smoothly scroll feedback panel into view on mobile viewports when revealed
  useEffect(() => {
    if (isRevealed && feedbackRef.current && window.innerWidth < 1024) {
      feedbackRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [isRevealed]);

  const handleSelectOption = (optionIndex: number) => {
    if (isRevealed || !currentQuestion) return;

    const isCorrect = optionIndex === currentQuestion.correctIndex;
    const nextStreak = isCorrect ? streak + 1 : 0;
    const pointsEarned = calculateQuestionPoints({
      isCorrect,
      difficulty: currentQuestion.difficulty,
      streakAfterAnswer: nextStreak,
      mode,
      timeRemainingSec: timeLeft,
      maxTimeSec: TIMED_MODE_SECONDS,
    });

    const record: AnswerRecord = {
      questionId: currentQuestion.id,
      selectedIndex: optionIndex,
      isCorrect,
      timeRemainingSec: timeLeft,
      pointsEarned,
    };

    setSelectedOption(optionIndex);
    setStreak(nextStreak);
    setTotalScore((prev) => prev + pointsEarned);
    setLastPointsEarned(pointsEarned);
    setIsRevealed(true);
    setAnswers((prev) => [...prev, record]);
  };

  const handleNext = () => {
    if (!isRevealed) return;

    if (isLastQuestion) {
      onFinish(answers);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setSelectedOption(null);
    setIsRevealed(false);
    setIsPaused(false);
    setLastPointsEarned(0);
    setTimeLeft(TIMED_MODE_SECONDS);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Keyboard shortcuts: A-E / 1-5 to select, Enter to continue
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        isPaused ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (!isRevealed && currentQuestion) {
        const upper = e.key.toUpperCase();
        const letterIdx = OPTION_LETTERS.indexOf(upper);
        if (letterIdx >= 0 && letterIdx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(letterIdx);
          return;
        }
        const num = Number(e.key);
        if (num >= 1 && num <= currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(num - 1);
          return;
        }
      } else if (isRevealed && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentQuestion) {
    return null;
  }

  const progressPercent = Math.round(
    ((currentIndex + (isRevealed ? 1 : 0)) / questions.length) * 100
  );
  const multiplier = getStreakMultiplier(streak);
  const nextPotentialMultiplier = getStreakMultiplier(streak + 1);
  const basePts = getBasePoints(currentQuestion.difficulty);
  const timerPercent = Math.round((timeLeft / TIMED_MODE_SECONDS) * 100);
  const timerColor =
    timeLeft <= 5
      ? 'bg-rose-600'
      : timeLeft <= 12
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Compact Quiz HUD Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {scopeTitle}
              </p>
              <p className="font-mono text-xs tabular-nums text-slate-500">
                Soal {currentIndex + 1} / {questions.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Flame
                className={`h-4 w-4 ${
                  streak >= 2 ? 'text-amber-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums">
                {streak} Beruntun · {multiplier.toFixed(2).replace(/\.00$/, '.0')}x
              </span>
            </div>

            {mode === 'timed' && (
              <div className="flex items-center gap-2">
                <div
                  aria-label={`Sisa waktu ${timeLeft} detik`}
                  className={`flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums ${
                    timeLeft <= 5
                      ? 'text-rose-700'
                      : timeLeft <= 12
                        ? 'text-amber-700'
                        : 'text-slate-800'
                  }`}
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>{timeLeft}d</span>
                </div>
                {!isRevealed && (
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={isPaused ? 'Lanjutkan waktu kuis' : 'Jeda waktu kuis'}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    {isPaused ? (
                      <>
                        <Play className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                        <span className="hidden sm:inline">Lanjut</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3 text-slate-600" aria-hidden="true" />
                        <span className="hidden sm:inline">Jeda</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="text-right">
              <span className="block text-[11px] text-slate-500 leading-none">
                Skor
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-emerald-700">
                {totalScore.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        {/* Question Progress Track */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <motion.div
            className="h-full bg-emerald-600 rounded-full"
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        {/* Timer Track when Timed Mode */}
        {mode === 'timed' && (
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-700 ease-linear ${timerColor}`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        )}
      </div>

      {/* Two-Zone Educational Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          {/* Left Zone: Question & Options */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium text-slate-500">
                <span>{currentQuestion.cognitiveLabel}</span>
                <span aria-hidden="true"> · </span>
                <span className="text-slate-700">
                  {currentQuestion.difficulty}
                </span>
                {currentQuestion.officialNumber && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-emerald-700">
                      Soal Unggulan #{currentQuestion.officialNumber}
                    </span>
                  </>
                )}
              </p>

              <button
                type="button"
                onClick={() => onToggleBookmark(currentQuestion.id)}
                aria-pressed={isBookmarked}
                aria-label={
                  isBookmarked
                    ? 'Hapus tanda soal'
                    : 'Tandai soal untuk diulas'
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isBookmarked ? 'Ditandai' : 'Tandai'}</span>
              </button>
            </div>

            {isPaused && mode === 'timed' && !isRevealed ? (
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3">
                <p className="font-display text-xl font-bold text-slate-900">
                  Kuis Sedang Dijeda
                </p>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                  Pertanyaan dan pilihan jawaban disembunyikan sementara untuk menjaga keadilan waktu pengerjaan.
                </p>
                <button
                  type="button"
                  onClick={() => setIsPaused(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Lanjutkan Kuis ({timeLeft}d tersisa)</span>
                </button>
              </div>
            ) : (
              <>
                <h2 className="mt-3.5 font-sans text-base sm:text-[17px] font-semibold leading-relaxed text-slate-900 whitespace-pre-line">
                  {currentQuestion.prompt}
                </h2>

                <div
                  className="mt-5 space-y-2.5"
                  role="group"
                  aria-label="Pilihan jawaban"
                >
                  {currentQuestion.options.map((optionText, idx) => {
                    const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
                    const isSelected = selectedOption === idx;
                    const isCorrectOption = idx === currentQuestion.correctIndex;

                    let buttonStyle =
                      'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/30';
                    let badgeStyle =
                      'border-slate-300 bg-slate-50 text-slate-700';

                    if (isRevealed) {
                      if (isCorrectOption) {
                        buttonStyle =
                          'border-emerald-500 bg-emerald-50/70 text-emerald-950';
                        badgeStyle =
                          'border-emerald-600 bg-emerald-700 text-white';
                      } else if (isSelected && !isCorrectOption) {
                        buttonStyle =
                          'border-rose-400 bg-rose-50/70 text-rose-950';
                        badgeStyle = 'border-rose-600 bg-rose-600 text-white';
                      } else {
                        buttonStyle =
                          'border-slate-200 bg-slate-50/50 text-slate-500 opacity-80';
                        badgeStyle = 'border-slate-200 bg-slate-100 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={`${currentQuestion.id}-opt-${idx}`}
                        type="button"
                        disabled={isRevealed}
                        onClick={() => handleSelectOption(idx)}
                        className={`group flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${buttonStyle} ${
                          !isRevealed
                            ? 'cursor-pointer active:scale-[0.995]'
                            : 'cursor-default'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors ${badgeStyle}`}
                        >
                          {letter}
                        </span>
                        <span className="flex-1 text-sm leading-relaxed">
                          {optionText}
                        </span>
                        {isRevealed && isCorrectOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 shrink-0 mt-0.5">
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">Benar</span>
                          </span>
                        )}
                        {isRevealed && isSelected && !isCorrectOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-800 shrink-0 mt-0.5">
                            <XCircle
                              className="h-4 w-4 text-rose-600"
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">Kurang Tepat</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {!isRevealed && (
                  <p className="mt-4 text-xs text-slate-400">
                    Tip: Tekan tombol huruf A–E atau angka 1–5 di papan ketik untuk
                    memilih cepat.
                  </p>
                )}
              </>
            )}
          </section>

          {/* Right Zone: Concept Deck & Instant Dalil Feedback */}
          <aside
            ref={feedbackRef}
            className="lg:col-span-5 lg:sticky lg:top-24"
          >
            <AnimatePresence mode="wait">
              {!isRevealed ? (
                <motion.div
                  key="pre-answer"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-center gap-2.5">
                    <Compass
                      className="h-5 w-5 text-emerald-700"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Panel Analisis &amp; Poin
                    </h3>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">
                    Pilih salah satu jawaban di sebelah kiri untuk membuka{' '}
                    <span className="font-medium text-slate-800">
                      {referenceLabel}
                    </span>{' '}
                    dan pembahasan 3 langkah secara instan.
                  </p>

                  <div className="grid grid-cols-2 gap-3 border-y border-slate-100 py-4 text-xs">
                    <div>
                      <span className="text-slate-500">Poin Dasar Soal</span>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                        +{basePts}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">
                        Pengali Jika Benar
                      </span>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-amber-700">
                        {nextPotentialMultiplier
                          .toFixed(2)
                          .replace(/\.00$/, '.0')}
                        x
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    <p className="font-semibold text-slate-800">
                      Pola Pikir 3 Langkah:
                    </p>
                    <ol className="list-decimal pl-4 space-y-1">
                      <li>Identifikasi fakta kunci pada ilustrasi soal.</li>
                      <li>Cocokkan dengan {referenceLabel.toLowerCase()}.</li>
                      <li>Eliminasi opsi pengecoh secara teliti.</li>
                    </ol>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="post-answer"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                    <div className="flex items-center gap-2">
                      {selectedOption === currentQuestion.correctIndex ? (
                        <>
                          <CheckCircle2
                            className="h-5 w-5 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-emerald-900">
                            Jawaban Tepat!
                          </span>
                        </>
                      ) : selectedOption === null ? (
                        <>
                          <Clock
                            className="h-5 w-5 text-rose-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-rose-900">
                            Waktu Habis · Kunci:{' '}
                            {OPTION_LETTERS[currentQuestion.correctIndex]}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle
                            className="h-5 w-5 text-rose-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-rose-900">
                            Kurang Tepat · Kunci:{' '}
                            {OPTION_LETTERS[currentQuestion.correctIndex]}
                          </span>
                        </>
                      )}
                    </div>

                    {lastPointsEarned > 0 && (
                      <span className="font-mono text-sm font-bold tabular-nums text-emerald-700">
                        +{lastPointsEarned} poin
                      </span>
                    )}
                  </div>

                  {/* Kotak Referensi / Dalil */}
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                      <BookOpenCheck
                        className="h-4 w-4 text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {referenceLabel} · {currentQuestion.dalilRef}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm italic leading-relaxed text-emerald-950">
                      {currentQuestion.dalilText}
                    </p>
                  </div>

                  <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-700">
                    {currentQuestion.explanation}
                  </p>

                  {/* 3-Step Analysis Toggle */}
                  <div className="mt-4 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => setShowSteps((s) => !s)}
                      aria-expanded={showSteps}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-800"
                    >
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {showSteps
                          ? 'Sembunyikan Langkah Analisis'
                          : 'Tampilkan Langkah Analisis 3 Tahap'}
                      </span>
                    </button>

                    {showSteps && (
                      <ol className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 list-decimal">
                        {currentQuestion.analysisSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      <span>
                        {isLastQuestion
                          ? 'Lihat Hasil Akhir'
                          : 'Soal Berikutnya'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </motion.div>
      </AnimatePresence>
    </main>
  );
}
