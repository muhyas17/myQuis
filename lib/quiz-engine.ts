import type {
  CategoryId,
  DifficultyLevel,
  QuizCategory,
  QuizQuestion,
} from '../data/quiz-data';

export type QuizMode = 'practice' | 'timed' | 'exam';
export type DifficultyFilter = 'all' | DifficultyLevel;
export type SessionScope =
  | CategoryId
  | 'official-asas'
  | 'hots-only'
  | 'full-deck'
  | 'mixed-all'
  | 'retry-wrong'
  | 'bookmarked-only';

export const TIMED_MODE_SECONDS = 30;
export const ACTIVE_SESSION_STORAGE_KEY = 'myquis_active_session_v1';

export interface AnswerRecord {
  questionId: string;
  selectedIndex: number | null;
  isCorrect: boolean;
  timeRemainingSec: number;
  pointsEarned: number;
}

export interface CategoryBreakdownStat {
  correct: number;
  total: number;
}

export interface QuizResultSummary {
  deckId?: string;
  scope: SessionScope;
  mode: QuizMode;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  timeoutCount: number;
  totalScore: number;
  maxStreak: number;
  accuracyPercent: number;
  academicScore100: number;
  gradeLabel: string;
  gradeSubtitle: string;
  completedAt: string;
  categoryBreakdown?: Record<CategoryId, CategoryBreakdownStat>;
}

export interface QuizHistoryEntry extends QuizResultSummary {
  id: string;
  scopeTitle: string;
  deckTitle?: string;
}

export interface CategoryMasteryStat {
  categoryId: CategoryId;
  attempts: number;
  bestScore: number;
  bestAccuracy: number;
  totalCorrect: number;
  totalAnswered: number;
  overallAccuracy: number;
}

export interface SavedQuizSession {
  deckId: string;
  deckTitle: string;
  referenceLabel: string;
  scope: SessionScope;
  scopeTitle: string;
  mode: QuizMode;
  examDurationMinutes: number | null;
  examRemainingSec: number | null;
  questions: QuizQuestion[];
  answersByIndex: (AnswerRecord | null)[];
  doubtfulIndices: number[];
  currentIndex: number;
  streak: number;
  totalScore: number;
  timeLeftPerQuestion: number;
  savedAt: string;
}

export function getBasePoints(difficulty: DifficultyLevel): number {
  switch (difficulty) {
    case 'Dasar':
      return 100;
    case 'Menengah':
      return 120;
    case 'HOTS C4-C6':
      return 150;
  }
}

export function getStreakMultiplier(streak: number): number {
  if (streak <= 1) return 1.0;
  if (streak === 2) return 1.25;
  if (streak === 3) return 1.5;
  if (streak === 4) return 1.75;
  return 2.0;
}

export function calculateQuestionPoints(params: {
  isCorrect: boolean;
  difficulty: DifficultyLevel;
  streakAfterAnswer: number;
  mode: QuizMode;
  timeRemainingSec: number;
  maxTimeSec?: number;
}): number {
  if (!params.isCorrect) {
    return 0;
  }

  const base = getBasePoints(params.difficulty);
  const multiplier = getStreakMultiplier(params.streakAfterAnswer);
  const maxTime = params.maxTimeSec ?? TIMED_MODE_SECONDS;

  let timeBonus = 0;
  if (params.mode === 'timed' && maxTime > 0 && params.timeRemainingSec > 0) {
    const clampedTime = Math.min(params.timeRemainingSec, maxTime);
    timeBonus = Math.round((clampedTime / maxTime) * 50);
  }

  return Math.round(base * multiplier) + timeBonus;
}

export function getGradeEvaluation(academicScore100: number): {
  label: string;
  subtitle: string;
} {
  if (academicScore100 >= 90) {
    return {
      label: 'Istimewa',
      subtitle:
        'Penguasaan konsep inti dan penalaran tingkat lanjut sangat tajam.',
    };
  }
  if (academicScore100 >= 80) {
    return {
      label: 'Sangat Baik',
      subtitle:
        'Pemahaman materi sudah kuat dan konsisten di atas standar evaluasi.',
    };
  }
  if (academicScore100 >= 70) {
    return {
      label: 'Baik',
      subtitle:
        'Modal bagus menghadapi ujian; tingkatkan ketelitian terhadap pengecoh.',
    };
  }
  if (academicScore100 >= 60) {
    return {
      label: 'Cukup',
      subtitle:
        'Konsep dasar sudah terbentuk, namun perlu pendalaman ringkasan materi.',
    };
  }
  return {
    label: 'Perlu Pendalaman',
    subtitle:
      'Pelajari kembali ringkasan materi dan pembahasan sebelum mengulang kuis.',
  };
}

