import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import type { StudyDeck } from '@/data/quiz-data';
import { normalizeGeneratedDeck } from '@/lib/deck-store';
import {
  buildQuizGenerationPrompt,
  buildQuizSystemInstruction,
  clampQuestionCount,
  extractJsonPayload,
  sanitizeFocusMode,
  sanitizeOptionalInput,
  validateUploadedDocumentMeta,
  type QuizFocusMode,
} from '@/lib/deck-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_TEXT_CHARS = 220_000;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
const JOB_TTL_MS = 30 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 jam
const RATE_LIMIT_MAX_REQUESTS = 15; // Sedang untuk kelas: 15/jam/IP

function getCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin')?.trim() || '';
  if (!origin) return {};

  const allowedOriginEnv = (process.env.ALLOWED_ORIGIN || '').trim().replace(/\/$/, '');
  const isGithubPagesOrigin = /^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin);
  const isLocalDevOrigin =
    origin === 'http://localhost:3000' || origin === 'http://127.0.0.1:3000';

  if (
    isGithubPagesOrigin ||
    isLocalDevOrigin ||
    (allowedOriginEnv && origin === allowedOriginEnv)
  ) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Expose-Headers':
        'X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After',
      Vary: 'Origin',
    };
  }

  return { Vary: 'Origin' };
}

function jsonWithCors(
  req: NextRequest,
  body: unknown,
  options?: {
    status?: number;
    noStore?: boolean;
    extraHeaders?: Record<string, string>;
  }
) {
  const headers: Record<string, string> = {
    ...getCorsHeaders(req),
    ...(options?.noStore ? { 'Cache-Control': 'no-store' } : {}),
    ...(options?.extraHeaders ?? {}),
  };
  return NextResponse.json(body, {
    status: options?.status ?? 200,
    headers,
  });
}

export interface DeckGenerationJob {
  jobId: string;
  status: 'processing' | 'done' | 'error';
  step: number;
  message: string;
  deck?: StudyDeck;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

declare global {
  var __myquisGenerationJobs: Map<string, DeckGenerationJob> | undefined;
  var __myquisPreferFastModelUntil: number | undefined;
  var __myquisRateLimitStore: Map<string, number[]> | undefined;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local-client';
}

function consumeRateLimit(ip: string): {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
} {
  if (!globalThis.__myquisRateLimitStore) {
    globalThis.__myquisRateLimitStore = new Map<string, number[]>();
  }
  const store = globalThis.__myquisRateLimitStore;
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  // Periodic lightweight cleanup to keep memory bounded
  if (store.size > 500) {
    for (const [key, timestamps] of store.entries()) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        store.delete(key);
      } else {
        store.set(key, fresh);
      }
    }
  }

  const existing = (store.get(ip) ?? []).filter((t) => t > windowStart);
  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    store.set(ip, existing);
    return {
      allowed: false,
      limit: RATE_LIMIT_MAX_REQUESTS,
      remaining: 0,
      retryAfterSec,
    };
  }

  const next = [...existing, now];
  store.set(ip, next);
  return {
    allowed: true,
    limit: RATE_LIMIT_MAX_REQUESTS,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - next.length),
    retryAfterSec: 0,
  };
}

function getJobStore(): Map<string, DeckGenerationJob> {
  if (!globalThis.__myquisGenerationJobs) {
    globalThis.__myquisGenerationJobs = new Map<string, DeckGenerationJob>();
  }
  const now = Date.now();
  for (const [id, job] of globalThis.__myquisGenerationJobs.entries()) {
    if (now - job.updatedAt > JOB_TTL_MS) {
      globalThis.__myquisGenerationJobs.delete(id);
    }
  }
  return globalThis.__myquisGenerationJobs;
}

const deckResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    description: { type: Type.STRING },
    sourceLabel: { type: Type.STRING },
    referenceLabel: { type: Type.STRING },
    categories: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          code: { type: Type.STRING },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          chapterRef: { type: Type.STRING },
          description: { type: Type.STRING },
          accentColor: {
            type: Type.STRING,
            enum: ['emerald', 'sky', 'amber', 'violet', 'rose'],
          },
        },
        required: [
          'id',
          'code',
          'title',
          'subtitle',
          'chapterRef',
          'description',
          'accentColor',
        ],
      },
    },
    questions: {
      type: Type.ARRAY,
      description:
        'Daftar soal pilihan ganda beserta 5 opsi, kunci, referensi, dan analisis 3 langkah.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          categoryId: {
            type: Type.STRING,
            description: 'Harus cocok persis dengan salah satu id pada categories.',
          },
          isOfficialHots: { type: Type.BOOLEAN },
          cognitiveLabel: {
            type: Type.STRING,
            description: 'Label ranah kognitif singkat, misalnya Analisis Konsep · C4.',
          },
          difficulty: {
            type: Type.STRING,
            enum: ['Dasar', 'Menengah', 'HOTS C4-C6'],
          },
          prompt: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            description: 'Tepat 5 pilihan jawaban tanpa awalan huruf A./B./C./D./E.',
            items: { type: Type.STRING },
          },
          correctIndex: {
            type: Type.INTEGER,
            description: 'Indeks jawaban benar (0 sampai 4) yang tersebar merata.',
          },
          dalilRef: { type: Type.STRING },
          dalilText: { type: Type.STRING },
          explanation: { type: Type.STRING },
          analysisSteps: {
            type: Type.ARRAY,
            description: 'Tepat 3 langkah analisis sistematis.',
            items: { type: Type.STRING },
          },
        },
        required: [
          'id',
          'categoryId',
          'isOfficialHots',
          'cognitiveLabel',
          'difficulty',
          'prompt',
          'options',
          'correctIndex',
          'dalilRef',
          'dalilText',
          'explanation',
          'analysisSteps',
        ],
      },
    },
    studyModules: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          badgeLabel: { type: Type.STRING },
          title: { type: Type.STRING },
          kitabPages: { type: Type.STRING },
          summary: { type: Type.STRING },
          keyPoints: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: { type: Type.STRING },
                detail: { type: Type.STRING },
              },
              required: ['heading', 'detail'],
            },
          },
          dalilHighlight: {
            type: Type.OBJECT,
            properties: {
              source: { type: Type.STRING },
              quote: { type: Type.STRING },
              takeaway: { type: Type.STRING },
            },
            required: ['source', 'quote', 'takeaway'],
          },
        },
        required: [
          'id',
          'badgeLabel',
          'title',
          'kitabPages',
          'summary',
          'keyPoints',
          'dalilHighlight',
        ],
      },
    },
  },
  required: [
    'title',
    'subtitle',
    'description',
    'sourceLabel',
    'referenceLabel',
    'categories',
    'questions',
    'studyModules',
  ],
};

function isTransientUpstreamError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('500') ||
    lower.includes('internal') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('upstream_timeout') ||
    lower.includes('timeout') ||
    lower.includes('fetch failed')
  );
}

function isAuthOrFatalInputError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('password') ||
    lower.includes('encrypted')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Akses Gemini API ditolak atau GEMINI_API_KEY tidak valid. Periksa pengaturan kunci API di panel Secrets.',
    };
  }
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      message:
        'Layanan AI sedang mengalami lonjakan permintaan sementara. Tunggu beberapa detik lalu klik "Susun Bank Soal dari Dokumen" kembali.',
    };
  }
  if (
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate')
  ) {
    return {
      status: 429,
      message:
        'Batas pemakaian Gemini API sementara tercapai. Tunggu beberapa saat lalu coba unggah kembali.',
    };
  }
  if (
    lower.includes('400') ||
    lower.includes('invalid') ||
    lower.includes('unable to process')
  ) {
    return {
      status: 400,
      message:
        'Dokumen tidak dapat diproses oleh model AI. Pastikan file PDF tidak terenkripsi kata sandi dan berisi teks yang terbaca.',
    };
  }
  return {
    status: 500,
    message:
      'Terjadi kendala sementara saat menyusun bank soal dari dokumen. Silakan coba kembali beberapa saat lagi.',
  };
}

