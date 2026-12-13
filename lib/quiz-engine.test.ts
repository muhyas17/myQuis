import test from 'node:test';
import assert from 'node:assert/strict';
import type { QuizCategory, QuizQuestion } from '../data/quiz-data';
import {
  calculateQuestionPoints,
  computeCategoryMastery,
  getGradeEvaluation,
  getScopeTitle,
  getStreakMultiplier,
  selectQuestionsForSession,
  summarizeQuizSession,
  type AnswerRecord,
  type QuizHistoryEntry,
} from './quiz-engine';

const SAMPLE_CATEGORIES: QuizCategory[] = [
  {
    id: 'sel-organel',
    code: 'Topik 01',
    title: 'Struktur & Organel Sel',
    subtitle: 'Membran, Nukleus, dan Mitokondria',
    chapterRef: 'Bab 1',
    description: 'Memahami fungsi setiap organel sel prokariotik dan eukariotik.',
    accentColor: 'emerald',
  },
  {
    id: 'metabolisme',
    code: 'Topik 02',
    title: 'Metabolisme & Enzim',
    subtitle: 'Anabolisme dan Katabolisme',
    chapterRef: 'Bab 2',
    description: 'Menganalisis kerja enzim dan respirasi seluler.',
    accentColor: 'sky',
  },
];

const SAMPLE_QUESTIONS: QuizQuestion[] = [
  {
    id: 'bio-1',
    categoryId: 'sel-organel',
    difficulty: 'Dasar',
    cognitiveLabel: 'C1–C2 Pemahaman Konsep',
    prompt: 'Organel yang berfungsi sebagai pusat respirasi sel penghasil ATP adalah...',
    options: ['Ribosom', 'Mitokondria', 'Lisosom', 'Badan Golgi', 'Vakuola'],
    correctIndex: 1,
    dalilRef: 'Bab 1 · Organel Sel',
    dalilText: 'Mitokondria memiliki krista tempat berlangsungnya fosforilasi oksidatif.',
    explanation: 'Mitokondria menghasilkan sebagian besar ATP sel melalui respirasi aerob.',
    analysisSteps: ['Identifikasi fungsi energi sel', 'Cocokkan organel bermembran ganda', 'Simpulkan mitokondria'],
  },
  {
    id: 'bio-2',
    categoryId: 'sel-organel',
    difficulty: 'Menengah',
    cognitiveLabel: 'C3 Penerapan',
    prompt: 'Sel kelenjar pankreas mensekresikan banyak enzim protein sehingga memiliki banyak...',
    options: ['Sentriol', 'Peroksisom', 'Retikulum endoplasma kasar dan badan Golgi', 'Plastida', 'Mikrotubulus'],
    correctIndex: 2,
    dalilRef: 'Bab 1 · Sistem Endomembran',
    dalilText: 'RE kasar menyintesis protein sekretoris dan badan Golgi memodifikasinya.',
    explanation: 'Produksi dan pengemasan enzim sekretoris bergantung pada RE kasar dan badan Golgi.',
    analysisSteps: ['Tentukan jenis produk sel pankreas', 'Hubungkan dengan jalur sekresi', 'Pilih RE kasar + Golgi'],
  },
  {
    id: 'bio-3',
    categoryId: 'metabolisme',
    difficulty: 'HOTS C4-C6',
    cognitiveLabel: 'C4 Analisis',
    isOfficialHots: true,
    officialNumber: 1,
    prompt: 'Jika inhibitor kompetitif ditambahkan pada reaksi enzim, cara memulihkan laju reaksi adalah...',
    options: ['Menurunkan suhu', 'Menurunkan pH drastis', 'Menambah konsentrasi substrat', 'Mengurangi konsentrasi enzim', 'Menambah air'],
    correctIndex: 2,
    dalilRef: 'Bab 2 · Kinetika Enzim',
    dalilText: 'Inhibitor kompetitif bersaing dengan substrat pada sisi aktif enzim.',
    explanation: 'Konsentrasi substrat tinggi meningkatkan peluang substrat berikatan dengan sisi aktif.',
    analysisSteps: ['Pahami sifat kompetitif', 'Bandingkan afinitas sisi aktif', 'Tambahkan substrat berlebih'],
  },
  {
    id: 'bio-4',
    categoryId: 'metabolisme',
    difficulty: 'HOTS C4-C6',
    cognitiveLabel: 'C5 Evaluasi',
    isOfficialHots: true,
    officialNumber: 2,
    prompt: 'Tahap respirasi aerob yang menghasilkan NADH dan FADH2 terbanyak adalah...',
    options: ['Glikolisis', 'Dekarboksilasi oksidatif', 'Siklus Krebs', 'Fermentasi alkohol', 'Fermentasi asam laktat'],
    correctIndex: 2,
    dalilRef: 'Bab 2 · Siklus Asam Sitrat',
    dalilText: 'Siklus Krebs menghasilkan 6 NADH dan 2 FADH2 per molekul glukosa.',
    explanation: 'Dua kali putaran Siklus Krebs menjadi penyumbang utama koenzim tereduksi bagi transpor elektron.',
    analysisSteps: ['Hitung hasil glikolisis', 'Hitung hasil Siklus Krebs', 'Simpulkan tahap terbanyak'],
  },
];

