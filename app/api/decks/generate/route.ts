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
export const maxDuration = 120;

const MAX_TEXT_CHARS = 220_000;
const JOB_TTL_MS = 30 * 60 * 1000;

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
      Vary: 'Origin',
    };
  }

  return { Vary: 'Origin' };
}

function jsonWithCors(
  req: NextRequest,
  body: unknown,
  options?: { status?: number; noStore?: boolean }
) {
  const headers: Record<string, string> = {
    ...getCorsHeaders(req),
    ...(options?.noStore ? { 'Cache-Control': 'no-store' } : {}),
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
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  const invokeModelStream = async (
    modelName: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'
  ) => {
    const baseConfig = {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: deckResponseSchema,
    };
    const streamResp = await ai.models.generateContentStream({
      model: modelName,
      contents: [{ role: 'user', parts: params.parts }],
      config:
        modelName === 'gemini-4-hydrogen'
          ? {
              ...baseConfig,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            }
          : baseConfig,
    });

    let accumulated = '';
    let sentWritingProgress = false;

    for await (const chunk of streamResp) {
      const piece = chunk.text ?? '';
      if (piece) {
        accumulated += piece;
        if (!sentWritingProgress) {
          sentWritingProgress = true;
          params.onProgress(
            1,
            'Menyusun kategori, soal analitis, pengecoh logis, dan kunci jawaban...'
          );
        }
      }
    }
    return accumulated;
  };

  const runGenerationPass = async () => {
    try {
      return await invokeModelStream('gemini-4-hydrogen');
    } catch (firstErr) {
      if (!isTransientUpstreamError(firstErr)) throw firstErr;
      params.onProgress(
        0,
        'Server AI sedang padat, mencoba koneksi ulang otomatis...'
      );
      await sleep(1500);
      try {
        return await invokeModelStream('gemini-4-hydrogen');
      } catch (secondErr) {
        if (!isTransientUpstreamError(secondErr)) throw secondErr;
        params.onProgress(
          1,
          'Mengalihkan ke jalur AI cadangan agar penyusunan tetap berjalan...'
        );
        await sleep(800);
        return await invokeModelStream('gemini-3.5-flash-lite');
      }
    }
  };

  let accumulated = await runGenerationPass();
  let parsedJson: unknown = null;

  try {
    if (!accumulated.trim()) {
      throw new Error('EMPTY_RESPONSE');
    }
    parsedJson = extractJsonPayload(accumulated);
  } catch {
    params.onProgress(
      1,
      'Memeriksa ulang kelengkapan struktur soal dan menyempurnakan JSON...'
    );
    accumulated = await runGenerationPass();
    if (!accumulated.trim()) {
      throw new Error(
        'USER_FACING:Model AI mengembalikan respons kosong. Coba unggah ulang atau pilih jumlah soal 10.'
      );
    }
    try {
      parsedJson = extractJsonPayload(accumulated);
    } catch {
      throw new Error(
        'USER_FACING:Hasil JSON dari AI terpotong atau tidak terbaca. Coba pilih jumlah soal 10 atau unggah dokumen yang lebih ringkas.'
      );
    }
  }

  params.onProgress(
    2,
    'Memvalidasi konsistensi kunci jawaban dan ringkasan materi...'
  );

  return normalizeGeneratedDeck(parsedJson, {
    overrideTitle: params.customTitle,
    sourceFileName: params.fileName,
  });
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
          'Permintaan unggahan tidak terbaca (pastikan ukuran file di bawah 15 MB dan format .pdf, .txt, atau .md).',
      },
      { status: 400 }
    );
  }

  const fileEntry = formData.get('file');
  if (!(fileEntry instanceof File)) {
    return jsonWithCors(
      req,
      {
        error: 'File dokumen wajib dipilih sebelum membuat paket kuis.',
      },
      { status: 400 }
    );
  }

  const validation = validateUploadedDocumentMeta({
    name: fileEntry.name,
    size: fileEntry.size,
    type: fileEntry.type,
  });

  if (!validation.ok) {
    return jsonWithCors(req, { error: validation.error }, { status: 400 });
  }

  const customTitle = sanitizeOptionalInput(formData.get('title'));
  const referenceLabel = sanitizeOptionalInput(formData.get('referenceLabel'));
  const questionCount = clampQuestionCount(formData.get('questionCount'));
  const focus: QuizFocusMode = sanitizeFocusMode(formData.get('focus'));

  const promptText = buildQuizGenerationPrompt({
    fileName: validation.meta.fileName,
    customTitle,
    questionCount,
    focus,
    referenceLabel,
  });

  const parts: GenerationPart[] = [];

  if (validation.meta.kind === 'pdf') {
    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    parts.push({
      inlineData: {
        data: buffer.toString('base64'),
        mimeType: 'application/pdf',
      },
    });
    parts.push({ text: promptText });
  } else {
    const rawText = (await fileEntry.text()).trim();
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
      text: `${promptText}\n\n=== ISI DOKUMEN (${validation.meta.fileName}) ===\n${clippedText}`,
    });
  }

  // Default async job mode on persistent Node servers (Cloud Run/AI Studio/Railway/Render);
  // automatically use sync JSON on stateless serverless functions (Vercel/Netlify) where background jobs don't share memory across requests.
  const isServerlessStateless =
    process.env.VERCEL === '1' || process.env.NETLIFY === 'true';
  const jobMode = isServerlessStateless
    ? 'sync'
    : String(formData.get('mode') ?? 'job').toLowerCase();
  if (jobMode !== 'sync') {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const now = Date.now();
    const initialMessage = 'Mengirim dokumen dan memetakan topik materi...';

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
      fileName: validation.meta.fileName,
    });

    return jsonWithCors(
      req,
      {
        jobId,
        status: 'processing',
        step: 0,
        message: initialMessage,
      },
      { status: 202, noStore: true }
    );
  }

  // Optional sync JSON fallback (without forbidden HTTP/2 Connection headers)
  try {
    const deck = await executeDeckGeneration({
      apiKey,
      parts,
      customTitle,
      fileName: validation.meta.fileName,
      onProgress: () => {},
    });
    return jsonWithCors(req, { deck }, { status: 200, noStore: true });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.startsWith('USER_FACING:')) {
      return jsonWithCors(
        req,
        { error: rawMsg.slice('USER_FACING:'.length) },
        { status: 500 }
      );
    }
    const mapped = mapGeminiError(err);
    return jsonWithCors(req, { error: mapped.message }, { status: mapped.status });
  }
}
