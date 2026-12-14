import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type {
  AccentColor,
  DifficultyLevel,
  QuizCategory,
  QuizQuestion,
  StudyDeck,
  StudySection,
} from '../data/quiz-data';
import type { QuizHistoryEntry } from './quiz-engine';

export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_SHARE_TOKEN_LENGTH = 12_000;
const LEGACY_BUILT_IN_ID = 'built-in-fikih-munakahat';
const DB_NAME = 'munakahat_quiz_db_v1';
const STORE_NAME = 'decks';
const CUSTOM_DECKS_KEY = 'custom_decks';
const LOCAL_FALLBACK_KEY = 'munakahat_custom_decks_fallback_v1';
const BACKUP_META_KEY = 'myquis_backup_meta_v1';

const ACCENT_PALETTE: AccentColor[] = [
  'emerald',
  'sky',
  'amber',
  'violet',
  'rose',
];

export interface BackupBundle {
  schemaVersion: number;
  exportedAt: string;
  decks: StudyDeck[];
  history: QuizHistoryEntry[];
  bookmarks: string[];
}

export interface BackupTrackingMeta {
  lastExportedAt: string | null;
  changesSinceBackup: number;
}

function asNonEmptyString(val: unknown, fallback: string): string {
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return fallback;
}

function sanitizeDifficulty(val: unknown): DifficultyLevel {
  if (val === 'Dasar' || val === 'Menengah' || val === 'HOTS C4-C6') {
    return val;
  }
  return 'Menengah';
}

function sanitizeAccent(val: unknown, index: number): AccentColor {
  if (
    val === 'emerald' ||
    val === 'sky' ||
    val === 'amber' ||
    val === 'violet' ||
    val === 'rose'
  ) {
    return val;
  }
  return ACCENT_PALETTE[index % ACCENT_PALETTE.length];
}

export function createBlankCategory(params: {
  index: number;
  title?: string;
}): QuizCategory {
  const n = params.index;
  return {
    id: `topik-${Date.now()}-${n}`,
    code: `Topik ${n}`,
    title: params.title?.trim() || `Materi Topik ${n}`,
    subtitle: 'Ringkasan konsep dan latihan terarah',
    chapterRef: `Bagian ${n}`,
    description: 'Kumpulan soal dan intisari pembahasan topik ini.',
    accentColor: ACCENT_PALETTE[(n - 1) % ACCENT_PALETTE.length],
  };
}

export function createBlankStudyModule(params: {
  deckId: string;
  category: QuizCategory;
}): StudySection {
  return {
    id: `${params.deckId}-study-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    badgeLabel: params.category.code,
    title: params.category.title,
    kitabPages: params.category.chapterRef,
    summary: `Ringkasan konsep inti untuk ${params.category.title}.`,
    keyPoints: [
      {
        heading: 'Poin Inti 1',
        detail: 'Tambahkan ringkasan materi atau rumus penting di sini.',
      },
    ],
    dalilHighlight: {
      source: 'Intisari Materi',
      quote: 'Kuasai konsep inti terlebih dahulu sebelum berlatih soal.',
      takeaway: 'Gunakan ringkasan ini sebagai pengingat cepat sebelum kuis.',
    },
  };
}

export function createBlankQuestion(params: {
  deckId: string;
  categoryId: string;
  index: number;
}): QuizQuestion {
  return {
    id: `${params.deckId}-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    categoryId: params.categoryId,
    isOfficialHots: false,
    cognitiveLabel: 'Pemahaman Konsep',
    difficulty: 'Menengah',
    prompt: `Pertanyaan ${params.index}`,
    options: [
      'Pilihan A',
      'Pilihan B',
      'Pilihan C',
      'Pilihan D',
      'Pilihan E',
    ],
    correctIndex: 0,
    dalilRef: 'Catatan Materi',
    dalilText: 'Ringkasan konsep atau rujukan materi untuk soal ini.',
    explanation: 'Penjelasan singkat mengapa pilihan jawaban tersebut tepat.',
    analysisSteps: [
      'Identifikasi kata kunci pada pertanyaan.',
      'Cocokkan dengan konsep utama pada materi.',
      'Pilih jawaban paling tepat dan eliminasi pengecoh.',
    ],
  };
}