test('streak multiplier scales cleanly and caps at 2.0x', () => {
  assert.equal(getStreakMultiplier(0), 1.0);
  assert.equal(getStreakMultiplier(1), 1.0);
  assert.equal(getStreakMultiplier(2), 1.25);
  assert.equal(getStreakMultiplier(3), 1.5);
  assert.equal(getStreakMultiplier(4), 1.75);
  assert.equal(getStreakMultiplier(5), 2.0);
  assert.equal(getStreakMultiplier(12), 2.0);
});

test('calculateQuestionPoints returns 0 when wrong and computes streak + time bonus accurately', () => {
  assert.equal(
    calculateQuestionPoints({
      isCorrect: false,
      difficulty: 'HOTS C4-C6',
      streakAfterAnswer: 5,
      mode: 'timed',
      timeRemainingSec: 25,
    }),
    0
  );

  // Practice mode: HOTS (150) * 1.5 (streak 3) = 225, no time bonus
  assert.equal(
    calculateQuestionPoints({
      isCorrect: true,
      difficulty: 'HOTS C4-C6',
      streakAfterAnswer: 3,
      mode: 'practice',
      timeRemainingSec: 20,
    }),
    225
  );

  // Timed mode: Dasar (100) * 2.0 (streak 5) + full time bonus (50) = 250
  assert.equal(
    calculateQuestionPoints({
      isCorrect: true,
      difficulty: 'Dasar',
      streakAfterAnswer: 5,
      mode: 'timed',
      timeRemainingSec: 30,
      maxTimeSec: 30,
    }),
    250
  );
});

test('selectQuestionsForSession filters by category, full-deck, and mixed-all cleanly', () => {
  const full = selectQuestionsForSession(SAMPLE_QUESTIONS, 'full-deck', {
    shuffle: false,
  });
  assert.equal(full.length, 4);

  const byCat = selectQuestionsForSession(SAMPLE_QUESTIONS, 'metabolisme', {
    shuffle: false,
  });
  assert.equal(byCat.length, 2);
  assert.equal(byCat[0].id, 'bio-3');

  const mixed = selectQuestionsForSession(SAMPLE_QUESTIONS, 'mixed-all', {
    shuffle: true,
    randomFn: () => 0.42,
  });
  assert.equal(mixed.length, 4);
});

