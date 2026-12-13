import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_SCHEMA_VERSION,
  createBackupBundle,
  createBlankManualDeck,
  createBlankQuestion,
  mergeBackupData,
  normalizeGeneratedDeck,
  parseAndValidateBackup,
} from './deck-store';
import type { QuizHistoryEntry } from './quiz-engine';

test('normalizeGeneratedDeck strips A./B. prefixes, resolves category titles, and clamps correctIndex', () => {
  const deck = normalizeGeneratedDeck(
    {
      title: 'Biologi Seluler',
      referenceLabel: 'Konsep Biologi',
      categories: [
        {
          id: 'organel',
          code: 'Bab 1',
          title: 'Struktur Organel',
          subtitle: 'Mitokondria & Ribosom',
          chapterRef: 'Hal. 1-10',
          description: 'Fungsi organel sel eukariotik.',
          accentColor: 'sky',
        },
        {
          id: 'transpor',
          code: 'Bab 2',
          title: 'Transpor Membran',
          subtitle: 'Difusi & Osmosis',
          chapterRef: 'Hal. 11-20',
          description: 'Perpindahan zat melewati membran sel.',
          accentColor: 'emerald',
        },
      ],
      questions: [
        {
          categoryId: 'Transpor Membran', // Matches category by title case-insensitively
          prompt: 'Perpindahan air melalui membran semipermeabel disebut?',
          options: ['A. Endositosis', 'B) Osmosis', 'C: Fagositosis', 'D - Pinositosis'],
          correctIndex: 1,
          dalilRef: 'Bab 2 · Hal. 12',
          dalilText: 'Osmosis adalah difusi pelarut melalui membran selektif permeabel.',
          explanation: 'Air bergerak dari potensial air tinggi ke rendah.',
          analysisSteps: ['Identifikasi pelarut air', 'Cek membran semipermeabel'],
        },
        {
          categoryId: 'unknown-cat',
          prompt: 'Organel penghasil ATP utama adalah?',
          options: ['Ribosom', 'Mitokondria', 'Lisosom', 'Badan Golgi'],
          correctIndex: 99,
        },
      ],
    },
    { sourceFileName: 'biologi.pdf', overrideId: 'deck-bio-1' }
  );

  assert.equal(deck.id, 'deck-bio-1');
  assert.equal(deck.isBuiltIn, false);
  assert.equal(deck.questions[0].categoryId, 'transpor');
  assert.deepEqual(deck.questions[0].options, [
    'Endositosis',
    'Osmosis',
    'Fagositosis',
    'Pinositosis',
  ]);
  assert.equal(deck.questions[1].categoryId, 'organel');
  assert.equal(deck.questions[1].correctIndex, 3); // Clamped to options.length - 1
  assert.equal(deck.studyModules.length, 2); // Fallback generated cleanly
});