type GenerationPart =
  | { text: string }
  | { inlineData: { data: string; mimeType: string } };

async function executeDeckGeneration(params: {
  apiKey: string;
  parts: GenerationPart[];
  customTitle?: string;
  fileName: string;
  onProgress: (step: number, message: string) => void;
}): Promise<StudyDeck> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const systemInstruction = buildQuizSystemInstruction();

  type AttemptPlan = {
    model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
    useSchema: boolean;
    delayMs: number;
    timeoutMs: number;
    step: number;
    message: string;
  };

  const isStatelessServerless =
    process.env.VERCEL === '1' || process.env.NETLIFY === 'true';
  const preferFastModel =
    isStatelessServerless ||
    (typeof globalThis.__myquisPreferFastModelUntil === 'number' &&
      Date.now() < globalThis.__myquisPreferFastModelUntil);

  const fastAttempts: AttemptPlan[] = [
    {
      model: 'gemini-3.5-flash-lite',
      useSchema: true,
      delayMs: 0,
      timeoutMs: 45_000,
      step: 0,
      message: 'Membaca dokumen dan memetakan topik materi...',
    },
    {
      model: 'gemini-3.5-flash-lite',
      useSchema: true,
      delayMs: 1500,
      timeoutMs: 45_000,
      step: 1,
      message: 'Server AI sedang padat, mencoba koneksi ulang otomatis...',
    },
    {
      model: 'gemini-3.5-flash-lite',
      useSchema: true,
      delayMs: 3000,
      timeoutMs: 45_000,
      step: 1,
      message: 'Menyusun kategori, soal analitis, dan kunci jawaban...',
    },
    {
      model: 'gemini-3.5-flash-lite',
      useSchema: false,
      delayMs: 4000,
      timeoutMs: 45_000,
      step: 1,
      message: 'Menyusun bank soal dengan format JSON adaptif...',
    },
    {
      model: 'gemini-4-hydrogen',
      useSchema: true,
      delayMs: 2500,
      timeoutMs: 32_000,
      step: 1,
      message: 'Mencoba jalur AI cadangan untuk menyelesaikan bank soal...',
    },
    {
      model: 'gemini-3.5-flash-lite',
      useSchema: false,
      delayMs: 5000,
      timeoutMs: 45_000,
      step: 1,
      message: 'Melakukan percobaan pemulihan akhir...',
    },
  ];

  const primaryFirstAttempts: AttemptPlan[] = [
    {
      model: 'gemini-4-hydrogen',
      useSchema: true,
      delayMs: 0,
      timeoutMs: 28_000,
      step: 0,
      message: 'Membaca dokumen dan memetakan topik materi...',
    },
    ...fastAttempts.slice(0, 4).map((p, idx) => ({
      ...p,
      delayMs: idx === 0 ? 800 : p.delayMs,
      step: 1,
    })),
  ];

  const attemptPlans = preferFastModel ? fastAttempts : primaryFirstAttempts;

  const invokeModel = async (plan: AttemptPlan): Promise<string> => {
    const config =
      plan.model === 'gemini-4-hydrogen'
        ? {
            systemInstruction,
            responseMimeType: 'application/json',
            ...(plan.useSchema ? { responseSchema: deckResponseSchema } : {}),
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : {
            systemInstruction,
            responseMimeType: 'application/json',
            ...(plan.useSchema ? { responseSchema: deckResponseSchema } : {}),
          };

    const response = await withTimeout(
      ai.models.generateContent({
        model: plan.model,
        contents: [{ role: 'user', parts: params.parts }],
        config,
      }),
      plan.timeoutMs
    );

    return response.text ?? '';
  };

  let lastErr: unknown = null;

  for (const plan of attemptPlans) {
    if (plan.delayMs > 0) {
      await sleep(plan.delayMs);
    }
    params.onProgress(plan.step, plan.message);

    try {
      const rawText = await invokeModel(plan);
      if (!rawText.trim()) {
        lastErr = new Error('EMPTY_RESPONSE');
        continue;
      }

      const parsedJson = extractJsonPayload(rawText);
      params.onProgress(
        2,
        'Memvalidasi konsistensi kunci jawaban dan ringkasan materi...'
      );
      return normalizeGeneratedDeck(parsedJson, {
        overrideTitle: params.customTitle,
        sourceFileName: params.fileName,
      });
    } catch (err) {
      lastErr = err;
      if (plan.model === 'gemini-4-hydrogen' && isTransientUpstreamError(err)) {
        globalThis.__myquisPreferFastModelUntil = Date.now() + 2 * 60 * 1000;
      }
      if (isAuthOrFatalInputError(err)) {
        throw err;
      }
      const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const isSchemaOrParseError =
        !isTransientUpstreamError(err) &&
        (lower.includes('json') ||
          lower.includes('400') ||
          lower.includes('invalid') ||
          lower.includes('kategori') ||
          lower.includes('soal'));

      if (!isTransientUpstreamError(err) && !isSchemaOrParseError) {
        throw err;
      }
    }
  }

  if (lastErr) {
    throw lastErr;
  }

  throw new Error(
    'USER_FACING:Model AI belum berhasil menyusun bank soal. Silakan coba klik "Susun Bank Soal dari Dokumen" kembali.'
  );
}

