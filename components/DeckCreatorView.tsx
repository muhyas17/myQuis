'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FilePlus2,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DifficultyLevel, StudyDeck } from '../data/quiz-data';
import type { QuizFocusMode } from '../lib/deck-generator';
import { createBlankManualDeck, createBlankQuestion } from '../lib/deck-store';

interface DeckCreatorViewProps {
  initialDeck?: StudyDeck | null;
  startManual?: boolean;
  onSaveDeck: (deck: StudyDeck, isEdit: boolean) => void;
  onCancel: () => void;
}

const STAGE_LABELS = [
  'Membaca dokumen dan memetakan topik utama...',
  'Menyusun kategori bab serta soal HOTS & pengecoh...',
  'Menyiapkan referensi konsep dan ringkasan materi...',
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];
const DIFFICULTIES: DifficultyLevel[] = ['Dasar', 'Menengah', 'HOTS C4-C6'];
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(
  /\/$/,
  ''
);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sleepClient(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function cloneDeck(deck: StudyDeck): StudyDeck {
  return {
    ...deck,
    categories: deck.categories.map((c) => ({ ...c })),
    questions: deck.questions.map((q) => ({
      ...q,
      options: [...q.options],
      analysisSteps: [...q.analysisSteps],
    })),
    studyModules: deck.studyModules.map((m) => ({
      ...m,
      keyPoints: m.keyPoints.map((kp) => ({ ...kp })),
      dalilHighlight: { ...m.dalilHighlight },
    })),
  };
}

export function DeckCreatorView({
  initialDeck = null,
  startManual = false,
  onSaveDeck,
  onCancel,
}: DeckCreatorViewProps) {
  const isEditing = Boolean(initialDeck);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [referenceLabel, setReferenceLabel] = useState('');
  const [questionCount, setQuestionCount] = useState<number>(15);
  const [focus, setFocus] = useState<QuizFocusMode>('mixed');

  const [isGenerating, setIsGenerating] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [stageMessage, setStageMessage] = useState(STAGE_LABELS[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [initialManualDeck] = useState<StudyDeck | null>(() =>
    !initialDeck && startManual
      ? createBlankManualDeck('Paket Materi Manual Baru')
      : null
  );

  const [draftDeck, setDraftDeck] = useState<StudyDeck | null>(() => {
    if (initialDeck) return cloneDeck(initialDeck);
    if (initialManualDeck) return initialManualDeck;
    return null;
  });
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    () => {
      if (initialDeck) return initialDeck.questions[0]?.id ?? null;
      if (initialManualDeck) return initialManualDeck.questions[0]?.id ?? null;
      return null;
    }
  );

  const [isStaticPagesOnly, setIsStaticPagesOnly] = useState(false);

  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    const hostTimer = window.setTimeout(() => {
      if (
        typeof window !== 'undefined' &&
        window.location.hostname.endsWith('github.io') &&
        !API_BASE_URL
      ) {
        setIsStaticPagesOnly(true);
      }
    }, 0);
    return () => {
      window.clearTimeout(hostTimer);
      unmountedRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev < 2 ? prev + 1 : prev));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const handleFileChosen = async (file: File | null) => {
    setErrorMsg(null);
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isValidExt =
      lower.endsWith('.pdf') || lower.endsWith('.txt') || lower.endsWith('.md');
    if (!isValidExt) {
      setErrorMsg(
        'Format file belum didukung. Pilih file berformat .pdf, .txt, atau .md.'
      );
      return;
    }
    if (file.size === 0) {
      setErrorMsg('File yang dipilih kosong (0 byte). Pilih file dokumen yang berisi materi.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran file melebihi batas maksimal 15 MB.');
      return;
    }

    // Clone file bytes into memory immediately so Android/iOS content:// pickers never invalidate the File handle before upload
    try {
      const buffer = await file.arrayBuffer();
      if (unmountedRef.current) return;
      const inferredMime =
        file.type ||
        (lower.endsWith('.pdf') ? 'application/pdf' : 'text/plain');
      const stableFile = new File([buffer], file.name, {
        type: inferredMime,
        lastModified: file.lastModified,
      });
      setSelectedFile(stableFile);
    } catch {
      setErrorMsg(
        'Browser gagal membaca file dari perangkat. Coba pindahkan file ke penyimpanan lokal perangkat lalu pilih kembali.'
      );
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFileChosen(file);
  };

  const handleStartManualDeck = () => {
    setErrorMsg(null);
    const manual = createBlankManualDeck(
      customTitle.trim() || 'Paket Materi Manual Baru'
    );
    if (referenceLabel.trim() && referenceLabel.trim() !== '-') {
      manual.referenceLabel = referenceLabel.trim();
    }
    setDraftDeck(manual);
    setExpandedQuestionId(manual.questions[0]?.id ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedFile) {
      setErrorMsg(
        'Silakan pilih file materi (.pdf, .txt, atau .md) terlebih dahulu sebelum membuat kuis.'
      );
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg(
        'Perangkat Anda sedang offline. Aktifkan koneksi internet lalu coba kembali.'
      );
      return;
    }

    const isMissingStaticBackend =
      isStaticPagesOnly ||
      (typeof window !== 'undefined' &&
        window.location.hostname.endsWith('github.io') &&
        !API_BASE_URL);

    if (isMissingStaticBackend) {
      setErrorMsg(
        'Mode GitHub Pages hanya menyajikan web statis tanpa server AI lokal. Gunakan "Buat Paket Manual (Tanpa Dokumen)" di bawah untuk menyusun soal langsung, atau hubungkan URL backend aktif melalui variabel NEXT_PUBLIC_API_BASE_URL saat build.'
      );
      return;
    }

    setIsGenerating(true);
    setStageIndex(0);
    setStageMessage('Mengunggah dokumen ke server myQuis...');

    const buildFormData = () => {
      const body = new FormData();
      body.append('file', selectedFile, selectedFile.name);
      body.append('mode', 'job');
      if (customTitle.trim()) {
        body.append('title', customTitle.trim());
      }
      if (referenceLabel.trim()) {
        body.append('referenceLabel', referenceLabel.trim());
      }
      body.append('questionCount', String(questionCount));
      body.append('focus', focus);
      return body;
    };

    try {
      // 1. Submit upload job (with 1 automatic retry for mobile network blips)
      let startRes: Response | null = null;
      let lastUploadErr: unknown = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const candidate = await fetchWithTimeout(
            `${API_BASE_URL}/api/decks/generate`,
            {
              method: 'POST',
              body: buildFormData(),
            },
            125_000
          );
          if (
            attempt === 0 &&
            (candidate.status === 502 ||
              candidate.status === 503 ||
              candidate.status === 504)
          ) {
            await sleepClient(1200);
            continue;
          }
          startRes = candidate;
          break;
        } catch (err) {
          lastUploadErr = err;
          if (attempt === 0 && !unmountedRef.current) {
            setStageMessage('Mencoba ulang pengunggahan dokumen ke server...');
            await sleepClient(1200);
            continue;
          }
        }
      }

      if (unmountedRef.current) return;

      if (!startRes) {
        const isAbort =
          lastUploadErr instanceof DOMException &&
          lastUploadErr.name === 'AbortError';
        setErrorMsg(
          isAbort
            ? 'Pengunggahan file ke server melewati batas waktu. Pastikan koneksi internet stabil atau gunakan PDF berukuran lebih kecil.'
            : 'Gagal mengirim file ke server myQuis. Pastikan koneksi internet stabil lalu coba unggah kembali.'
        );
        return;
      }

      const contentType = startRes.headers.get('content-type') || '';

      if (!startRes.ok) {
        if (contentType.includes('application/json')) {
          const payload = (await startRes.json().catch(() => null)) as {
            error?: string;
          } | null;
          setErrorMsg(
            payload?.error ||
              `Server menolak permintaan (HTTP ${startRes.status}). Silakan periksa file dan coba kembali.`
          );
        } else if (startRes.status === 413) {
          setErrorMsg(
            'Ukuran dokumen melebihi batas unggahan server (HTTP 413). Kompres PDF atau unggah file di bawah 8 MB.'
          );
        } else if (startRes.status === 504 || startRes.status === 502) {
          setErrorMsg(
            `Gateway server sedang sibuk (HTTP ${startRes.status}). Tunggu beberapa detik lalu coba kembali.`
          );
        } else {
          setErrorMsg(
            `Server mengembalikan galat HTTP ${startRes.status}. Silakan coba beberapa saat lagi.`
          );
        }
        return;
      }

      const startPayload = (await startRes.json().catch(() => null)) as {
        jobId?: string;
        status?: string;
        step?: number;
        message?: string;
        deck?: StudyDeck;
        error?: string;
      } | null;

      if (!startPayload) {
        setErrorMsg('Respons server tidak valid saat memulai pemrosesan dokumen.');
        return;
      }

      if (startPayload.deck) {
        setDraftDeck(startPayload.deck);
        setExpandedQuestionId(startPayload.deck.questions[0]?.id ?? null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const jobId = startPayload.jobId;
      if (!jobId) {
        setErrorMsg(
          startPayload.error ||
            'Server tidak mengembalikan ID antrean pemrosesan dokumen.'
        );
        return;
      }

      if (typeof startPayload.step === 'number') {
        setStageIndex(startPayload.step);
      }
      if (startPayload.message) {
        setStageMessage(startPayload.message);
      }

      // 2. Resilient short JSON polling (survives mobile backgrounding, nginx, and HTTP/2 proxies cleanly)
      const startedAt = Date.now();
      const maxWaitMs = 180_000;
      let consecutiveErrors = 0;

      while (!unmountedRef.current) {
        if (Date.now() - startedAt > maxWaitMs) {
          setErrorMsg(
            'Penyusunan soal memakan waktu terlalu lama (lebih dari 3 menit). Coba pilih jumlah 10 Soal atau dokumen yang lebih ringkas.'
          );
          return;
        }

        await sleepClient(1200);
        if (unmountedRef.current) return;

        let pollRes: Response;
        try {
          pollRes = await fetchWithTimeout(
            `${API_BASE_URL}/api/decks/generate?jobId=${encodeURIComponent(jobId)}`,
            { method: 'GET', cache: 'no-store' },
            15_000
          );
        } catch {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 6) {
            setErrorMsg(
              'Koneksi jaringan terputus berulang kali saat menunggu hasil AI. Periksa internet Anda lalu coba unggah kembali.'
            );
            return;
          }
          continue;
        }

        if (pollRes.status === 502 || pollRes.status === 503 || pollRes.status === 504) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 6) {
            setErrorMsg(
              `Server tidak merespons setelah beberapa percobaan (HTTP ${pollRes.status}). Silakan coba kembali.`
            );
            return;
          }
          continue;
        }

        const pollPayload = (await pollRes.json().catch(() => null)) as {
          status?: 'processing' | 'done' | 'error';
          step?: number;
          message?: string;
          deck?: StudyDeck;
          error?: string;
        } | null;

        if (pollRes.status === 404) {
          setErrorMsg(
            pollPayload?.error ||
              'Sesi pemrosesan tidak ditemukan atau server baru saja dimulai ulang. Silakan coba kembali.'
          );
          return;
        }

        if (!pollRes.ok || !pollPayload) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 6) {
            setErrorMsg(
              pollPayload?.error ||
                `Gagal memeriksa status pemrosesan (HTTP ${pollRes.status}).`
            );
            return;
          }
          continue;
        }

        consecutiveErrors = 0;

        if (typeof pollPayload.step === 'number') {
          setStageIndex(pollPayload.step);
        }
        if (pollPayload.message) {
          setStageMessage(pollPayload.message);
        }

        if (pollPayload.status === 'error') {
          setErrorMsg(
            pollPayload.error ||
              'Terjadi kendala saat AI menyusun bank soal dari dokumen.'
          );
          return;
        }

        if (pollPayload.status === 'done' && pollPayload.deck) {
          const finalDeck = pollPayload.deck;
          setDraftDeck(finalDeck);
          setExpandedQuestionId(finalDeck.questions[0]?.id ?? null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }
    } catch {
      if (!unmountedRef.current) {
        setErrorMsg(
          'Terjadi gangguan jaringan saat mengunggah dokumen. Pastikan koneksi internet stabil dan coba ulang.'
        );
      }
    } finally {
      if (!unmountedRef.current) {
        setIsGenerating(false);
      }
    }
  };

  const handleUpdateCategoryTitle = (catId: string, title: string) => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === catId ? { ...c, title } : c
        ),
      };
    });
  };

  const handleAddQuestion = () => {
    if (!draftDeck) return;
    const defaultCat = draftDeck.categories[0]?.id ?? 'topik-1';
    const nextQ = createBlankQuestion({
      deckId: draftDeck.id,
      categoryId: defaultCat,
      index: draftDeck.questions.length + 1,
    });
    const nextQuestions = [...draftDeck.questions, nextQ];
    setDraftDeck({
      ...draftDeck,
      questions: nextQuestions,
      subtitle: `${draftDeck.categories.length} Kategori · ${nextQuestions.length} Soal`,
    });
    setExpandedQuestionId(nextQ.id);
  };

  const handleUpdateQuestion = (
    questionId: string,
    patch: Partial<StudyDeck['questions'][number]>
  ) => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === questionId ? { ...q, ...patch } : q
        ),
      };
    });
  };

  const handleDeleteQuestion = (questionId: string) => {
    setDraftDeck((prev) => {
      if (!prev || prev.questions.length <= 1) return prev;
      const nextQuestions = prev.questions.filter((q) => q.id !== questionId);
      return {
        ...prev,
        questions: nextQuestions,
        subtitle: `${prev.categories.length} Kategori · ${nextQuestions.length} Soal`,
      };
    });
  };

  const handleSaveFinal = () => {
    if (!draftDeck) return;
    const cleanedTitle = draftDeck.title.trim() || 'Paket Materi Baru';
    const cleanedRef =
      draftDeck.referenceLabel.trim() || 'Referensi & Konsep Kunci';
    const finalized: StudyDeck = {
      ...draftDeck,
      title: cleanedTitle,
      referenceLabel: cleanedRef,
      subtitle: `${draftDeck.categories.length} Kategori · ${draftDeck.questions.length} Soal`,
    };
    onSaveDeck(finalized, isEditing);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isEditing
              ? 'Sunting Paket Materi & Bank Soal'
              : 'Tambah Materi & Susun Bank Soal'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            {isEditing
              ? 'Perbarui judul, label referensi, daftar soal, kunci jawaban, dan pembahasan langsung lalu simpan ke pustaka.'
              : 'Unggah dokumen belajar (.pdf, .txt, atau .md) agar AI memetakan bab, menyusun soal analitis beserta pengecoh setara, dan merangkum intisari materi secara otomatis.'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <AlertCircle
            className="h-5 w-5 text-rose-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex-1">
            <p className="font-semibold">Proses Penyusunan Bank Soal Terkendala</p>
            <p className="mt-1 text-xs sm:text-sm text-rose-800 leading-relaxed">
              {errorMsg}
            </p>
          </div>
        </div>
      )}

      {!draftDeck ? (
        <form
          onSubmit={handleSubmitGenerate}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
        >
          {isStaticPagesOnly && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-xs sm:text-sm text-amber-950 leading-relaxed">
              <p className="font-semibold text-amber-900">
                Mode Statis GitHub Pages Aktif
              </p>
              <p className="mt-1 text-amber-800">
                GitHub Pages hanya menghosting file statis tanpa server AI. Anda
                tetap dapat menggunakan{' '}
                <strong>Buat Paket Manual (Tanpa Dokumen)</strong>, latihan kuis,
                ringkasan materi, dan cadangan JSON secara penuh. Untuk
                mengaktifkan penyusunan otomatis dari PDF di GitHub Pages, atur
                variabel repositori{' '}
                <code className="font-mono text-xs">NEXT_PUBLIC_API_BASE_URL</code>{' '}
                ke alamat server API myQuis Anda.
              </p>
            </div>
          )}

          {/* Dropzone */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              1. Pilih File Dokumen Materi (.pdf, .txt, .md · Maks. 15 MB)
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/50'
                  : selectedFile
                    ? 'border-emerald-300 bg-emerald-50/25'
                    : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
              }`}
            >
              <input
                id="doc-upload-input"
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={(e) =>
                  handleFileChosen(e.target.files?.[0] ?? null)
                }
                className="sr-only"
                disabled={isGenerating}
              />

              {selectedFile ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <FileText className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 break-all">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    {formatBytes(selectedFile.size)}
                  </p>
                  <label
                    htmlFor="doc-upload-input"
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Ganti Dokumen
                  </label>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600">
                    <FileUp className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Seret dokumen ke sini, atau pilih file dari perangkat
                  </p>
                  <p className="text-xs text-slate-500 max-w-md">
                    Mendukung modul PDF materi pelajaran, diktat kuliah, catatan
                    Markdown, atau ringkasan teks biasa.
                  </p>
                  <label
                    htmlFor="doc-upload-input"
                    className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pilih File Dokumen</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Options Grid */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="deck-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                2. Judul Paket Materi (Opsional)
              </label>
              <input
                id="deck-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                disabled={isGenerating}
                placeholder="Contoh: Biologi Sel & Metabolisme Bab 3"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Jika dikosongkan, judul disarikan otomatis dari isi dokumen.
              </p>
            </div>

            <div>
              <label
                htmlFor="deck-ref-label-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Label Kotak Referensi (Opsional)
              </label>
              <input
                id="deck-ref-label-input"
                type="text"
                value={referenceLabel}
                onChange={(e) => setReferenceLabel(e.target.value)}
                disabled={isGenerating}
                placeholder="Mis. Dasar Teori & Rumus, Pasal Hukum, Kaidah Utama"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Menyesuaikan judul kotak pembuktian konsep di panel pembahasan.
              </p>
            </div>
          </div>

          {/* Count & Focus */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                3. Jumlah Soal yang Dihasilkan
              </span>
              <div
                role="group"
                aria-label="Pilih jumlah soal"
                className="grid grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1"
              >
                {[10, 15, 20].map((count) => (
                  <button
                    key={count}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setQuestionCount(count)}
                    aria-pressed={questionCount === count}
                    className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                      questionCount === count
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {count} Soal
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                4. Fokus Tingkat Kognitif
              </span>
              <div
                role="group"
                aria-label="Pilih fokus soal"
                className="grid grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1"
              >
                {(
                  [
                    { id: 'mixed', label: 'Campuran' },
                    { id: 'conceptual', label: 'Konseptual' },
                    { id: 'hots', label: 'HOTS Kasus' },
                  ] as { id: QuizFocusMode; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setFocus(item.id)}
                    aria-pressed={focus === item.id}
                    className={`rounded-lg py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                      focus === item.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isGenerating && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-900">
                <Loader2
                  className="h-4 w-4 animate-spin text-emerald-700"
                  aria-hidden="true"
                />
                <span>{stageMessage || STAGE_LABELS[stageIndex]}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                  style={{
                    width:
                      stageIndex === 0
                        ? '25%'
                        : stageIndex === 1
                          ? '65%'
                          : '92%',
                  }}
                />
              </div>
              <p className="text-xs text-emerald-800">
                AI sedang memetakan struktur topik, menyusun pengecoh yang logis,
                serta memverifikasi kunci jawaban (umumnya 15–45 detik).
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleStartManualDeck}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Buat Paket Manual (Tanpa Dokumen)</span>
            </button>

            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-all whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {isGenerating
                  ? 'Sedang Menyusun Bank Soal...'
                  : 'Susun Bank Soal dari Dokumen'}
              </span>
            </button>
          </div>
        </form>
      ) : (
        /* Interactive Preview & Quick Editor */
        <section className="mt-6 space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {isEditing
                      ? 'Editor Paket Materi & Soal'
                      : 'Pratinjau & Sunting Cepat Sebelum Disimpan'}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    {draftDeck.categories.length} Kategori ·{' '}
                    {draftDeck.questions.length} Butir Soal ·{' '}
                    {draftDeck.studyModules.length} Ringkasan Materi · Sumber:{' '}
                    {draftDeck.sourceFileName ?? draftDeck.sourceLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setDraftDeck(null)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Unggah Ulang
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveFinal}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isEditing
                      ? 'Simpan Perubahan'
                      : 'Simpan ke Pustaka & Gunakan'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="draft-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Judul Paket Materi
                </label>
                <input
                  id="draft-title"
                  type="text"
                  value={draftDeck.title}
                  onChange={(e) =>
                    setDraftDeck({ ...draftDeck, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-ref-label"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Label Referensi Konsep
                </label>
                <input
                  id="draft-ref-label"
                  type="text"
                  value={draftDeck.referenceLabel}
                  onChange={(e) =>
                    setDraftDeck({
                      ...draftDeck,
                      referenceLabel: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Kategori / Topik ({draftDeck.categories.length})</span>
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {draftDeck.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5"
                  >
                    <input
                      type="text"
                      aria-label={`Judul kategori ${cat.code}`}
                      value={cat.title}
                      onChange={(e) =>
                        handleUpdateCategoryTitle(cat.id, e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
                    />
                    <p className="text-slate-500">
                      {cat.code} · {cat.chapterRef}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Question Quick Editor List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Daftar Soal ({draftDeck.questions.length})
              </h3>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Soal Baru</span>
              </button>
            </div>

            {draftDeck.questions.map((q, idx) => {
              const isExpanded = expandedQuestionId === q.id;
              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedQuestionId(isExpanded ? null : q.id)
                      }
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-medium text-slate-500">
                        Soal #{idx + 1} · {q.difficulty} · Kunci:{' '}
                        <span className="font-bold text-emerald-700">
                          {OPTION_LETTERS[q.correctIndex]}
                        </span>
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2">
                        {q.prompt}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedQuestionId(isExpanded ? null : q.id)
                        }
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {isExpanded ? 'Tutup' : 'Sunting'}
                      </button>
                      {draftDeck.questions.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Hapus soal nomor ${idx + 1}`}
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5 space-y-4 text-xs">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Kategori Topik
                          </label>
                          <select
                            value={q.categoryId}
                            onChange={(e) =>
                              handleUpdateQuestion(q.id, {
                                categoryId: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          >
                            {draftDeck.categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.title}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Tingkat Kesulitan
                          </label>
                          <select
                            value={q.difficulty}
                            onChange={(e) =>
                              handleUpdateQuestion(q.id, {
                                difficulty: e.target.value as DifficultyLevel,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          >
                            {DIFFICULTIES.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Teks Pertanyaan
                        </label>
                        <textarea
                          rows={3}
                          value={q.prompt}
                          onChange={(e) =>
                            handleUpdateQuestion(q.id, {
                              prompt: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <span className="block font-semibold text-slate-700 mb-1.5">
                          Pilihan Jawaban (Klik huruf untuk mengatur kunci jawaban)
                        </span>
                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isKey = q.correctIndex === optIdx;
                            return (
                              <div key={optIdx} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateQuestion(q.id, {
                                      correctIndex: optIdx,
                                    })
                                  }
                                  aria-pressed={isKey}
                                  className={`h-8 w-8 shrink-0 rounded-lg border font-mono text-xs font-bold transition-colors ${
                                    isKey
                                      ? 'border-emerald-600 bg-emerald-700 text-white'
                                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                                  }`}
                                >
                                  {OPTION_LETTERS[optIdx]}
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const nextOpts = [...q.options];
                                    nextOpts[optIdx] = e.target.value;
                                    handleUpdateQuestion(q.id, {
                                      options: nextOpts,
                                    });
                                  }}
                                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Sumber / Referensi Singkat
                          </label>
                          <input
                            type="text"
                            value={q.dalilRef}
                            onChange={(e) =>
                              handleUpdateQuestion(q.id, {
                                dalilRef: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Kutipan / Ringkasan Konsep
                          </label>
                          <input
                            type="text"
                            value={q.dalilText}
                            onChange={(e) =>
                              handleUpdateQuestion(q.id, {
                                dalilText: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Pembahasan Singkat
                        </label>
                        <textarea
                          rows={2}
                          value={q.explanation}
                          onChange={(e) =>
                            handleUpdateQuestion(q.id, {
                              explanation: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
