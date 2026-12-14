'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  Eye,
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
import type { DifficultyLevel, StudyDeck, StudySection } from '../data/quiz-data';
import type { QuizFocusMode } from '../lib/deck-generator';
import {
  appendGeneratedContentToDeck,
  createBlankCategory,
  createBlankManualDeck,
  createBlankQuestion,
  createBlankStudyModule,
} from '../lib/deck-store';
import { RichText } from './RichText';

interface DeckCreatorViewProps {
  initialDeck?: StudyDeck | null;
  existingDecks?: StudyDeck[];
  startManual?: boolean;
  onSaveDeck: (deck: StudyDeck, isEdit: boolean) => void;
  onCancel: () => void;
}

const STAGE_LABELS = [
  'Membaca materi dan memetakan topik utama...',
  'Menyusun kategori bab serta soal HOTS & pengecoh...',
  'Menyiapkan referensi konsep dan ringkasan materi...',
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];
const DIFFICULTIES: DifficultyLevel[] = ['Dasar', 'Menengah', 'HOTS C4-C6'];
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB aman untuk Vercel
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
  existingDecks = [],
  startManual = false,
  onSaveDeck,
  onCancel,
}: DeckCreatorViewProps) {
  const isEditing = Boolean(initialDeck);

  const [sourceTab, setSourceTab] = useState<'file' | 'text'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [targetMode, setTargetMode] = useState<'new' | 'append'>('new');
  const [appendDeckId, setAppendDeckId] = useState<string>(
    () => existingDecks[0]?.id ?? ''
  );

  const [customTitle, setCustomTitle] = useState('');
  const [referenceLabel, setReferenceLabel] = useState('');
  const [questionCount, setQuestionCount] = useState<number>(15);
  const [focus, setFocus] = useState<QuizFocusMode>('mixed');

  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [stageMessage, setStageMessage] = useState(STAGE_LABELS[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showOversizeHelper, setShowOversizeHelper] = useState(false);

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
  const [isAppendingSave, setIsAppendingSave] = useState(false);
  const [editorTab, setEditorTab] = useState<'questions' | 'study'>('questions');
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    () => {
      if (initialDeck) return initialDeck.questions[0]?.id ?? null;
      if (initialManualDeck) return initialManualDeck.questions[0]?.id ?? null;
      return null;
    }
  );
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(
    () => {
      if (initialDeck) return initialDeck.studyModules[0]?.id ?? null;
      if (initialManualDeck) return initialManualDeck.studyModules[0]?.id ?? null;
      return null;
    }
  );
  const [previewPromptId, setPreviewPromptId] = useState<string | null>(null);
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

  const readFileBufferSafely = async (file: File): Promise<ArrayBuffer> => {
    try {
      return await file.arrayBuffer();
    } catch {
      return await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (reader.result instanceof ArrayBuffer) {
            resolve(reader.result);
          } else {
            reject(new Error('Invalid file buffer'));
          }
        };
        reader.onerror = () =>
          reject(reader.error ?? new Error('FileReader failed'));
        reader.readAsArrayBuffer(file);
      });
    }
  };

  const handleFileChosen = async (file: File | null) => {
    setErrorMsg(null);
    setShowOversizeHelper(false);
    if (!file) return;

    if (file.size === 0) {
      setErrorMsg(
        'File yang dipilih kosong (0 byte). Pilih file dokumen yang berisi materi.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setShowOversizeHelper(true);
      setErrorMsg(
        `Ukuran file (${formatBytes(file.size)}) melebihi batas aman 4 MB untuk backend publik. Kompres PDF Anda terlebih dahulu atau salin teks materinya ke tab "Tempel Teks / Catatan".`
      );
      return;
    }

    setIsReadingFile(true);
    try {
      const buffer = await readFileBufferSafely(file);
      if (unmountedRef.current) return;

      const bytes = new Uint8Array(buffer);
      const header = new TextDecoder('ascii').decode(bytes.subarray(0, 1024));
      const looksLikePdf = header.includes('%PDF-');
      const lower = file.name.toLowerCase();
      const isValidExt =
        lower.endsWith('.pdf') ||
        lower.endsWith('.txt') ||
        lower.endsWith('.md') ||
        lower.endsWith('.markdown') ||
        file.type === 'application/pdf' ||
        file.type === 'text/plain' ||
        file.type === 'text/markdown';

      if (!isValidExt && !looksLikePdf) {
        setErrorMsg(
          'Format file belum didukung. Pilih file berformat .pdf, .txt, atau .md.'
        );
        return;
      }

      const normalizedName =
        looksLikePdf && !lower.endsWith('.pdf')
          ? `${file.name.trim() || 'dokumen-materi'}.pdf`
          : file.name;
      const inferredMime = looksLikePdf
        ? 'application/pdf'
        : file.type || 'text/plain';

      const stableFile = new File([buffer], normalizedName, {
        type: inferredMime,
        lastModified: file.lastModified,
      });
      setSelectedFile(stableFile);
    } catch {
      setErrorMsg(
        'Browser gagal membaca file dari perangkat. Coba pindahkan file ke penyimpanan lokal perangkat lalu pilih kembali.'
      );
    } finally {
      if (!unmountedRef.current) {
        setIsReadingFile(false);
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    void handleFileChosen(file);
  };

  const handleStartManualDeck = () => {
    setErrorMsg(null);
    setShowOversizeHelper(false);
    const manual = createBlankManualDeck(
      customTitle.trim() || 'Paket Materi Manual Baru'
    );
    if (referenceLabel.trim() && referenceLabel.trim() !== '-') {
      manual.referenceLabel = referenceLabel.trim();
    }
    setIsAppendingSave(false);
    setDraftDeck(manual);
    setEditorTab('questions');
    setExpandedQuestionId(manual.questions[0]?.id ?? null);
    setExpandedModuleId(manual.studyModules[0]?.id ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resolveAppendTarget = (): StudyDeck | null => {
    if (targetMode !== 'append') return null;
    return existingDecks.find((d) => d.id === appendDeckId) ?? existingDecks[0] ?? null;
  };

  const runUploadAndGenerate = async () => {
    setErrorMsg(null);
    setShowOversizeHelper(false);

    if (sourceTab === 'file' && !selectedFile) {
      setErrorMsg(
        'Silakan pilih file materi (.pdf, .txt, atau .md) terlebih dahulu sebelum menyusun bank soal.'
      );
      return;
    }

    if (sourceTab === 'text' && pastedText.trim().length < 40) {
      setErrorMsg(
        'Teks materi masih terlalu singkat (minimal 40 karakter). Tempel catatan, ringkasan, atau paragraf materi yang lebih lengkap.'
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

    const appendTarget = resolveAppendTarget();

    setIsGenerating(true);
    setStageIndex(0);
    setStageMessage(
      sourceTab === 'file'
        ? 'Mengunggah dokumen ke server myQuis...'
        : 'Mengirim catatan materi ke server myQuis...'
    );

    const buildFormData = () => {
      const body = new FormData();
      if (sourceTab === 'file' && selectedFile) {
        body.append('file', selectedFile, selectedFile.name);
      } else {
        body.append('rawText', pastedText.trim());
      }
      body.append('mode', 'job');
      if (appendTarget) {
        body.append('title', appendTarget.title);
        body.append('referenceLabel', appendTarget.referenceLabel);
        body.append(
          'existingCategories',
          JSON.stringify(
            appendTarget.categories.map((c) => ({ id: c.id, title: c.title }))
          )
        );
      } else {
        if (customTitle.trim()) {
          body.append('title', customTitle.trim());
        }
        if (referenceLabel.trim()) {
          body.append('referenceLabel', referenceLabel.trim());
        }
      }
      body.append('questionCount', String(questionCount));
      body.append('focus', focus);
      return body;
    };

    const applyGeneratedDeckResult = (generatedDeck: StudyDeck) => {
      if (appendTarget) {
        const merged = appendGeneratedContentToDeck(appendTarget, generatedDeck);
        setIsAppendingSave(true);
        setDraftDeck(merged);
        setExpandedQuestionId(
          merged.questions[appendTarget.questions.length]?.id ??
            merged.questions[0]?.id ??
            null
        );
        setExpandedModuleId(merged.studyModules[0]?.id ?? null);
      } else {
        setIsAppendingSave(false);
        setDraftDeck(generatedDeck);
        setExpandedQuestionId(generatedDeck.questions[0]?.id ?? null);
        setExpandedModuleId(generatedDeck.studyModules[0]?.id ?? null);
      }
      setEditorTab('questions');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    try {
      let startRes: Response | null = null;
      let lastUploadErr: unknown = null;

      for (let attempt = 0; attempt < 3; attempt++) {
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
            attempt < 2 &&
            (candidate.status === 502 ||
              candidate.status === 503 ||
              candidate.status === 504)
          ) {
            if (!unmountedRef.current) {
              setStageMessage('Server sedang sibuk, mencoba ulang pengiriman...');
            }
            await sleepClient(1200 * (attempt + 1));
            continue;
          }
          startRes = candidate;
          break;
        } catch (err) {
          lastUploadErr = err;
          if (attempt < 2 && !unmountedRef.current) {
            setStageMessage('Mencoba ulang pengiriman materi ke server...');
            await sleepClient(1200 * (attempt + 1));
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
            ? 'Pengiriman materi melewati batas waktu. Pastikan koneksi internet stabil atau gunakan materi yang lebih ringkas.'
            : 'Gagal mengirim materi ke server myQuis. Pastikan koneksi internet stabil lalu coba kembali.'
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
              `Server menolak permintaan (HTTP ${startRes.status}). Silakan periksa materi dan coba kembali.`
          );
        } else if (startRes.status === 413) {
          setShowOversizeHelper(true);
          setErrorMsg(
            'Ukuran materi melebihi batas unggahan server (HTTP 413). Kompres PDF di bawah 4 MB atau salin teks ke tab "Tempel Teks / Catatan".'
          );
        } else if (startRes.status === 429) {
          setErrorMsg(
            'Batas kuota penggunaan AI sementara tercapai (15 kali/jam). Tunggu beberapa menit atau gunakan Mode Manual.'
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
        setErrorMsg('Respons server tidak valid saat memulai pemrosesan materi.');
        return;
      }

      if (startPayload.deck) {
        applyGeneratedDeckResult(startPayload.deck);
        return;
      }

      const jobId = startPayload.jobId;
      if (!jobId) {
        setErrorMsg(
          startPayload.error ||
            'Server tidak mengembalikan ID antrean pemrosesan materi.'
        );
        return;
      }

      if (typeof startPayload.step === 'number') {
        setStageIndex(startPayload.step);
      }
      if (startPayload.message) {
        setStageMessage(startPayload.message);
      }

      const startedAt = Date.now();
      const maxWaitMs = 210_000;
      let consecutiveErrors = 0;

      while (!unmountedRef.current) {
        if (Date.now() - startedAt > maxWaitMs) {
          setErrorMsg(
            'Penyusunan soal memakan waktu terlalu lama (lebih dari 3 menit). Coba pilih jumlah 10 Soal atau materi yang lebih ringkas.'
          );
          return;
        }

        await sleepClient(1400);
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
          if (consecutiveErrors >= 10) {
            setErrorMsg(
              'Koneksi jaringan terputus berulang kali saat menunggu hasil AI. Periksa internet Anda lalu coba kembali.'
            );
            return;
          }
          continue;
        }

        if (pollRes.status === 502 || pollRes.status === 503 || pollRes.status === 504) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 10) {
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
          if (consecutiveErrors >= 10) {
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
              'Terjadi kendala saat AI menyusun bank soal dari materi.'
          );
          return;
        }

        if (pollPayload.status === 'done' && pollPayload.deck) {
          applyGeneratedDeckResult(pollPayload.deck);
          return;
        }
      }
    } catch {
      if (!unmountedRef.current) {
        setErrorMsg(
          'Terjadi gangguan jaringan saat mengirim materi. Pastikan koneksi internet stabil dan coba ulang.'
        );
      }
    } finally {
      if (!unmountedRef.current) {
        setIsGenerating(false);
      }
    }
  };

  const handleSubmitGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    void runUploadAndGenerate();
  };

  const handleUpdateCategory = (
    catId: string,
    patch: Partial<StudyDeck['categories'][number]>
  ) => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === catId ? { ...c, ...patch } : c
        ),
      };
    });
  };

  const handleAddCategory = () => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      const nextIndex = prev.categories.length + 1;
      const newCat = createBlankCategory({ index: nextIndex });
      const newMod = createBlankStudyModule({
        deckId: prev.id,
        category: newCat,
      });
      setExpandedModuleId(newMod.id);
      return {
        ...prev,
        categories: [...prev.categories, newCat],
        studyModules: [...prev.studyModules, newMod],
        subtitle: `${prev.categories.length + 1} Kategori · ${prev.questions.length} Soal`,
      };
    });
  };

  const handleDeleteCategory = (catId: string) => {
    setDraftDeck((prev) => {
      if (!prev || prev.categories.length <= 1) return prev;
      const nextCategories = prev.categories.filter((c) => c.id !== catId);
      const fallbackId = nextCategories[0].id;
      const nextQuestions = prev.questions.map((q) =>
        q.categoryId === catId ? { ...q, categoryId: fallbackId } : q
      );
      return {
        ...prev,
        categories: nextCategories,
        questions: nextQuestions,
        subtitle: `${nextCategories.length} Kategori · ${nextQuestions.length} Soal`,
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
    setEditorTab('questions');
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

  const handleUpdateStudyModule = (
    moduleId: string,
    patch: Partial<StudySection>
  ) => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        studyModules: prev.studyModules.map((m) =>
          m.id === moduleId ? { ...m, ...patch } : m
        ),
      };
    });
  };

  const handleAddStudyModule = () => {
    setDraftDeck((prev) => {
      if (!prev) return prev;
      const nextIdx = prev.studyModules.length + 1;
      const newMod: StudySection = {
        id: `${prev.id}-study-${Date.now()}-${nextIdx}`,
        badgeLabel: `Topik ${nextIdx}`,
        title: `Ringkasan Materi ${nextIdx}`,
        kitabPages: `Bagian ${nextIdx}`,
        summary: 'Tuliskan ringkasan konsep utama topik ini di sini.',
        keyPoints: [
          {
            heading: 'Poin Inti 1',
            detail: 'Tuliskan penjelasan, rumus, atau catatan penting.',
          },
        ],
        dalilHighlight: {
          source: 'Intisari Materi',
          quote: 'Kutipan atau rumus kunci yang wajib diingat.',
          takeaway: 'Catatan singkat penerapan konsep.',
        },
      };
      setExpandedModuleId(newMod.id);
      return {
        ...prev,
        studyModules: [...prev.studyModules, newMod],
      };
    });
  };

  const handleDeleteStudyModule = (moduleId: string) => {
    setDraftDeck((prev) => {
      if (!prev || prev.studyModules.length <= 1) return prev;
      return {
        ...prev,
        studyModules: prev.studyModules.filter((m) => m.id !== moduleId),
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
    onSaveDeck(finalized, isEditing || isAppendingSave);
  };

  const selectedAppendDeck = resolveAppendTarget();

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
              ? 'Perbarui judul, kategori, ringkasan materi, daftar soal, kunci jawaban, dan pembahasan langsung lalu simpan ke pustaka.'
              : 'Unggah dokumen (.pdf, .txt, .md) atau tempel catatan teks langsung agar AI menyusun kategori, soal analitis, rumus STEM, dan ringkasan materi.'}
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
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {((sourceTab === 'file' && selectedFile) ||
                (sourceTab === 'text' && pastedText.trim().length >= 40)) &&
                !isGenerating &&
                !isStaticPagesOnly && (
                  <button
                    type="button"
                    onClick={() => void runUploadAndGenerate()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100/60 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Coba Proses Ulang</span>
                  </button>
                )}

              {showOversizeHelper && (
                <button
                  type="button"
                  onClick={() => {
                    setSourceTab('text');
                    setErrorMsg(null);
                    setShowOversizeHelper(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pindah ke Tab Tempel Teks</span>
                </button>
              )}
            </div>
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
                mengaktifkan penyusunan otomatis dari AI, atur variabel{' '}
                <code className="font-mono text-xs">NEXT_PUBLIC_API_BASE_URL</code>{' '}
                ke alamat server API myQuis Anda.
              </p>
            </div>
          )}

          {/* Source Mode Switcher */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              1. Pilih Sumber Materi Belajar
            </span>
            <div
              role="tablist"
              aria-label="Sumber materi belajar"
              className="grid grid-cols-2 sm:inline-grid sm:w-auto rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1 mb-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'file'}
                onClick={() => {
                  setSourceTab('file');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  sourceTab === 'file'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileUp className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Unggah Dokumen (≤ 4 MB)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'text'}
                onClick={() => {
                  setSourceTab('text');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  sourceTab === 'text'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardPaste className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Tempel Teks / Catatan</span>
              </button>
            </div>

            {sourceTab === 'file' ? (
              <div className="space-y-2">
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
                    accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
                    onChange={(e) => {
                      const chosen = e.target.files?.[0] ?? null;
                      e.target.value = '';
                      void handleFileChosen(chosen);
                    }}
                    className="sr-only"
                    disabled={isGenerating || isReadingFile}
                  />

                  {isReadingFile ? (
                    <div className="flex flex-col items-center gap-2 py-2">
                      <Loader2
                        className="h-7 w-7 animate-spin text-emerald-700"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold text-slate-800">
                        Membaca file dokumen dari perangkat...
                      </p>
                    </div>
                  ) : selectedFile ? (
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
                        Mendukung <span className="font-mono font-semibold">.pdf</span>,{' '}
                        <span className="font-mono font-semibold">.txt</span>, dan{' '}
                        <span className="font-mono font-semibold">.md</span> maksimal{' '}
                        <span className="font-semibold text-slate-700">4 MB</span>{' '}
                        (batas aman server publik). Jika file PDF hasil scan lebih besar, gunakan tab{' '}
                        <strong className="text-slate-700">Tempel Teks</strong>.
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
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={8}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  disabled={isGenerating}
                  placeholder="Tempel ringkasan pelajaran, catatan kuliah, artikel, atau daftar rumus di sini (minimal 40 karakter)..."
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50/40 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Cocok untuk materi dari chat, dokumen Word, atau ringkasan online tanpa upload file.
                  </span>
                  <span className="font-mono tabular-nums">
                    {pastedText.trim().length.toLocaleString('id-ID')} karakter
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Target Deck Selector: New vs Append to Existing */}
          {existingDecks.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <span className="block text-xs font-semibold text-slate-700">
                2. Tujuan Penyimpanan Soal
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setTargetMode('new')}
                  aria-pressed={targetMode === 'new'}
                  className={`rounded-xl border px-4 py-2.5 text-left text-xs transition-all ${
                    targetMode === 'new'
                      ? 'border-emerald-500 bg-white text-slate-900 shadow-xs'
                      : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:bg-white'
                  }`}
                >
                  <p className="font-semibold">Buat Paket Materi Baru</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Menyimpan hasil sebagai paket kuis terpisah di pustaka.
                  </p>
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setTargetMode('append')}
                  aria-pressed={targetMode === 'append'}
                  className={`rounded-xl border px-4 py-2.5 text-left text-xs transition-all ${
                    targetMode === 'append'
                      ? 'border-emerald-500 bg-white text-slate-900 shadow-xs'
                      : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:bg-white'
                  }`}
                >
                  <p className="font-semibold">Tambahkan ke Paket yang Sudah Ada</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Gabungkan bab/materi baru ke dalam paket mata pelajaran lama.
                  </p>
                </button>
              </div>

              {targetMode === 'append' && (
                <div>
                  <label
                    htmlFor="append-target-deck"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Pilih Paket Tujuan
                  </label>
                  <select
                    id="append-target-deck"
                    value={selectedAppendDeck?.id ?? ''}
                    onChange={(e) => setAppendDeckId(e.target.value)}
                    disabled={isGenerating}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {existingDecks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} ({d.categories.length} Kategori · {d.questions.length} Soal)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Options Grid (for New Deck) */}
          {targetMode === 'new' && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="deck-title-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Judul Paket Materi (Opsional)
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
                  Jika dikosongkan, judul disarikan otomatis dari isi materi.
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
          )}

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
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Buat Paket Manual (Tanpa Dokumen)</span>
            </button>

            <button
              type="submit"
              disabled={isGenerating || isReadingFile}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-all whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {isReadingFile
                  ? 'Membaca Dokumen...'
                  : isGenerating
                    ? 'Sedang Menyusun Bank Soal...'
                    : existingDecks.length > 0 && targetMode === 'append'
                      ? 'Susun & Tambahkan ke Paket'
                      : 'Susun Bank Soal dengan AI'}
              </span>
            </button>
          </div>
        </form>
      ) : (
        /* Interactive Preview & Full Editor (Categories + Questions + Study Modules) */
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
                    {isEditing || isAppendingSave
                      ? 'Editor Paket Materi & Bank Soal'
                      : 'Pratinjau & Sunting Lengkap Sebelum Disimpan'}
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
                    onClick={() => {
                      setDraftDeck(null);
                      setIsAppendingSave(false);
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Buat / Unggah Ulang
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveFinal}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isEditing || isAppendingSave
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

            {/* Category Manager (+ Add / Edit / Delete Category) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Kategori / Topik ({draftDeck.categories.length})</span>
                </p>
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah Kategori</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {draftDeck.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        aria-label="Kode topik"
                        value={cat.code}
                        onChange={(e) =>
                          handleUpdateCategory(cat.id, { code: e.target.value })
                        }
                        className="w-24 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 focus:border-emerald-600 focus:outline-none"
                      />
                      {draftDeck.categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id)}
                          aria-label={`Hapus kategori ${cat.title}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      aria-label={`Judul kategori ${cat.code}`}
                      value={cat.title}
                      onChange={(e) =>
                        handleUpdateCategory(cat.id, { title: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      aria-label={`Rujukan bagian ${cat.code}`}
                      value={cat.chapterRef}
                      onChange={(e) =>
                        handleUpdateCategory(cat.id, {
                          chapterRef: e.target.value,
                        })
                      }
                      placeholder="Rujukan Bab / Halaman"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Switch between Question Editor & Study Module Editor */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Pilih bagian editor"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={editorTab === 'questions'}
                onClick={() => setEditorTab('questions')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  editorTab === 'questions'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Daftar Soal ({draftDeck.questions.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={editorTab === 'study'}
                onClick={() => setEditorTab('study')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                  editorTab === 'study'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Ringkasan Materi ({draftDeck.studyModules.length})</span>
              </button>
            </div>

            {editorTab === 'questions' ? (
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Soal Baru</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAddStudyModule}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Modul Ringkasan</span>
              </button>
            )}
          </div>

          {editorTab === 'questions' ? (
            /* Question Quick Editor List */
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Tip rumus STEM: apit rumus dengan <code className="font-mono">$...$</code> (contoh: <code className="font-mono">$x^2 + 3x - 4 = 0$</code>) agar tampil rapi.
              </p>

              {draftDeck.questions.map((q, idx) => {
                const isExpanded = expandedQuestionId === q.id;
                const isPreviewing = previewPromptId === q.id;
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
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold text-slate-700">
                              Teks Pertanyaan
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPromptId(isPreviewing ? null : q.id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {isPreviewing ? 'Tutup Pratinjau Rumus' : 'Pratinjau Rumus'}
                              </span>
                            </button>
                          </div>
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
                          {isPreviewing && (
                            <div className="mt-2 rounded-xl border border-emerald-200 bg-white p-3 text-sm text-slate-900">
                              <RichText content={q.prompt} />
                            </div>
                          )}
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
          ) : (
            /* Study Modules Editor */
            <div className="space-y-3">
              {draftDeck.studyModules.map((mod, mIdx) => {
                const isExpanded = expandedModuleId === mod.id;
                return (
                  <article
                    key={mod.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModuleId(isExpanded ? null : mod.id)
                        }
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="text-xs font-medium text-slate-500">
                          Modul #{mIdx + 1} · {mod.badgeLabel} · {mod.keyPoints.length} Poin Inti
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {mod.title}
                        </p>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedModuleId(isExpanded ? null : mod.id)
                          }
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {isExpanded ? 'Tutup' : 'Sunting'}
                        </button>
                        {draftDeck.studyModules.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Hapus modul ${mod.title}`}
                            onClick={() => handleDeleteStudyModule(mod.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5 space-y-4 text-xs">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Label Tab
                            </label>
                            <input
                              type="text"
                              value={mod.badgeLabel}
                              onChange={(e) =>
                                handleUpdateStudyModule(mod.id, {
                                  badgeLabel: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Judul Ringkasan
                            </label>
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) =>
                                handleUpdateStudyModule(mod.id, {
                                  title: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Rujukan Bagian / Halaman
                            </label>
                            <input
                              type="text"
                              value={mod.kitabPages}
                              onChange={(e) =>
                                handleUpdateStudyModule(mod.id, {
                                  kitabPages: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Ringkasan Utama
                          </label>
                          <textarea
                            rows={2}
                            value={mod.summary}
                            onChange={(e) =>
                              handleUpdateStudyModule(mod.id, {
                                summary: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-700">
                              Poin-Poin Konsep Kunci ({mod.keyPoints.length})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStudyModule(mod.id, {
                                  keyPoints: [
                                    ...mod.keyPoints,
                                    {
                                      heading: `Poin ${mod.keyPoints.length + 1}`,
                                      detail: 'Penjelasan konsep atau rumus penting.',
                                    },
                                  ],
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                              <span>Tambah Poin</span>
                            </button>
                          </div>

                          {mod.keyPoints.map((kp, kpIdx) => (
                            <div
                              key={kpIdx}
                              className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={kp.heading}
                                  onChange={(e) => {
                                    const next = mod.keyPoints.map((item, idx) =>
                                      idx === kpIdx
                                        ? { ...item, heading: e.target.value }
                                        : item
                                    );
                                    handleUpdateStudyModule(mod.id, {
                                      keyPoints: next,
                                    });
                                  }}
                                  placeholder="Judul poin inti"
                                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                                />
                                {mod.keyPoints.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label="Hapus poin"
                                    onClick={() =>
                                      handleUpdateStudyModule(mod.id, {
                                        keyPoints: mod.keyPoints.filter(
                                          (_, idx) => idx !== kpIdx
                                        ),
                                      })
                                    }
                                    className="p-1 text-slate-400 hover:text-rose-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                              <textarea
                                rows={2}
                                value={kp.detail}
                                onChange={(e) => {
                                  const next = mod.keyPoints.map((item, idx) =>
                                    idx === kpIdx
                                      ? { ...item, detail: e.target.value }
                                      : item
                                  );
                                  handleUpdateStudyModule(mod.id, {
                                    keyPoints: next,
                                  });
                                }}
                                placeholder="Isi penjelasan atau rumus..."
                                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
                          <span className="block font-semibold text-emerald-900">
                            Kotak Sorotan Referensi / Intisari
                          </span>
                          <input
                            type="text"
                            value={mod.dalilHighlight.source}
                            onChange={(e) =>
                              handleUpdateStudyModule(mod.id, {
                                dalilHighlight: {
                                  ...mod.dalilHighlight,
                                  source: e.target.value,
                                },
                              })
                            }
                            placeholder="Sumber / Judul Kotak"
                            className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                          <textarea
                            rows={2}
                            value={mod.dalilHighlight.quote}
                            onChange={(e) =>
                              handleUpdateStudyModule(mod.id, {
                                dalilHighlight: {
                                  ...mod.dalilHighlight,
                                  quote: e.target.value,
                                },
                              })
                            }
                            placeholder="Kutipan, kaidah, atau rumus kunci"
                            className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={mod.dalilHighlight.takeaway}
                            onChange={(e) =>
                              handleUpdateStudyModule(mod.id, {
                                dalilHighlight: {
                                  ...mod.dalilHighlight,
                                  takeaway: e.target.value,
                                },
                              })
                            }
                            placeholder="Catatan pengingat singkat"
                            className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