export function shuffleArray<T>(
  items: readonly T[],
  randomFn: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

export function shuffleQuestionOptions(
  question: QuizQuestion,
  randomFn: () => number = Math.random
): QuizQuestion {
  const optionCount = question.options.length;
  if (optionCount <= 1) {
    return {
      ...question,
      options: [...question.options],
      analysisSteps: [...question.analysisSteps],
    };
  }

  const indices = Array.from({ length: optionCount }, (_, i) => i);
  const permuted = shuffleArray(indices, randomFn);
  const nextOptions = permuted.map((origIdx) => question.options[origIdx]);
  const nextCorrectIndex = Math.max(
    0,
    permuted.indexOf(question.correctIndex)
  );

  return {
    ...question,
    options: nextOptions,
    correctIndex: nextCorrectIndex,
    analysisSteps: [...question.analysisSteps],
  };
}

export function randomizeSessionQuestions(
  questions: readonly QuizQuestion[],
  options?: {
    shuffleQuestionOrder?: boolean;
    shuffleOptions?: boolean;
    randomFn?: () => number;
  }
): QuizQuestion[] {
  const randomFn = options?.randomFn ?? Math.random;
  const base = options?.shuffleQuestionOrder
    ? shuffleArray(questions, randomFn)
    : [...questions];

  if (options?.shuffleOptions === false) {
    return base.map((q) => ({
      ...q,
      options: [...q.options],
      analysisSteps: [...q.analysisSteps],
    }));
  }

  return base.map((q) => shuffleQuestionOptions(q, randomFn));
}

export function selectQuestionsForSession(
  allQuestions: readonly QuizQuestion[],
  scope: SessionScope,
  options?: {
    shuffle?: boolean;
    shuffleOptions?: boolean;
    difficultyFilter?: DifficultyFilter;
    limit?: number;
    randomFn?: () => number;
  }
): QuizQuestion[] {
  const shouldShuffle = options?.shuffle ?? false;
  const shouldShuffleOptions = options?.shuffleOptions ?? true;
  const difficultyFilter = options?.difficultyFilter ?? 'all';
  const randomFn = options?.randomFn ?? Math.random;

  let filtered: QuizQuestion[];

  if (scope === 'official-asas' || scope === 'hots-only') {
    const hotsQuestions = allQuestions
      .filter((q) => q.difficulty === 'HOTS C4-C6' || q.isOfficialHots)
      .sort((a, b) => (a.officialNumber ?? 999) - (b.officialNumber ?? 999));
    filtered = hotsQuestions.length > 0 ? hotsQuestions : [...allQuestions];
  } else if (scope === 'full-deck' || scope === 'mixed-all') {
    filtered = [...allQuestions];
  } else {
    filtered = allQuestions.filter((q) => q.categoryId === scope);
  }

  if (difficultyFilter !== 'all' && scope !== 'hots-only' && scope !== 'official-asas') {
    const byDifficulty = filtered.filter((q) => q.difficulty === difficultyFilter);
    filtered = byDifficulty;
  }

  const ordered = shouldShuffle ? shuffleArray(filtered, randomFn) : filtered;
  const defaultLimit =
    scope === 'mixed-all' ? Math.min(12, ordered.length) : ordered.length;
  const limit = options?.limit ?? defaultLimit;
  const sliced = ordered.slice(0, Math.max(0, limit));

  return randomizeSessionQuestions(sliced, {
    shuffleQuestionOrder: false,
    shuffleOptions: shouldShuffleOptions,
    randomFn,
  });
}

export function summarizeQuizSession(params: {
  deckId?: string;
  scope: SessionScope;
  mode: QuizMode;
  questions: readonly QuizQuestion[];
  answers: readonly AnswerRecord[];
  completedAt?: string;
}): QuizResultSummary {
  const totalQuestions = params.questions.length;
  let correctCount = 0;
  let wrongCount = 0;
  let timeoutCount = 0;
  let totalScore = 0;
  let currentStreak = 0;
  let maxStreak = 0;
  const categoryBreakdown: Record<CategoryId, CategoryBreakdownStat> = {};

  for (let i = 0; i < params.questions.length; i++) {
    const q = params.questions[i];
    const ans = params.answers[i];

    if (!categoryBreakdown[q.categoryId]) {
      categoryBreakdown[q.categoryId] = { correct: 0, total: 0 };
    }
    categoryBreakdown[q.categoryId].total += 1;

    if (!ans) {
      currentStreak = 0;
      timeoutCount += 1;
      continue;
    }

    totalScore += ans.pointsEarned;
    if (ans.isCorrect) {
      correctCount += 1;
      categoryBreakdown[q.categoryId].correct += 1;
      currentStreak += 1;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
      if (ans.selectedIndex === null) {
        timeoutCount += 1;
      } else {
        wrongCount += 1;
      }
    }
  }

  const accuracyPercent =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const academicScore100 = accuracyPercent;
  const grade = getGradeEvaluation(academicScore100);

  return {
    deckId: params.deckId,
    scope: params.scope,
    mode: params.mode,
    totalQuestions,
    correctCount,
    wrongCount,
    timeoutCount,
    totalScore,
    maxStreak,
    accuracyPercent,
    academicScore100,
    gradeLabel: grade.label,
    gradeSubtitle: grade.subtitle,
    completedAt: params.completedAt ?? new Date().toISOString(),
    categoryBreakdown,
  };
}

export function computeCategoryMastery(
  history: readonly QuizHistoryEntry[],
  categories: readonly QuizCategory[],
  deckId?: string
): Record<CategoryId, CategoryMasteryStat> {
  const map: Record<CategoryId, CategoryMasteryStat> = {};

  for (const cat of categories) {
    map[cat.id] = {
      categoryId: cat.id,
      attempts: 0,
      bestScore: 0,
      bestAccuracy: 0,
      totalCorrect: 0,
      totalAnswered: 0,
      overallAccuracy: 0,
    };
  }

  for (const entry of history) {
    if (deckId && entry.deckId && entry.deckId !== deckId) {
      continue;
    }
    if (entry.scope in map) {
      const stat = map[entry.scope];
      stat.attempts += 1;
      if (entry.totalScore > stat.bestScore) {
        stat.bestScore = entry.totalScore;
      }
      if (entry.accuracyPercent > stat.bestAccuracy) {
        stat.bestAccuracy = entry.accuracyPercent;
      }
    }

    if (entry.categoryBreakdown) {
      for (const [catId, slice] of Object.entries(entry.categoryBreakdown)) {
        if (catId in map && slice.total > 0) {
          const stat = map[catId];
          stat.totalCorrect += slice.correct;
          stat.totalAnswered += slice.total;
          const sessionAcc = Math.round((slice.correct / slice.total) * 100);
          if (sessionAcc > stat.bestAccuracy) {
            stat.bestAccuracy = sessionAcc;
          }
          if (!(entry.scope in map)) {
            stat.attempts += 1;
          }
        }
      }
    }
  }

  for (const stat of Object.values(map)) {
    stat.overallAccuracy =
      stat.totalAnswered > 0
        ? Math.round((stat.totalCorrect / stat.totalAnswered) * 100)
        : stat.bestAccuracy;
  }

  return map;
}

export function findWeakestCategory(
  categories: readonly QuizCategory[],
  mastery: Record<CategoryId, CategoryMasteryStat>
): { category: QuizCategory; stat: CategoryMasteryStat } | null {
  const attempted = categories
    .map((category) => ({ category, stat: mastery[category.id] }))
    .filter((item) => item.stat && (item.stat.attempts > 0 || item.stat.totalAnswered > 0));

  if (attempted.length === 0) return null;

  attempted.sort((a, b) => {
    const accA = a.stat.totalAnswered > 0 ? a.stat.overallAccuracy : a.stat.bestAccuracy;
    const accB = b.stat.totalAnswered > 0 ? b.stat.overallAccuracy : b.stat.bestAccuracy;
    if (accA !== accB) return accA - accB;
    return a.stat.attempts - b.stat.attempts;
  });

  const weakest = attempted[0];
  const weakestAcc =
    weakest.stat.totalAnswered > 0
      ? weakest.stat.overallAccuracy
      : weakest.stat.bestAccuracy;
  if (weakestAcc >= 95) return null;

  return weakest;
}

export function getScopeTitle(
  scope: SessionScope,
  categories: readonly QuizCategory[],
  options?: { isBuiltIn?: boolean; deckTitle?: string; questionCount?: number }
): string {
  if (scope === 'retry-wrong') {
    const count = options?.questionCount ?? 0;
    return `Ulangi Soal Salah (${count} Soal)`;
  }
  if (scope === 'bookmarked-only') {
    const count = options?.questionCount ?? 0;
    return `Latihan Soal Ditandai (${count} Soal)`;
  }
  if (scope === 'hots-only' || scope === 'official-asas') {
    const count = options?.questionCount ?? 0;
    return count > 0
      ? `Latihan Khusus HOTS (${count} Soal)`
      : 'Latihan Khusus HOTS';
  }
  if (scope === 'full-deck') {
    const count = options?.questionCount ?? 0;
    return count > 0
      ? `Simulasi Lengkap (${count} Soal)`
      : 'Simulasi Lengkap';
  }
  if (scope === 'mixed-all') {
    return 'Tantangan Acak Lintas Topik';
  }
  const found = categories.find((c) => c.id === scope);
  return found ? found.title : options?.deckTitle ?? 'Kuis Interaktif';
}

export function saveActiveQuizSession(session: SavedQuizSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        ACTIVE_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveQuizSession(): SavedQuizSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedQuizSession;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.deckId ||
      !Array.isArray(parsed.questions) ||
      parsed.questions.length === 0 ||
      !Array.isArray(parsed.answersByIndex)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
