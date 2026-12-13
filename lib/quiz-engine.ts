import type {
  CategoryId,
  DifficultyLevel,
  QuizCategory,
  QuizQuestion,
} from '../data/quiz-data';

export type QuizMode = 'practice' | 'timed';
export type SessionScope =
  | CategoryId
  | 'official-asas'
  | 'full-deck'
  | 'mixed-all'
  | 'retry-wrong'
  | 'bookmarked-only';

export const TIMED_MODE_SECONDS = 30;

export interface AnswerRecord {
  questionId: string;
  selectedIndex: number | null;
  isCorrect: boolean;
  timeRemainingSec: number;
  pointsEarned: number;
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
      label: 'Mumtaz (Istimewa)',
      subtitle:
        'Penguasaan konsep inti dan analisis kasus HOTS sangat tajam.',
    };
  }
  if (academicScore100 >= 80) {
    return {
      label: 'Jayyid Jiddan (Sangat Baik)',
      subtitle:
        'Pemahaman materi sudah kuat dan konsisten di atas standar.',
    };
  }
  if (academicScore100 >= 70) {
    return {
      label: 'Jayyid (Baik)',
      subtitle:
        'Modal bagus menghadapi evaluasi; tingkatkan ketelitian pada pengecoh.',
    };
  }
  if (academicScore100 >= 60) {
    return {
      label: 'Maqbul (Cukup)',
      subtitle:
        'Konsep dasar sudah terbentuk, namun perlu pendalaman rujukan materi.',
    };
  }
  return {
    label: 'Perlu Pendalaman',
    subtitle:
      'Pelajari kembali ringkasan materi dan pembahasan sebelum mengulang.',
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

export function selectQuestionsForSession(
  allQuestions: readonly QuizQuestion[],
  scope: SessionScope,
  options?: {
    shuffle?: boolean;
    limit?: number;
    randomFn?: () => number;
  }
): QuizQuestion[] {
  const shouldShuffle = options?.shuffle ?? false;
  const randomFn = options?.randomFn ?? Math.random;

  let filtered: QuizQuestion[];

  if (scope === 'official-asas') {
    const official = allQuestions
      .filter((q) => q.isOfficialHots)
      .sort((a, b) => (a.officialNumber ?? 999) - (b.officialNumber ?? 999));
    filtered = official.length > 0 ? official : [...allQuestions];
  } else if (scope === 'full-deck') {
    filtered = [...allQuestions];
  } else if (scope === 'mixed-all') {
    filtered = [...allQuestions];
  } else {
    filtered = allQuestions.filter((q) => q.categoryId === scope);
  }

  const ordered = shouldShuffle ? shuffleArray(filtered, randomFn) : filtered;
  const defaultLimit =
    scope === 'mixed-all' ? Math.min(12, ordered.length) : ordered.length;
  const limit = options?.limit ?? defaultLimit;

  return ordered.slice(0, Math.max(0, limit));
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

  for (const ans of params.answers) {
    totalScore += ans.pointsEarned;
    if (ans.isCorrect) {
      correctCount += 1;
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
    };
  }

  for (const entry of history) {
    if (deckId && entry.deckId && entry.deckId !== deckId) {
      continue;
    }
    if (entry.scope in map) {
      const catId = entry.scope;
      const stat = map[catId];
      stat.attempts += 1;
      if (entry.totalScore > stat.bestScore) {
        stat.bestScore = entry.totalScore;
      }
      if (entry.accuracyPercent > stat.bestAccuracy) {
        stat.bestAccuracy = entry.accuracyPercent;
      }
    }
  }

  return map;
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
  if (scope === 'official-asas' || scope === 'full-deck') {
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
