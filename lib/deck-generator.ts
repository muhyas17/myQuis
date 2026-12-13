export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md'] as const;

export type QuizFocusMode = 'mixed' | 'conceptual' | 'hots';

export interface ValidatedUploadMeta {
  kind: 'pdf' | 'text';
  mimeType: 'application/pdf' | 'text/plain';
  fileName: string;
}

export function validateUploadedDocumentMeta(params: {
  name: string;
  size: number;
  type?: string;
}):
  | { ok: true; meta: ValidatedUploadMeta }
  | { ok: false; error: string } {
  const cleanName = params.name.trim();
  const lower = cleanName.toLowerCase();

  if (!cleanName) {
    return {
      ok: false,
      error: 'Nama file dokumen tidak valid.',
    };
  }

  if (params.size <= 0) {
    return {
      ok: false,
      error: 'File yang diunggah kosong. Pilih dokumen materi yang berisi teks.',
    };
  }

  if (params.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: 'Ukuran file melebihi batas maksimum 15 MB. Silakan unggah dokumen yang lebih ringkas.',
    };
  }

  const isPdf =
    lower.endsWith('.pdf') || params.type === 'application/pdf';
  const isTxt =
    lower.endsWith('.txt') || params.type === 'text/plain';
  const isMd =
    lower.endsWith('.md') ||
    params.type === 'text/markdown' ||
    params.type === 'text/x-markdown';

  if (isPdf) {
    return {
      ok: true,
      meta: {
        kind: 'pdf',
        mimeType: 'application/pdf',
        fileName: cleanName,
      },
    };
  }

  if (isTxt || isMd) {
    return {
      ok: true,
      meta: {
        kind: 'text',
        mimeType: 'text/plain',
        fileName: cleanName,
      },
    };
  }

  return {
    ok: false,
    error: 'Format file belum didukung. Gunakan dokumen .pdf, .txt, atau .md.',
  };
}

export function clampQuestionCount(raw: unknown): number {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string'
        ? Number.parseInt(raw, 10)
        : 15;
  if (!Number.isFinite(num)) return 15;
  return Math.max(5, Math.min(25, Math.round(num)));
}

export function sanitizeFocusMode(raw: unknown): QuizFocusMode {
  if (raw === 'conceptual' || raw === 'hots' || raw === 'mixed') {
    return raw;
  }
  return 'mixed';
}