export function createBlankManualDeck(title = 'Paket Materi Manual Baru'): StudyDeck {
  const deckId = `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const catId = 'topik-1';
  return {
    id: deckId,
    title,
    subtitle: '1 Kategori · 1 Soal · Paket Buatan Sendiri',
    description:
      'Paket kuis buatan sendiri yang dapat disunting, ditambah soalnya, dan dibagikan lewat cadangan JSON atau tautan.',
    sourceLabel: 'Catatan Mandiri',
    referenceLabel: 'Referensi & Konsep',
    isBuiltIn: false,
    createdAt: new Date().toISOString(),
    categories: [
      {
        id: catId,
        code: 'Topik 1',
        title: 'Materi Utama',
        subtitle: 'Kumpulan soal latihan mandiri',
        chapterRef: 'Bagian 1',
        description: 'Soal latihan dan evaluasi mandiri.',
        accentColor: 'emerald',
      },
    ],
    questions: [createBlankQuestion({ deckId, categoryId: catId, index: 1 })],
    studyModules: [
      {
        id: `${deckId}-study-1`,
        badgeLabel: 'Topik 1',
        title: 'Ringkasan Materi Utama',
        kitabPages: 'Catatan Mandiri',
        summary: 'Ringkasan konsep inti untuk paket materi mandiri.',
        keyPoints: [
          {
            heading: 'Poin Inti 1',
            detail: 'Tambahkan ringkasan materi atau catatan belajar penting di sini.',
          },
        ],
        dalilHighlight: {
          source: 'Intisari Materi',
          quote: 'Kuasai konsep inti terlebih dahulu sebelum berlatih soal.',
          takeaway: 'Gunakan ringkasan ini sebagai pengingat cepat sebelum kuis.',
        },
      },
    ],
  };
}

export function normalizeGeneratedDeck(
  raw: unknown,
  meta?: {
    overrideId?: string;
    overrideTitle?: string;
    sourceFileName?: string;
    createdAt?: string;
  }
): StudyDeck {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data paket materi tidak valid.');
  }

  const obj = raw as Record<string, unknown>;
  const deckId =
    meta?.overrideId ||
    asNonEmptyString(obj.id, '') ||
    `deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const safeDeckId =
    deckId === LEGACY_BUILT_IN_ID
      ? `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      : deckId;

  const rawCategories = Array.isArray(obj.categories) ? obj.categories : [];
  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('Paket materi harus memiliki minimal 1 butir soal.');
  }

  const effectiveRawCategories =
    rawCategories.length > 0
      ? rawCategories
      : [
          {
            id: 'topik-1',
            code: 'Topik 1',
            title: 'Materi Utama',
            subtitle: 'Ringkasan konsep dan evaluasi',
            chapterRef: 'Bagian 1',
            description: 'Latihan soal dan pemahaman materi dari dokumen sumber.',
            accentColor: 'emerald',
          },
        ];

  const categories: QuizCategory[] = effectiveRawCategories.map((cat, idx) => {
    const c = (cat && typeof cat === 'object'
      ? cat
      : {}) as Record<string, unknown>;
    return {
      id: asNonEmptyString(c.id, `cat-${idx + 1}`),
      code: asNonEmptyString(c.code, `Topik ${idx + 1}`),
      title: asNonEmptyString(c.title, `Kategori ${idx + 1}`),
      subtitle: asNonEmptyString(c.subtitle, 'Ringkasan konsep dan evaluasi'),
      chapterRef: asNonEmptyString(c.chapterRef, `Bagian ${idx + 1}`),
      description: asNonEmptyString(
        c.description,
        'Latihan soal dan pemahaman materi dari dokumen sumber.'
      ),
      accentColor: sanitizeAccent(c.accentColor, idx),
    };
  });

  const validCatIds = new Set(categories.map((c) => c.id));
  const categoryLookup = new Map<string, string>();
  for (const cat of categories) {
    categoryLookup.set(cat.id.toLowerCase(), cat.id);
    categoryLookup.set(cat.title.toLowerCase(), cat.id);
    categoryLookup.set(cat.code.toLowerCase(), cat.id);
  }
  const fallbackCatId = categories[0].id;

  const seenQuestionIds = new Set<string>();
  const questions: QuizQuestion[] = [];

  for (let idx = 0; idx < rawQuestions.length; idx++) {
    const qItem = rawQuestions[idx];
    const q = (qItem && typeof qItem === 'object'
      ? qItem
      : {}) as Record<string, unknown>;

    const rawOpts = Array.isArray(q.options)
      ? q.options
          .map((o) =>
            typeof o === 'string'
              ? o.trim().replace(/^[A-Ea-e]\s*[.)\-:]\s+/, '').trim()
              : ''
          )
          .filter((o) => o.length > 0)
      : [];

    if (rawOpts.length < 2) {
      continue;
    }

    const boundedOpts = rawOpts.slice(0, 5);
    const parsedCorrect =
      typeof q.correctIndex === 'number' && Number.isInteger(q.correctIndex)
        ? q.correctIndex
        : typeof q.correctIndex === 'string' && /^\d+$/.test(q.correctIndex.trim())
          ? Number.parseInt(q.correctIndex.trim(), 10)
          : 0;
    const correctIndex = Math.max(
      0,
      Math.min(parsedCorrect, boundedOpts.length - 1)
    );

    const candidateCat = asNonEmptyString(q.categoryId, fallbackCatId);
    const categoryId = validCatIds.has(candidateCat)
      ? candidateCat
      : categoryLookup.get(candidateCat.toLowerCase()) ?? fallbackCatId;

    const rawSteps = Array.isArray(q.analysisSteps)
      ? q.analysisSteps
          .map((s) => (typeof s === 'string' ? s.trim() : ''))
          .filter((s) => s.length > 0)
      : [];

    const analysisSteps =
      rawSteps.length > 0
        ? rawSteps
        : [
            'Identifikasi informasi kunci pada pokok soal.',
            'Cocokkan dengan konsep atau referensi dari dokumen materi.',
            'Eliminasi pilihan jawaban pengecoh yang tidak sesuai.',
          ];

    let qId = asNonEmptyString(q.id, `${safeDeckId}-q-${idx + 1}`);
    if (seenQuestionIds.has(qId)) {
      qId = `${safeDeckId}-q-${idx + 1}-${questions.length + 1}`;
    }
    seenQuestionIds.add(qId);

    questions.push({
      id: qId,
      categoryId,
      isOfficialHots: Boolean(q.isOfficialHots),
      officialNumber:
        typeof q.officialNumber === 'number' ? q.officialNumber : undefined,
      cognitiveLabel: asNonEmptyString(q.cognitiveLabel, 'Pemahaman Materi'),
      difficulty: sanitizeDifficulty(q.difficulty),
      prompt: asNonEmptyString(q.prompt, `Pertanyaan ${idx + 1}`),
      options: boundedOpts,
      correctIndex,
      dalilRef: asNonEmptyString(q.dalilRef, 'Referensi Materi'),
      dalilText: asNonEmptyString(
        q.dalilText,
        'Disarikan langsung dari materi dokumen yang diunggah.'
      ),
      explanation: asNonEmptyString(
        q.explanation,
        `Jawaban yang benar adalah pilihan ${String.fromCharCode(65 + correctIndex)}.`
      ),
      analysisSteps,
    });
  }

  if (questions.length === 0) {
    throw new Error('Tidak ada butir soal valid yang memiliki minimal 2 pilihan jawaban.');
  }

  const rawStudy = Array.isArray(obj.studyModules) ? obj.studyModules : [];
  const studyModules: StudySection[] =
    rawStudy.length > 0
      ? rawStudy.map((sec, idx) => {
          const s = (sec && typeof sec === 'object'
            ? sec
            : {}) as Record<string, unknown>;
          const rawPoints = Array.isArray(s.keyPoints) ? s.keyPoints : [];
          const keyPoints =
            rawPoints.length > 0
              ? rawPoints.map((kp, pIdx) => {
                  const p = (kp && typeof kp === 'object'
                    ? kp
                    : {}) as Record<string, unknown>;
                  return {
                    heading: asNonEmptyString(p.heading, `Poin ${pIdx + 1}`),
                    detail: asNonEmptyString(
                      p.detail,
                      'Ringkasan poin penting dari dokumen sumber.'
                    ),
                  };
                })
              : [
                  {
                    heading: 'Intisari Materi',
                    detail: asNonEmptyString(
                      s.summary,
                      'Ringkasan pokok bahasan dari dokumen sumber.'
                    ),
                  },
                ];

          const dl = (s.dalilHighlight && typeof s.dalilHighlight === 'object'
            ? s.dalilHighlight
            : {}) as Record<string, unknown>;

          return {
            id: asNonEmptyString(s.id, `${safeDeckId}-study-${idx + 1}`),
            badgeLabel: asNonEmptyString(s.badgeLabel, `Bagian ${idx + 1}`),
            title: asNonEmptyString(s.title, `Ringkasan Bagian ${idx + 1}`),
            kitabPages: asNonEmptyString(s.kitabPages, 'Dokumen Sumber'),
            summary: asNonEmptyString(
              s.summary,
              'Ringkasan materi utama untuk topik ini.'
            ),
            keyPoints,
            dalilHighlight: {
              source: asNonEmptyString(dl.source, 'Catatan Penting'),
              quote: asNonEmptyString(
                dl.quote,
                'Kuasai konsep inti terlebih dahulu sebelum berlatih soal HOTS.'
              ),
              takeaway: asNonEmptyString(
                dl.takeaway,
                'Pahami hubungan antara konsep dasar dan penerapannya pada kasus.'
              ),
            },
          };
        })
      : categories.map((cat, idx) => ({
          id: `${safeDeckId}-study-${idx + 1}`,
          badgeLabel: cat.code,
          title: cat.title,
          kitabPages: cat.chapterRef,
          summary: cat.description,
          keyPoints: [
            {
              heading: cat.subtitle,
              detail: cat.description,
            },
          ],
          dalilHighlight: {
            source: 'Referensi Materi',
            quote: cat.description,
            takeaway: `Pelajari ${cat.title} sebelum mengerjakan soal.`,
          },
        }));

  const title =
    meta?.overrideTitle && meta.overrideTitle.trim().length > 0
      ? meta.overrideTitle.trim()
      : asNonEmptyString(obj.title, 'Paket Materi Baru');

  return {
    id: safeDeckId,
    title,
    subtitle: asNonEmptyString(
      obj.subtitle,
      `${categories.length} Kategori · ${questions.length} Soal`
    ),
    description: asNonEmptyString(
      obj.description,
      'Paket kuis interaktif yang disusun dari dokumen belajar Anda.'
    ),
    sourceLabel: asNonEmptyString(
      obj.sourceLabel,
      meta?.sourceFileName || 'Dokumen Unggahan'
    ),
    sourceFileName:
      meta?.sourceFileName ||
      (typeof obj.sourceFileName === 'string' ? obj.sourceFileName : undefined),
    referenceLabel: asNonEmptyString(
      obj.referenceLabel,
      'Referensi & Konsep Kunci'
    ),
    isBuiltIn: false,
    createdAt:
      meta?.createdAt ||
      (typeof obj.createdAt === 'string'
        ? obj.createdAt
        : new Date().toISOString()),
    categories,
    questions,
    studyModules,
  };
}

export function appendGeneratedContentToDeck(
  existingDeck: StudyDeck,
  incomingDeck: StudyDeck
): StudyDeck {
  const mergedCategories = existingDeck.categories.map((c) => ({ ...c }));
  const catIdMap = new Map<string, string>();
  const existingIds = new Set(mergedCategories.map((c) => c.id));
  const titleLookup = new Map<string, string>();

  for (const cat of mergedCategories) {
    titleLookup.set(cat.title.trim().toLowerCase(), cat.id);
    titleLookup.set(cat.id.trim().toLowerCase(), cat.id);
  }

  for (const incCat of incomingDeck.categories) {
    const matchedById = existingIds.has(incCat.id) ? incCat.id : null;
    const matchedByTitle =
      titleLookup.get(incCat.title.trim().toLowerCase()) ?? null;
    const matchedId = matchedById ?? matchedByTitle;

    if (matchedId) {
      catIdMap.set(incCat.id, matchedId);
      continue;
    }

    const nextIndex = mergedCategories.length + 1;
    let nextId = incCat.id;
    if (existingIds.has(nextId)) {
      nextId = `${incCat.id}-${Date.now().toString(36).slice(-4)}`;
    }
    existingIds.add(nextId);
    catIdMap.set(incCat.id, nextId);
    mergedCategories.push({
      ...incCat,
      id: nextId,
      code: incCat.code || `Topik ${nextIndex}`,
      accentColor: sanitizeAccent(incCat.accentColor, nextIndex - 1),
    });
  }

  const existingQuestionIds = new Set(existingDeck.questions.map((q) => q.id));
  const batchStamp = Date.now().toString(36);
  const appendedQuestions: QuizQuestion[] = incomingDeck.questions.map(
    (q, idx) => {
      let nextQId = q.id;
      if (existingQuestionIds.has(nextQId)) {
        nextQId = `${existingDeck.id}-q-${batchStamp}-${idx + 1}`;
      }
      existingQuestionIds.add(nextQId);
      return {
        ...q,
        id: nextQId,
        categoryId:
          catIdMap.get(q.categoryId) ?? mergedCategories[0]?.id ?? q.categoryId,
        options: [...q.options],
        analysisSteps: [...q.analysisSteps],
      };
    }
  );

  const existingModuleIds = new Set(existingDeck.studyModules.map((m) => m.id));
  const existingModuleTitles = new Set(
    existingDeck.studyModules.map((m) => m.title.trim().toLowerCase())
  );
  const appendedModules: StudySection[] = incomingDeck.studyModules
    .filter((m) => !existingModuleTitles.has(m.title.trim().toLowerCase()))
    .map((m, idx) => {
      let nextModId = m.id;
      if (existingModuleIds.has(nextModId)) {
        nextModId = `${existingDeck.id}-study-${batchStamp}-${idx + 1}`;
      }
      existingModuleIds.add(nextModId);
      return {
        ...m,
        id: nextModId,
        keyPoints: m.keyPoints.map((kp) => ({ ...kp })),
        dalilHighlight: { ...m.dalilHighlight },
      };
    });

  const mergedQuestions = [...existingDeck.questions, ...appendedQuestions];
  const mergedModules = [...existingDeck.studyModules, ...appendedModules];

  return {
    ...existingDeck,
    subtitle: `${mergedCategories.length} Kategori · ${mergedQuestions.length} Soal`,
    categories: mergedCategories,
    questions: mergedQuestions,
    studyModules: mergedModules,
  };
}

export function createBackupBundle(params: {
  decks: readonly StudyDeck[];
  history: readonly QuizHistoryEntry[];
  bookmarks: readonly string[];
  onlyDeckId?: string;
}): BackupBundle {
  const customDecks = params.decks.filter((d) => !d.isBuiltIn);

  if (params.onlyDeckId) {
    const targetDeck = customDecks.find((d) => d.id === params.onlyDeckId);
    const targetDecks = targetDeck ? [targetDeck] : [];
    const targetQIds = new Set(
      targetDeck ? targetDeck.questions.map((q) => q.id) : []
    );

    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      decks: targetDecks,
      history: params.history.filter((h) => h.deckId === params.onlyDeckId),
      bookmarks: params.bookmarks.filter((b) => targetQIds.has(b)),
    };
  }

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    decks: customDecks,
    history: [...params.history],
    bookmarks: [...params.bookmarks],
  };
}

export function parseAndValidateBackup(
  jsonText: string
): { ok: true; bundle: BackupBundle } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'Teks atau file bukan JSON yang valid atau rusak.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      error: 'Struktur data JSON tidak dikenali.',
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Support pasting/importing a single raw StudyDeck JSON directly
  if (
    typeof obj.schemaVersion !== 'number' &&
    Array.isArray(obj.questions) &&
    obj.questions.length > 0
  ) {
    try {
      const deckId = asNonEmptyString(
        obj.id,
        `shared-deck-${Date.now()}`
      );
      const normalized = normalizeGeneratedDeck(obj, { overrideId: deckId });
      return {
        ok: true,
        bundle: {
          schemaVersion: BACKUP_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          decks: [normalized],
          history: [],
          bookmarks: [],
        },
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Paket soal JSON tidak valid.',
      };
    }
  }

  if (
    typeof obj.schemaVersion !== 'number' ||
    obj.schemaVersion > BACKUP_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error:
        'Versi skema cadangan tidak didukung atau tidak memiliki schemaVersion.',
    };
  }

  const rawDecks = Array.isArray(obj.decks) ? obj.decks : [];
  const normalizedDecks: StudyDeck[] = [];
  for (let i = 0; i < rawDecks.length; i++) {
    try {
      const rawItem = rawDecks[i] as Record<string, unknown>;
      const deckId = asNonEmptyString(
        rawItem?.id,
        `imported-deck-${Date.now()}-${i}`
      );
      normalizedDecks.push(
        normalizeGeneratedDeck(rawItem, {
          overrideId: deckId,
        })
      );
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal memvalidasi paket ke-${i + 1}: ${err.message}`
            : `Paket ke-${i + 1} dalam cadangan tidak valid.`,
      };
    }
  }

  const rawHistory = Array.isArray(obj.history) ? obj.history : [];
  const validHistory: QuizHistoryEntry[] = rawHistory.filter(
    (item): item is QuizHistoryEntry =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as QuizHistoryEntry).id === 'string' &&
          typeof (item as QuizHistoryEntry).totalScore === 'number'
      )
  );

  const rawBookmarks = Array.isArray(obj.bookmarks) ? obj.bookmarks : [];
  const validBookmarks = rawBookmarks.filter(
    (b): b is string => typeof b === 'string' && b.trim().length > 0
  );

  return {
    ok: true,
    bundle: {
      schemaVersion: obj.schemaVersion,
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      decks: normalizedDecks,
      history: validHistory,
      bookmarks: validBookmarks,
    },
  };
}

