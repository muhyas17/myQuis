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
const LEGACY_BUILT_IN_ID = 'built-in-fikih-munakahat';
const DB_NAME = 'munakahat_quiz_db_v1';
const STORE_NAME = 'decks';
const CUSTOM_DECKS_KEY = 'custom_decks';
const LOCAL_FALLBACK_KEY = 'munakahat_custom_decks_fallback_v1';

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
    subtitle: '1 Topik · 1 Soal · Paket Buatan Sendiri',
    description:
      'Paket kuis buatan sendiri yang dapat disunting, ditambah soalnya, dan dibagikan lewat cadangan JSON.',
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
  if (rawCategories.length === 0) {
    throw new Error('Paket materi harus memiliki minimal 1 kategori soal.');
  }

  const categories: QuizCategory[] = rawCategories.map((cat, idx) => {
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

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('Paket materi harus memiliki minimal 1 butir soal.');
  }

  const questions: QuizQuestion[] = rawQuestions.map((qItem, idx) => {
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
      throw new Error(`Soal nomor ${idx + 1} memiliki pilihan jawaban kurang dari 2.`);
    }

    const boundedOpts = rawOpts.slice(0, 5);
    const rawCorrect =
      typeof q.correctIndex === 'number' && Number.isInteger(q.correctIndex)
        ? q.correctIndex
        : 0;
    const correctIndex = Math.max(
      0,
      Math.min(rawCorrect, boundedOpts.length - 1)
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

    return {
      id: asNonEmptyString(q.id, `${safeDeckId}-q-${idx + 1}`),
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
    };
  });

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
      history: params.history.filter(
        (h) => h.deckId === params.onlyDeckId
      ),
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
      error: 'File bukan JSON yang valid atau rusak.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      error: 'Struktur file cadangan tidak dikenali.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'Versi skema cadangan tidak didukung atau tidak memiliki schemaVersion.',
    };
  }

  const rawDecks = Array.isArray(obj.decks) ? obj.decks : [];
  const normalizedDecks: StudyDeck[] = [];
  for (let i = 0; i < rawDecks.length; i++) {
    try {
      const rawItem = rawDecks[i] as Record<string, unknown>;
      const deckId = asNonEmptyString(rawItem?.id, `imported-deck-${Date.now()}-${i}`);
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