test('summarizeQuizSession aggregates score, streak, timeouts, and academic grade', () => {
  const answers: AnswerRecord[] = [
    { questionId: SAMPLE_QUESTIONS[0].id, selectedIndex: 1, isCorrect: true, timeRemainingSec: 20, pointsEarned: 150 },
    { questionId: SAMPLE_QUESTIONS[1].id, selectedIndex: 2, isCorrect: true, timeRemainingSec: 18, pointsEarned: 188 },
    { questionId: SAMPLE_QUESTIONS[2].id, selectedIndex: null, isCorrect: false, timeRemainingSec: 0, pointsEarned: 0 },
    { questionId: SAMPLE_QUESTIONS[3].id, selectedIndex: 2, isCorrect: true, timeRemainingSec: 15, pointsEarned: 150 },
  ];

  const summary = summarizeQuizSession({
    scope: 'sel-organel',
    mode: 'timed',
    questions: SAMPLE_QUESTIONS,
    answers,
    completedAt: '2026-12-13T08:00:00.000Z',
  });

  assert.equal(summary.totalQuestions, 4);
  assert.equal(summary.correctCount, 3);
  assert.equal(summary.wrongCount, 0);
  assert.equal(summary.timeoutCount, 1);
  assert.equal(summary.maxStreak, 2);
  assert.equal(summary.totalScore, 488);
  assert.equal(summary.accuracyPercent, 75);
  assert.equal(summary.gradeLabel, getGradeEvaluation(75).label);
});

test('computeCategoryMastery computes best score and accuracy per category', () => {
  const history: QuizHistoryEntry[] = [
    {
      id: 'h1',
      deckId: 'deck-bio',
      scope: 'sel-organel',
      scopeTitle: 'Struktur & Organel Sel',
      mode: 'practice',
      totalQuestions: 8,
      correctCount: 6,
      wrongCount: 2,
      timeoutCount: 0,
      totalScore: 800,
      maxStreak: 4,
      accuracyPercent: 75,
      academicScore100: 75,
      gradeLabel: 'Jayyid',
      gradeSubtitle: 'Bagus',
      completedAt: '2026-12-13T08:00:00.000Z',
    },
    {
      id: 'h2',
      deckId: 'deck-bio',
      scope: 'sel-organel',
      scopeTitle: 'Struktur & Organel Sel',
      mode: 'timed',
      totalQuestions: 8,
      correctCount: 7,
      wrongCount: 1,
      timeoutCount: 0,
      totalScore: 1240,
      maxStreak: 5,
      accuracyPercent: 88,
      academicScore100: 88,
      gradeLabel: 'Jayyid Jiddan',
      gradeSubtitle: 'Sangat Baik',
      completedAt: '2026-12-13T08:10:00.000Z',
    },
  ];

  const mastery = computeCategoryMastery(history, SAMPLE_CATEGORIES, 'deck-bio');
  assert.equal(mastery['sel-organel'].attempts, 2);
  assert.equal(mastery['sel-organel'].bestScore, 1240);
  assert.equal(mastery['sel-organel'].bestAccuracy, 88);
  assert.equal(mastery['metabolisme'].attempts, 0);
});

test('getScopeTitle formats retry-wrong, bookmarked-only, full-deck, and mixed titles cleanly', () => {
  assert.equal(
    getScopeTitle('retry-wrong', SAMPLE_CATEGORIES, { questionCount: 4 }),
    'Ulangi Soal Salah (4 Soal)'
  );
  assert.equal(
    getScopeTitle('bookmarked-only', SAMPLE_CATEGORIES, { questionCount: 3 }),
    'Latihan Soal Ditandai (3 Soal)'
  );
  assert.equal(
    getScopeTitle('full-deck', SAMPLE_CATEGORIES, { questionCount: 12 }),
    'Simulasi Lengkap (12 Soal)'
  );
  assert.equal(
    getScopeTitle('mixed-all', SAMPLE_CATEGORIES, { questionCount: 10 }),
    'Tantangan Acak Lintas Topik'
  );
});