async function runBackgroundJob(params: {
  jobId: string;
  apiKey: string;
  parts: GenerationPart[];
  customTitle?: string;
  fileName: string;
}) {
  const store = getJobStore();
  const updateJob = (patch: Partial<DeckGenerationJob>) => {
    const existing = store.get(params.jobId);
    if (!existing) return;
    store.set(params.jobId, {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    });
  };

  try {
    const deck = await executeDeckGeneration({
      apiKey: params.apiKey,
      parts: params.parts,
      customTitle: params.customTitle,
      fileName: params.fileName,
      onProgress: (step, message) => {
        updateJob({ step, message });
      },
    });
    updateJob({
      status: 'done',
      step: 2,
      message: 'Paket bank soal berhasil disusun.',
      deck,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const errorMessage = rawMsg.startsWith('USER_FACING:')
      ? rawMsg.slice('USER_FACING:'.length)
      : mapGeminiError(err).message;
    updateJob({
      status: 'error',
      error: errorMessage,
    });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req),
  });
}

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get('jobId')?.trim() || '';
  if (!jobId) {
    return jsonWithCors(
      req,
      { error: 'Parameter jobId wajib disertakan.' },
      { status: 400, noStore: true }
    );
  }

  const job = getJobStore().get(jobId);
  if (!job) {
    return jsonWithCors(
      req,
      {
        error:
          'Sesi pemrosesan dokumen tidak ditemukan atau server baru saja dimulai ulang. Silakan klik "Susun Bank Soal dari Dokumen" kembali.',
      },
      { status: 404, noStore: true }
    );
  }

  return jsonWithCors(
    req,
    {
      jobId: job.jobId,
      status: job.status,
      step: job.step,
      message: job.message,
      deck: job.deck,
      error: job.error,
    },
    { status: 200, noStore: true }
  );
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return jsonWithCors(
      req,
      {
        error:
          'GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan GEMINI_API_KEY melalui panel Secrets AI Studio terlebih dahulu.',
      },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonWithCors(
      req,
      {
        error:
          'Permintaan unggahan tidak terbaca (pastikan ukuran file di bawah 4 MB dan format .pdf, .txt, atau .md).',
      },
      { status: 400 }
    );
  }

  const fileEntry = formData.get('file');
  const rawTextEntry = formData.get('rawText');
  const pastedText =
    typeof rawTextEntry === 'string' ? rawTextEntry.trim() : '';

  if (!(fileEntry instanceof File) && pastedText.length === 0) {
    return jsonWithCors(
      req,
      {
        error:
          'Pilih file dokumen materi atau tempel teks catatan sebelum menyusun bank soal.',
      },
      { status: 400 }
    );
  }

  const customTitle = sanitizeOptionalInput(formData.get('title'));
  const referenceLabel = sanitizeOptionalInput(formData.get('referenceLabel'));
  const questionCount = clampQuestionCount(formData.get('questionCount'));
  const focus: QuizFocusMode = sanitizeFocusMode(formData.get('focus'));

  let existingCategories: { id: string; title: string }[] | undefined;
  const rawExistingCats = formData.get('existingCategories');
  if (typeof rawExistingCats === 'string' && rawExistingCats.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawExistingCats);
      if (Array.isArray(parsed)) {
        existingCategories = parsed
          .filter(
            (c): c is { id: string; title: string } =>
              Boolean(
                c &&
                  typeof c === 'object' &&
                  typeof c.id === 'string' &&
                  typeof c.title === 'string' &&
                  c.id.trim().length > 0 &&
                  c.title.trim().length > 0
              )
          )
          .slice(0, 20)
          .map((c) => ({ id: c.id.trim(), title: c.title.trim() }));
      }
    } catch {
      // Ignore malformed existingCategories hint
    }
  }

  const parts: GenerationPart[] = [];
  let sourceFileName = 'Catatan Tempel Mandiri';

  if (fileEntry instanceof File) {
    const rawBuffer = Buffer.from(await fileEntry.arrayBuffer());
    const headerAscii = rawBuffer.subarray(0, 1024).toString('ascii');
    const looksLikePdfBytes = headerAscii.includes('%PDF-');

    let validation = validateUploadedDocumentMeta({
      name: fileEntry.name,
      size: rawBuffer.length || fileEntry.size,
      type: fileEntry.type,
    });

    if (
      !validation.ok &&
      looksLikePdfBytes &&
      rawBuffer.length > 0 &&
      rawBuffer.length <= MAX_UPLOAD_BYTES
    ) {
      const cleanName = fileEntry.name.trim() || 'dokumen-materi.pdf';
      validation = {
        ok: true,
        meta: {
          kind: 'pdf',
          mimeType: 'application/pdf',
          fileName: cleanName.toLowerCase().endsWith('.pdf')
            ? cleanName
            : `${cleanName}.pdf`,
        },
      };
    }

    if (!validation.ok) {
      return jsonWithCors(req, { error: validation.error }, { status: 400 });
    }

    if (validation.meta.kind === 'pdf' && !looksLikePdfBytes) {
      return jsonWithCors(
        req,
        {
          error:
            'Isi file tidak dikenali sebagai PDF yang valid. Pastikan file tidak rusak atau coba simpan ulang sebagai PDF.',
        },
        { status: 400 }
      );
    }

    sourceFileName = validation.meta.fileName;
    const promptText = buildQuizGenerationPrompt({
      fileName: sourceFileName,
      customTitle,
      questionCount,
      focus,
      referenceLabel,
      existingCategories,
    });

    if (validation.meta.kind === 'pdf') {
      parts.push({
        inlineData: {
          data: rawBuffer.toString('base64'),
          mimeType: 'application/pdf',
        },
      });
      parts.push({ text: promptText });
    } else {
      const rawText = rawBuffer.toString('utf8').trim();
      if (rawText.length < 40) {
        return jsonWithCors(
          req,
          {
            error:
              'Isi teks dokumen terlalu singkat (kurang dari 40 karakter) untuk disusun menjadi paket soal.',
          },
          { status: 400 }
        );
      }
      const clippedText =
        rawText.length > MAX_TEXT_CHARS
          ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n\n[Catatan: Dokumen dipotong sebagian karena ukuran sangat panjang.]`
          : rawText;

      parts.push({
        text: `${promptText}\n\n=== ISI DOKUMEN (${sourceFileName}) ===\n${clippedText}`,
      });
    }
  } else {
    if (pastedText.length < 40) {
      return jsonWithCors(
        req,
        {
          error:
            'Teks catatan terlalu singkat (minimal 40 karakter) agar AI dapat menyusun soal yang bermutu.',
        },
        { status: 400 }
      );
    }
    const textBytes = Buffer.byteLength(pastedText, 'utf8');
    if (textBytes > MAX_UPLOAD_BYTES) {
      return jsonWithCors(
        req,
        {
          error:
            'Teks yang ditempel melebihi batas aman 4 MB. Potong menjadi beberapa bagian lalu gabungkan ke paket yang sama.',
        },
        { status: 400 }
      );
    }

    sourceFileName = customTitle
      ? `${customTitle}.txt`
      : 'Catatan Tempel Mandiri';
    const promptText = buildQuizGenerationPrompt({
      fileName: sourceFileName,
      customTitle,
      questionCount,
      focus,
      referenceLabel,
      existingCategories,
    });
    const clippedText =
      pastedText.length > MAX_TEXT_CHARS
        ? `${pastedText.slice(0, MAX_TEXT_CHARS)}\n\n[Catatan: Teks dipotong sebagian karena ukuran sangat panjang.]`
        : pastedText;

    parts.push({
      text: `${promptText}\n\n=== CATATAN MATERI ===\n${clippedText}`,
    });
  }

  // Enforce public API rate limit (15 requests / hour / IP) after input validation
  const rateLimit = consumeRateLimit(getClientIp(req));
  const rateHeaders: Record<string, string> = {
    'X-RateLimit-Limit': String(rateLimit.limit),
    'X-RateLimit-Remaining': String(rateLimit.remaining),
  };
  if (!rateLimit.allowed) {
    const waitMinutes = Math.max(1, Math.ceil(rateLimit.retryAfterSec / 60));
    return jsonWithCors(
      req,
      {
        error: `Batas kuota pembuatan soal AI tercapai (${rateLimit.limit} kali per jam). Coba kembali dalam sekitar ${waitMinutes} menit, atau susun soal lewat Mode Manual.`,
      },
      {
        status: 429,
        noStore: true,
        extraHeaders: {
          ...rateHeaders,
          'Retry-After': String(rateLimit.retryAfterSec),
        },
      }
    );
  }

  // Default async job mode on persistent Node servers;
  // automatically use sync JSON on stateless serverless functions (Vercel/Netlify).
  const isServerlessStateless =
    process.env.VERCEL === '1' || process.env.NETLIFY === 'true';
  const jobMode = isServerlessStateless
    ? 'sync'
    : String(formData.get('mode') ?? 'job').toLowerCase();
  if (jobMode !== 'sync') {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const now = Date.now();
    const initialMessage = 'Mengirim materi dan memetakan topik utama...';

    getJobStore().set(jobId, {
      jobId,
      status: 'processing',
      step: 0,
      message: initialMessage,
      createdAt: now,
      updatedAt: now,
    });

    void runBackgroundJob({
      jobId,
      apiKey,
      parts,
      customTitle,
      fileName: sourceFileName,
    });

    return jsonWithCors(
      req,
      {
        jobId,
        status: 'processing',
        step: 0,
        message: initialMessage,
      },
      { status: 202, noStore: true, extraHeaders: rateHeaders }
    );
  }

  // Sync JSON response (Vercel / Netlify)
  try {
    const deck = await executeDeckGeneration({
      apiKey,
      parts,
      customTitle,
      fileName: sourceFileName,
      onProgress: () => {},
    });
    return jsonWithCors(
      req,
      { deck },
      { status: 200, noStore: true, extraHeaders: rateHeaders }
    );
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.startsWith('USER_FACING:')) {
      return jsonWithCors(
        req,
        { error: rawMsg.slice('USER_FACING:'.length) },
        { status: 500, extraHeaders: rateHeaders }
      );
    }
    const mapped = mapGeminiError(err);
    return jsonWithCors(
      req,
      { error: mapped.message },
      { status: mapped.status, extraHeaders: rateHeaders }
    );
  }
}