export function sanitizeOptionalInput(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !/[a-zA-Z0-9\u00C0-\u024F]/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function extractJsonPayload(rawText: string): unknown {
  const trimmed = rawText.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    const firstBrace = withoutFence.indexOf('{');
    const lastBrace = withoutFence.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(withoutFence.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('JSON tidak valid');
  }
}

export function buildQuizSystemInstruction(): string {
  return [
    'Anda adalah myQuis AI — Arsitek Kurikulum dan Perancang Asesmen Pendidikan berbahasa Indonesia tingkat ahli.',
    'Tugas utama Anda adalah membaca dokumen sumber secara menyeluruh, memetakan struktur bab atau topik yang koheren, lalu menyusun bank soal pilihan ganda berkualitas tinggi beserta pembahasan 3 langkah dan ringkasan belajar yang akurat.',
    'Prinsip Mutlak Kualitas Soal:',
    '1. Fakta Terikat Sumber: Semua konsep, definisi, angka, rumus, istilah, dan kutipan WAJIB bersumber dari dokumen terlampir. Jangan mengarang materi di luar dokumen.',
    '2. Pengecoh Setara & Logis: Setiap soal wajib punya 5 opsi jawaban yang seimbang panjang kalimat, struktur tata bahasa, dan tingkat spesifisitasnya. Hindari opsi "Semua jawaban benar/salah" atau pengecoh yang konyol.',
    '3. Verifikasi Indeks Kunci: Pastikan options[correctIndex] 100% selaras dengan explanation dan dalilText, serta sebarkan nilai correctIndex secara merata di seluruh indeks 0, 1, 2, 3, dan 4.',
    '4. Bahasa Akademis Jelas: Gunakan bahasa Indonesia baku yang komunikatif, presisi, bebas dari awalan huruf opsi ("A.", "B."), dan langsung siap pakai untuk pelajar/mahasiswa.',
  ].join('\n');
}

export function buildQuizGenerationPrompt(params: {
  fileName: string;
  customTitle?: string;
  questionCount: number;
  focus: QuizFocusMode;
  referenceLabel?: string;
}): string {
  const focusInstruction =
    params.focus === 'conceptual'
      ? 'Prioritaskan soal penguasaan konsep inti, definisi presisi, klasifikasi, hubungan sebab-akibat, dan prinsip fundamental (proporsi utama Dasar & Menengah).'
      : params.focus === 'hots'
        ? 'Prioritaskan soal penalaran tingkat tinggi HOTS (C4–C6): analisis skenario kasus nyata, evaluasi keputusan, perbandingan dua konsep/teori, dan pemecahan masalah terapan.'
        : 'Seimbangkan komposisi kognitif secara cerdas: ~35% Dasar (pemahaman konsep inti), ~35% Menengah (aplikasi & keterkaitan antarkonsep), dan ~30% HOTS C4–C6 (analisis kasus & evaluasi kritis).';

  const titleHint = params.customTitle?.trim()
    ? `Judul utama paket materi WAJIB mengikuti permintaan pengguna: "${params.customTitle.trim()}".`
    : `Susun judul utama paket yang profesional, ringkas, dan mencerminkan topik utama dokumen "${params.fileName}".`;

  const refLabelHint = params.referenceLabel?.trim()
    ? `Gunakan "${params.referenceLabel.trim()}" sebagai nilai "referenceLabel".`
    : 'Tentukan "referenceLabel" singkat (2–4 kata) yang paling sesuai dengan disiplin ilmu dokumen (mis. "Dasar Teori & Rumus", "Pasal & Kaidah Hukum", "Dalil & Kaidah", "Kaidah & Konsep", atau "Referensi & Konsep").';

  return `Analisis dokumen "${params.fileName}" secara mendalam dan susun 1 paket Bank Materi & Bank Soal lengkap sesuai skema JSON.

SPECIFIKASI PENYUSUNAN:
1. Metadata Paket:
   - ${titleHint}
   - ${refLabelHint}
   - "subtitle": ringkasan 1 baris berisi topik cakupan & bagian dokumen.
   - "description": 1–2 kalimat menarik dan informatif tentang kompetensi yang diuji pada paket ini.
   - "sourceLabel": nama buku, modul, atau judul ringkas sumber dokumen.

2. Pemetaan Kategori Tematik ("categories"):
   - Bagi isi dokumen menjadi 2 hingga 4 kategori tematik yang logis dan tidak tumpang tindih.
   - Gunakan "id" slug unik huruf kecil tanpa spasi (mis. "bab-1-konsep-dasar").
   - Isi "code" ("Bab 1" / "Topik 1"), "title", "subtitle", "chapterRef" (rujukan halaman/bagian aktual di dokumen), "description", dan "accentColor".

3. Bank Soal Pilihan Ganda ("questions" — TEPAT ${params.questionCount} butir):
   - Distribusikan jumlah soal secara proporsional ke seluruh "categories" dan pastikan "categoryId" cocok persis dengan salah satu "id" kategori.
   - ${focusInstruction}
   - Hindari pengulangan soal yang menguji fakta yang sama persis.
   - "cognitiveLabel": label singkat ranah kognitif (mis. "Analisis Konsep · C4", "Aplikasi Prinsip · C3", "Evaluasi Kasus · C5").
   - "difficulty": HANYA boleh "Dasar", "Menengah", atau "HOTS C4-C6".
   - Tandai sekitar 30%–40% soal paling menantang dengan "isOfficialHots": true.
   - "options": array berisi TEPAT 5 string pilihan jawaban yang jelas, homogen panjangnya, dan TIDAK memakai awalan "A.", "B.", "1.", dll.
   - "correctIndex": integer 0..4 yang merujuk tepat pada jawaban benar. WAJIB divariasi merata di 0, 1, 2, 3, dan 4.
   - "dalilRef": lokasi spesifik di dokumen (mis. "Bab II · Hal. 14" atau "Bagian Prinsip Kerja").
   - "dalilText": kutipan/rumusan kaidah kunci dari dokumen (1–2 kalimat tajam).
   - "explanation": alasan lengkap mengapa jawaban tersebut benar dan mengapa pengecoh utama keliru (2 kalimat padat).
   - "analysisSteps": tepat 3 langkah sistematis (1. Identifikasi petunjuk soal, 2. Kaitkan dengan konsep dokumen, 3. Eliminasi pengecoh & simpulkan).

4. Ringkasan Materi Terstruktur ("studyModules"):
   - Buat 1 modul belajar untuk setiap kategori (urutan sejajar dengan "categories").
   - Setiap modul berisi "summary" (2 kalimat intisari), "keyPoints" (3 poin konsep kunci dengan heading & detail konkret), dan "dalilHighlight" ("source", "quote", "takeaway").

Pastikan keluaran HANYA JSON valid sesuai skema.`;
}
