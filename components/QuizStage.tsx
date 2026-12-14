'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  Flame,
  ListChecks,
  Pause,
  Play,
  Send,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '../data/quiz-data';
import {
  calculateQuestionPoints,
  getBasePoints,
  getStreakMultiplier,
  saveActiveQuizSession,
  TIMED_MODE_SECONDS,
  type AnswerRecord,
  type QuizMode,
  type SavedQuizSession,
  type SessionScope,
} from '../lib/quiz-engine';
import { RichText } from './RichText';

interface QuizStageProps {
  deckId: string;
  deckTitle: string;
  scope: SessionScope;
  scopeTitle: string;
  referenceLabel?: string;
  mode: QuizMode;
  examDurationMinutes?: number | null;
  questions: QuizQuestion[];
  bookmarkedIds: string[];
  resumedSession?: SavedQuizSession | null;
  onToggleBookmark: (questionId: string) => void;
  onFinish: (answers: AnswerRecord[]) => void;
  onExit: (keepSavedProgress: boolean) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizStage({
  deckId,
  deckTitle,
  scope,
  scopeTitle,
  referenceLabel = 'Referensi & Konsep',
  mode,
  examDurationMinutes = 30,
  questions,
  bookmarkedIds,
  resumedSession = null,
  onToggleBookmark,
  onFinish,
  onExit,
}: QuizStageProps) {
  const isExam = mode === 'exam';

  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    resumedSession
      ? Math.min(resumedSession.currentIndex, Math.max(0, questions.length - 1))
      : 0
  );
  const [answersByIndex, setAnswersByIndex] = useState<(AnswerRecord | null)[]>(
    () => {
      if (
        resumedSession &&
        resumedSession.answersByIndex.length === questions.length
      ) {
        return resumedSession.answersByIndex;
      }
      return Array.from({ length: questions.length }, () => null);
    }
  );
  const [doubtfulIndices, setDoubtfulIndices] = useState<number[]>(() =>
    resumedSession?.doubtfulIndices ? [...resumedSession.doubtfulIndices] : []
  );
  const [streak, setStreak] = useState<number>(
    () => resumedSession?.streak ?? 0
  );
  const [totalScore, setTotalScore] = useState<number>(
    () => resumedSession?.totalScore ?? 0
  );
  const [lastPointsEarned, setLastPointsEarned] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number>(
    () => resumedSession?.timeLeftPerQuestion ?? TIMED_MODE_SECONDS
  );
  const [examRemainingSec, setExamRemainingSec] = useState<number | null>(() => {
    if (!isExam) return null;
    if (resumedSession && typeof resumedSession.examRemainingSec === 'number') {
      return resumedSession.examRemainingSec;
    }
    return examDurationMinutes !== null ? examDurationMinutes * 60 : null;
  });
  const [isPaused, setIsPaused] = useState(false);
  const [showSteps, setShowSteps] = useState(true);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showExamSubmitConfirm, setShowExamSubmitConfirm] = useState(false);

  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const examSubmittedRef = useRef(false);

  const currentQuestion = questions[currentIndex];
  const currentRecord = answersByIndex[currentIndex] ?? null;
  const selectedOption = currentRecord?.selectedIndex ?? null;
  const isRevealed = !isExam && currentRecord !== null;
  const isLastQuestion = currentIndex === questions.length - 1;
  const isDoubtful = doubtfulIndices.includes(currentIndex);
  const isBookmarked = currentQuestion
    ? bookmarkedIds.includes(currentQuestion.id)
    : false;

  const answeredCount = useMemo(
    () => answersByIndex.filter((a) => a !== null && a.selectedIndex !== null).length,
    [answersByIndex]
  );

  // Persist active session automatically so refresh/app-switch never loses progress
  const persistCurrentProgress = useCallback(
    (overrideRemainingSec?: number | null) => {
      if (examSubmittedRef.current || questions.length === 0) return;
      saveActiveQuizSession({
        deckId,
        deckTitle,
        referenceLabel,
        scope,
        scopeTitle,
        mode,
        examDurationMinutes: isExam ? examDurationMinutes : null,
        examRemainingSec: isExam
          ? overrideRemainingSec !== undefined
            ? overrideRemainingSec
            : examRemainingSec
          : null,
        questions,
        answersByIndex,
        doubtfulIndices,
        currentIndex,
        streak,
        totalScore,
        timeLeftPerQuestion: timeLeft,
        savedAt: new Date().toISOString(),
      });
    },
    [
      deckId,
      deckTitle,
      referenceLabel,
      scope,
      scopeTitle,
      mode,
      isExam,
      examDurationMinutes,
      examRemainingSec,
      questions,
      answersByIndex,
      doubtfulIndices,
      currentIndex,
      streak,
      totalScore,
      timeLeft,
    ]
  );

  useEffect(() => {
    persistCurrentProgress();
  }, [
    answersByIndex,
    doubtfulIndices,
    currentIndex,
    streak,
    totalScore,
    persistCurrentProgress,
  ]);

  const finalizeAndSubmitExam = useCallback(
    (latestAnswers?: (AnswerRecord | null)[]) => {
      if (examSubmittedRef.current) return;
      examSubmittedRef.current = true;

      const source = latestAnswers ?? answersByIndex;
      let runningStreak = 0;
      const finalized: AnswerRecord[] = questions.map((q, idx) => {
        const existing = source[idx];
        if (!existing || existing.selectedIndex === null) {
          runningStreak = 0;
          return {
            questionId: q.id,
            selectedIndex: null,
            isCorrect: false,
            timeRemainingSec: 0,
            pointsEarned: 0,
          };
        }
        const isCorrect = existing.selectedIndex === q.correctIndex;
        runningStreak = isCorrect ? runningStreak + 1 : 0;
        const pointsEarned = calculateQuestionPoints({
          isCorrect,
          difficulty: q.difficulty,
          streakAfterAnswer: runningStreak,
          mode: 'practice',
          timeRemainingSec: 0,
        });
        return {
          questionId: q.id,
          selectedIndex: existing.selectedIndex,
          isCorrect,
          timeRemainingSec: 0,
          pointsEarned,
        };
      });

      saveActiveQuizSession(null);
      onFinish(finalized);
    },
    [answersByIndex, questions, onFinish]
  );

  // Per-question countdown timer in Timed Mode (30s)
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
        setAnswersByIndex((prev) => {
          const next = [...prev];
          next[currentIndex] = timeoutRecord;
          return next;
        });
      } else {
        setTimeLeft((t) => t - 1);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [mode, isRevealed, isPaused, timeLeft, currentQuestion, currentIndex]);

  // Session-wide countdown timer in Exam Mode (flexible minutes)
  useEffect(() => {
    if (!isExam || examRemainingSec === null || isPaused) {
      return;
    }

    if (examRemainingSec <= 0) {
      const submitId = window.setTimeout(() => finalizeAndSubmitExam(), 0);
      return () => window.clearTimeout(submitId);
    }

    const timer = window.setTimeout(() => {
      const nextSec = examRemainingSec - 1;
      setExamRemainingSec(nextSec);
      if (nextSec % 5 === 0) {
        persistCurrentProgress(nextSec);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isExam, examRemainingSec, isPaused, finalizeAndSubmitExam, persistCurrentProgress]);

  // Smoothly scroll feedback panel into view on mobile when revealed (practice/timed)
  useEffect(() => {
    if (isRevealed && feedbackRef.current && window.innerWidth < 1024) {
      feedbackRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [isRevealed]);

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      if (!currentQuestion) return;

      if (isExam) {
        // Closed exam mode: editable selection, reveal keys only at submission
        const isCorrect = optionIndex === currentQuestion.correctIndex;
        const record: AnswerRecord = {
          questionId: currentQuestion.id,
          selectedIndex: optionIndex,
          isCorrect,
          timeRemainingSec: 0,
          pointsEarned: 0,
        };
        setAnswersByIndex((prev) => {
          const next = [...prev];
          next[currentIndex] = record;
          return next;
        });
        return;
      }

      if (isRevealed) return;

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

      setStreak(nextStreak);
      setTotalScore((prev) => prev + pointsEarned);
      setLastPointsEarned(pointsEarned);
      setAnswersByIndex((prev) => {
        const next = [...prev];
        next[currentIndex] = record;
        return next;
      });
    },
    [currentQuestion, isExam, isRevealed, currentIndex, streak, mode, timeLeft]
  );

  const handleToggleDoubtful = useCallback(() => {
    setDoubtfulIndices((prev) =>
      prev.includes(currentIndex)
        ? prev.filter((i) => i !== currentIndex)
        : [...prev, currentIndex]
    );
  }, [currentIndex]);

  const handleNavigateQuestion = useCallback(
    (targetIdx: number) => {
      if (targetIdx < 0 || targetIdx >= questions.length) return;
      setCurrentIndex(targetIdx);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [questions.length]
  );

  const handleNext = useCallback(() => {
    if (isExam) {
      if (isLastQuestion) {
        setShowExamSubmitConfirm(true);
        return;
      }
      handleNavigateQuestion(currentIndex + 1);
      return;
    }

    if (!isRevealed) return;

    if (isLastQuestion) {
      const completed = answersByIndex.map(
        (a, idx): AnswerRecord =>
          a ?? {
            questionId: questions[idx].id,
            selectedIndex: null,
            isCorrect: false,
            timeRemainingSec: 0,
            pointsEarned: 0,
          }
      );
      saveActiveQuizSession(null);
      onFinish(completed);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setIsPaused(false);
    setLastPointsEarned(0);
    setTimeLeft(TIMED_MODE_SECONDS);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [
    isExam,
    isLastQuestion,
    isRevealed,
    currentIndex,
    answersByIndex,
    questions,
    onFinish,
    handleNavigateQuestion,
  ]);

  // Keyboard shortcuts: A-E / 1-5 to choose, Enter/Arrows to move, R for doubtful, B for bookmark
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        isPaused ||
        showExitConfirm ||
        showExamSubmitConfirm ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (!currentQuestion) return;

      const upper = e.key.toUpperCase();
      if (upper === 'B') {
        e.preventDefault();
        onToggleBookmark(currentQuestion.id);
        return;
      }
      if (isExam && upper === 'R') {
        e.preventDefault();
        handleToggleDoubtful();
        return;
      }

      if (isExam || !isRevealed) {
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
      }

      if (isExam) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNavigateQuestion(currentIndex + 1);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleNavigateQuestion(currentIndex - 1);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          handleNext();
        }
      } else if (isRevealed && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPaused,
    showExitConfirm,
    showExamSubmitConfirm,
    currentQuestion,
    isExam,
    isRevealed,
    currentIndex,
    onToggleBookmark,
    handleToggleDoubtful,
    handleSelectOption,
    handleNavigateQuestion,
    handleNext,
  ]);

  if (!currentQuestion) {
    return null;
  }

  const completedCountForProgress = isExam
    ? answeredCount
    : answersByIndex.filter((a) => a !== null).length;
  const progressPercent = Math.round(
    (completedCountForProgress / questions.length) * 100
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

  const unansweredCount = questions.length - answeredCount;
  const doubtfulCount = doubtfulIndices.length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      {/* Compact Quiz / Exam HUD Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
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
                {isExam ? ` · Dijawab ${answeredCount}/${questions.length}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            {!isExam && (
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
            )}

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

            {isExam && (
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold tabular-nums ${
                    examRemainingSec !== null && examRemainingSec <= 120
                      ? 'text-rose-700'
                      : 'text-slate-900'
                  }`}
                >
                  <Clock className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>
                    {examRemainingSec !== null
                      ? formatCountdown(examRemainingSec)
                      : 'Tanpa Batas Waktu'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowExamSubmitConfirm(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kumpulkan Ujian</span>
                </button>
              </div>
            )}

            {!isExam && (
              <div className="text-right">
                <span className="block text-[11px] text-slate-500 leading-none">
                  Skor
                </span>
                <span className="font-mono text-base font-bold tabular-nums text-emerald-700">
                  {totalScore.toLocaleString('id-ID')}
                </span>
              </div>
            )}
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

      {/* Two-Zone Educational / Exam Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          {/* Left Zone: Question & Options */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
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

              <div className="flex items-center gap-2">
                {isExam && (
                  <button
                    type="button"
                    onClick={handleToggleDoubtful}
                    aria-pressed={isDoubtful}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isDoubtful
                        ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isDoubtful ? 'Ragu-ragu' : 'Tandai Ragu'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleBookmark(currentQuestion.id)}
                  aria-pressed={isBookmarked}
                  aria-label={
                    isBookmarked
                      ? 'Hapus tanda soal'
                      : 'Tandai soal untuk diulas'
                  }
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isBookmarked
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isBookmarked ? 'Ditandai' : 'Tandai'}</span>
                </button>
              </div>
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
                <div className="mt-4 font-sans text-base sm:text-[17px] font-semibold leading-relaxed text-slate-900">
                  <RichText content={currentQuestion.prompt} />
                </div>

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

                    if (isExam) {
                      if (isSelected) {
                        buttonStyle =
                          'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-1 ring-emerald-500/30';
                        badgeStyle =
                          'border-emerald-700 bg-emerald-700 text-white';
                      }
                    } else if (isRevealed) {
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
                        disabled={!isExam && isRevealed}
                        onClick={() => handleSelectOption(idx)}
                        className={`group flex w-full min-h-[48px] items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${buttonStyle} ${
                          isExam || !isRevealed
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
                          <RichText content={optionText} inline />
                        </span>
                        {!isExam && isRevealed && isCorrectOption && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 shrink-0 mt-0.5">
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">Benar</span>
                          </span>
                        )}
                        {!isExam && isRevealed && isSelected && !isCorrectOption && (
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

                {/* Desktop Exam Navigation Row */}
                {isExam && (
                  <div className="mt-6 hidden sm:flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                    <button
                      type="button"
                      disabled={currentIndex === 0}
                      onClick={() => handleNavigateQuestion(currentIndex - 1)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Sebelumnya</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                    >
                      <span>
                        {isLastQuestion ? 'Kumpulkan Ujian' : 'Soal Berikutnya'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {(!isRevealed || isExam) && (
                  <p className="mt-4 hidden sm:block text-xs text-slate-400">
                    {isExam
                      ? 'Pintasan: A–E / 1–5 pilih opsi · R tandai ragu-ragu · Panah kiri/kanan pindah nomor · B tandai soal.'
                      : 'Pintasan: Tekan A–E atau 1–5 untuk memilih cepat · B untuk menandai soal.'}
                  </p>
                )}
              </>
            )}
          </section>

          {/* Right Zone: Exam Question Navigator OR Concept Feedback Panel */}
          <aside
            ref={feedbackRef}
            className="lg:col-span-5 lg:sticky lg:top-24"
          >
            {isExam ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Navigasi Nomor Soal
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Kunci jawaban dan pembahasan dibuka serentak setelah ujian dikumpulkan.
                    </p>
                  </div>
                </div>

                {/* Number Grid */}
                <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2">
                  {questions.map((q, idx) => {
                    const rec = answersByIndex[idx];
                    const isAnswered = rec !== null && rec.selectedIndex !== null;
                    const isItemDoubtful = doubtfulIndices.includes(idx);
                    const isCurrent = idx === currentIndex;

                    let cellClass =
                      'border-slate-200 bg-white text-slate-700 hover:border-slate-400';
                    if (isItemDoubtful) {
                      cellClass =
                        'border-amber-400 bg-amber-50 text-amber-900 font-bold';
                    } else if (isAnswered) {
                      cellClass =
                        'border-emerald-600 bg-emerald-700 text-white font-bold';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleNavigateQuestion(idx)}
                        aria-label={`Buka soal nomor ${idx + 1}`}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`relative flex h-11 items-center justify-center rounded-xl border font-mono text-xs transition-all ${cellClass} ${
                          isCurrent
                            ? 'ring-2 ring-slate-900 ring-offset-2'
                            : ''
                        }`}
                      >
                        <span>{idx + 1}</span>
                        {isItemDoubtful && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 border border-white"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded bg-emerald-700" />
                    <span>Dijawab ({answeredCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded border border-amber-400 bg-amber-100" />
                    <span>Ragu ({doubtfulCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded border border-slate-300 bg-white" />
                    <span>Kosong ({unansweredCount})</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowExamSubmitConfirm(true)}
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Selesaikan &amp; Kumpulkan Ujian</span>
                </button>
              </div>
            ) : (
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
                      <div className="mt-1.5 text-xs sm:text-sm leading-relaxed text-emerald-950">
                        <RichText content={currentQuestion.dalilText} />
                      </div>
                    </div>

                    <div className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-700">
                      <RichText content={currentQuestion.explanation} />
                    </div>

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
                            <li key={i}>
                              <RichText content={step} inline />
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div className="mt-5 hidden sm:block">
                      <button
                        type="button"
                        onClick={handleNext}
                        className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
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
            )}
          </aside>
        </motion.div>
      </AnimatePresence>

      {/* Mobile Sticky Bottom Thumb Bar (compact <= 15% viewport height) */}
      {(isExam || isRevealed) && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-2.5 sm:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-2">
            {isExam && (
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => handleNavigateQuestion(currentIndex - 1)}
                aria-label="Soal sebelumnya"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {isExam && (
              <button
                type="button"
                onClick={handleToggleDoubtful}
                className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
                  isDoubtful
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ragu</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 active:scale-[0.99]"
            >
              <span>
                {isExam
                  ? isLastQuestion
                    ? 'Kumpulkan Ujian'
                    : 'Berikutnya'
                  : isLastQuestion
                    ? 'Lihat Hasil Akhir'
                    : 'Soal Berikutnya'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Exit Confirmation Dialog */}
      {showExitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="exit-dialog-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Keluar dari Sesi {isExam ? 'Ujian' : 'Kuis'}?
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Anda sudah menjawab {answeredCount} dari {questions.length}{' '}
                  soal. Simpan progres untuk dilanjutkan nanti atau akhiri sesi
                  ini.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full min-h-[42px] rounded-xl bg-emerald-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Lanjutkan Mengerjakan
              </button>
              <button
                type="button"
                onClick={() => {
                  persistCurrentProgress();
                  setShowExitConfirm(false);
                  onExit(true);
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Simpan Progres &amp; Keluar ke Beranda
              </button>
              <button
                type="button"
                onClick={() => {
                  examSubmittedRef.current = true;
                  saveActiveQuizSession(null);
                  setShowExitConfirm(false);
                  onExit(false);
                }}
                className="w-full min-h-[42px] rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-rose-800 hover:bg-rose-100 transition-colors"
              >
                Akhiri &amp; Buang Sesi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exam Submit Confirmation Dialog */}
      {showExamSubmitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-exam-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div>
              <h2
                id="submit-exam-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Kumpulkan Jawaban Ujian?
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Status saat ini: <strong className="text-slate-900">{answeredCount}</strong> dijawab,{' '}
                <strong className="text-amber-800">{doubtfulCount}</strong> ditandai ragu-ragu, dan{' '}
                <strong className="text-slate-900">{unansweredCount}</strong> belum dijawab.
                Setelah dikumpulkan, nilai dan pembahasan lengkap akan langsung tampil.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowExamSubmitConfirm(false)}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExamSubmitConfirm(false);
                  finalizeAndSubmitExam();
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Ya, Kumpulkan Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