test('createBackupBundle exports all user decks and supports single-deck export', () => {
  const customFisika = normalizeGeneratedDeck(
    {
      id: 'custom-fisika',
      title: 'Fisika Dasar',
      categories: [{ id: 'c1', title: 'Mekanika' }],
      questions: [
        {
          id: 'fis-q1',
          categoryId: 'c1',
          prompt: 'Satuan SI untuk gaya?',
          options: ['Joule', 'Newton', 'Watt', 'Pascal'],
          correctIndex: 1,
        },
      ],
    },
    { sourceFileName: 'fisika.pdf', overrideId: 'custom-fisika' }
  );

  const customKimia = normalizeGeneratedDeck(
    {
      id: 'custom-kimia',
      title: 'Kimia Dasar',
      categories: [{ id: 'k1', title: 'Stoikiometri' }],
      questions: [
        {
          id: 'kim-q1',
          categoryId: 'k1',
          prompt: 'Bilangan Avogadro bernilai?',
          options: ['6,02 × 10^23', '3,14', '9,8', '1,6 × 10^-19'],
          correctIndex: 0,
        },
      ],
    },
    { sourceFileName: 'kimia.pdf', overrideId: 'custom-kimia' }
  );

  const history: QuizHistoryEntry[] = [
    {
      id: 'h-kim',
      deckId: 'custom-kimia',
      scope: 'k1',
      scopeTitle: 'Stoikiometri',
      mode: 'practice',
      totalQuestions: 1,
      correctCount: 1,
      wrongCount: 0,
      timeoutCount: 0,
      totalScore: 100,
      maxStreak: 1,
      accuracyPercent: 100,
      academicScore100: 100,
      gradeLabel: 'Mumtaz',
      gradeSubtitle: 'Bagus',
      completedAt: '2026-12-13T01:00:00.000Z',
    },
    {
      id: 'h-fis',
      deckId: 'custom-fisika',
      scope: 'c1',
      scopeTitle: 'Mekanika',
      mode: 'practice',
      totalQuestions: 1,
      correctCount: 1,
      wrongCount: 0,
      timeoutCount: 0,
      totalScore: 120,
      maxStreak: 1,
      accuracyPercent: 100,
      academicScore100: 100,
      gradeLabel: 'Mumtaz',
      gradeSubtitle: 'Bagus',
      completedAt: '2026-12-13T01:05:00.000Z',
    },
  ];

  const full = createBackupBundle({
    decks: [customKimia, customFisika],
    history,
    bookmarks: ['kim-q1', 'fis-q1'],
  });

  assert.equal(full.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(full.decks.length, 2);
  assert.equal(full.history.length, 2);

  const single = createBackupBundle({
    decks: [customKimia, customFisika],
    history,
    bookmarks: ['kim-q1', 'fis-q1'],
    onlyDeckId: 'custom-fisika',
  });

  assert.equal(single.decks.length, 1);
  assert.equal(single.decks[0].id, 'custom-fisika');
  assert.equal(single.history.length, 1);
  assert.deepEqual(single.bookmarks, ['fis-q1']);
});

test('parseAndValidateBackup rejects invalid JSON and merges non-duplicate decks cleanly', () => {
  const invalid = parseAndValidateBackup('{not-valid');
  assert.equal(invalid.ok, false);

  const customA = normalizeGeneratedDeck(
    {
      id: 'deck-a',
      title: 'Materi A',
      categories: [{ id: 'c1', title: 'Bab 1' }],
      questions: [
        {
          id: 'qa-1',
          categoryId: 'c1',
          prompt: 'Soal A?',
          options: ['1', '2', '3', '4'],
          correctIndex: 0,
        },
      ],
    },
    { overrideId: 'deck-a' }
  );

  const customB = normalizeGeneratedDeck(
    {
      id: 'deck-b',
      title: 'Materi B',
      categories: [{ id: 'c1', title: 'Bab 1' }],
      questions: [
        {
          id: 'qb-1',
          categoryId: 'c1',
          prompt: 'Soal B?',
          options: ['1', '2', '3', '4'],
          correctIndex: 1,
        },
      ],
    },
    { overrideId: 'deck-b' }
  );

  const backupJson = JSON.stringify(
    createBackupBundle({
      decks: [customA, customB],
      history: [],
      bookmarks: ['qb-1'],
    })
  );

  const parsed = parseAndValidateBackup(backupJson);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    const merged = mergeBackupData(
      {
        decks: [customA],
        history: [],
        bookmarks: ['qa-1'],
      },
      parsed.bundle,
      'merge'
    );

    assert.equal(merged.addedDecks, 1);
    assert.equal(merged.decks.length, 2);
    assert.deepEqual(merged.bookmarks.sort(), ['qa-1', 'qb-1']);
  }
});

test('createBlankManualDeck and createBlankQuestion produce valid editable deck structures', () => {
  const deck = createBlankManualDeck('Latihan Matematika Dasar');
  assert.equal(deck.title, 'Latihan Matematika Dasar');
  assert.equal(deck.isBuiltIn, false);
  assert.equal(deck.categories.length, 1);
  assert.equal(deck.questions.length, 1);
  assert.equal(deck.questions[0].options.length, 5);

  const extra = createBlankQuestion({
    deckId: deck.id,
    categoryId: deck.categories[0].id,
    index: 2,
  });
  assert.equal(extra.categoryId, deck.categories[0].id);
  assert.equal(extra.prompt, 'Pertanyaan 2');
  assert.ok(extra.id.startsWith(deck.id));
});