export function encodeDeckShareToken(
  deck: StudyDeck
): { ok: true; token: string } | { ok: false; reason: 'too-large' } {
  const shareable: StudyDeck = {
    ...deck,
    sourcePdfUrl: undefined,
    isBuiltIn: false,
  };
  const payload = JSON.stringify({
    v: 1,
    deck: shareable,
  });
  const token = compressToEncodedURIComponent(payload);
  if (token.length > MAX_SHARE_TOKEN_LENGTH) {
    return { ok: false, reason: 'too-large' };
  }
  return { ok: true, token };
}

export function decodeDeckShareToken(token: string): StudyDeck | null {
  if (!token || token.length > MAX_SHARE_TOKEN_LENGTH * 2) return null;
  try {
    const json = decompressFromEncodedURIComponent(token.trim());
    if (!json) return null;
    const parsed = JSON.parse(json) as { v?: number; deck?: unknown };
    if (!parsed || typeof parsed !== 'object' || !parsed.deck) return null;
    const rawDeck = parsed.deck as Record<string, unknown>;
    const shareId = asNonEmptyString(
      rawDeck.id,
      `shared-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    );
    return normalizeGeneratedDeck(rawDeck, { overrideId: shareId });
  } catch {
    return null;
  }
}

export function mergeBackupData(
  current: {
    decks: readonly StudyDeck[];
    history: readonly QuizHistoryEntry[];
    bookmarks: readonly string[];
  },
  incoming: BackupBundle,
  strategy: 'merge' | 'replace'
): {
  decks: StudyDeck[];
  history: QuizHistoryEntry[];
  bookmarks: string[];
  addedDecks: number;
  addedHistory: number;
} {
  const existingCustomDecks = current.decks.filter((d) => !d.isBuiltIn);

  if (strategy === 'replace') {
    const incomingCustom = incoming.decks.filter((d) => !d.isBuiltIn);
    return {
      decks: incomingCustom,
      history: [...incoming.history],
      bookmarks: Array.from(new Set(incoming.bookmarks)),
      addedDecks: incomingCustom.length,
      addedHistory: incoming.history.length,
    };
  }

  const existingDeckIds = new Set(existingCustomDecks.map((d) => d.id));
  const newDecks: StudyDeck[] = [];
  for (const d of incoming.decks) {
    if (!d.isBuiltIn && !existingDeckIds.has(d.id)) {
      existingDeckIds.add(d.id);
      newDecks.push(d);
    }
  }

  const existingHistoryIds = new Set(current.history.map((h) => h.id));
  const newHistory: QuizHistoryEntry[] = [];
  for (const h of incoming.history) {
    if (!existingHistoryIds.has(h.id)) {
      existingHistoryIds.add(h.id);
      newHistory.push(h);
    }
  }

  const mergedBookmarks = Array.from(
    new Set([...current.bookmarks, ...incoming.bookmarks])
  );

  return {
    decks: [...newDecks, ...existingCustomDecks],
    history: [...newHistory, ...current.history].slice(0, 60),
    bookmarks: mergedBookmarks,
    addedDecks: newDecks.length,
    addedHistory: newHistory.length,
  };
}

// =========================================================================
// Backup Metadata Tracking Helpers
// =========================================================================

export function loadBackupTrackingMeta(): BackupTrackingMeta {
  if (typeof window === 'undefined') {
    return { lastExportedAt: null, changesSinceBackup: 0 };
  }
  try {
    const raw = window.localStorage.getItem(BACKUP_META_KEY);
    if (!raw) return { lastExportedAt: null, changesSinceBackup: 0 };
    const parsed = JSON.parse(raw) as Partial<BackupTrackingMeta>;
    return {
      lastExportedAt:
        typeof parsed.lastExportedAt === 'string'
          ? parsed.lastExportedAt
          : null,
      changesSinceBackup:
        typeof parsed.changesSinceBackup === 'number' &&
        parsed.changesSinceBackup >= 0
          ? parsed.changesSinceBackup
          : 0,
    };
  } catch {
    return { lastExportedAt: null, changesSinceBackup: 0 };
  }
}

export function saveBackupTrackingMeta(meta: BackupTrackingMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

// =========================================================================
// Browser Persistence Helpers (IndexedDB + localStorage fallback)
// =========================================================================

function openDeckDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadCustomDecksFromBrowser(): Promise<StudyDeck[]> {
  try {
    const db = await openDeckDatabase();
    return await new Promise<StudyDeck[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CUSTOM_DECKS_KEY);
      req.onsuccess = () => {
        const result = req.result;
        resolve(Array.isArray(result) ? (result as StudyDeck[]) : []);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StudyDeck[]) : [];
    } catch {
      return [];
    }
  }
}

export async function saveCustomDecksToBrowser(
  customDecks: readonly StudyDeck[]
): Promise<void> {
  const onlyCustom = customDecks.filter((d) => !d.isBuiltIn);
  try {
    const db = await openDeckDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(onlyCustom, CUSTOM_DECKS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write error'));
    });
  } catch {
    try {
      window.localStorage.setItem(
        LOCAL_FALLBACK_KEY,
        JSON.stringify(onlyCustom)
      );
    } catch {
      // Ignore storage quota failure
    }
  }
}
