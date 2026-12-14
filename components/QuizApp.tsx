'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { BookOpen, FolderOpen, Link2, Play, X } from 'lucide-react';
import type { QuizQuestion, StudyDeck } from '../data/quiz-data';
import { SAMPLE_DECKS } from '../data/sample-decks';
import {
  decodeDeckShareToken,
  loadBackupTrackingMeta,
  loadCustomDecksFromBrowser,
  mergeBackupData,
  saveBackupTrackingMeta,
  saveCustomDecksToBrowser,
  type BackupBundle,
  type BackupTrackingMeta,
} from '../lib/deck-store';
import {
  computeCategoryMastery,
  getScopeTitle,
  loadActiveQuizSession,
  randomizeSessionQuestions,
  saveActiveQuizSession,
  selectQuestionsForSession,
  summarizeQuizSession,
  type AnswerRecord,
  type DifficultyFilter,
  type QuizHistoryEntry,
  type QuizMode,
  type QuizResultSummary,
  type SavedQuizSession,
  type SessionScope,
} from '../lib/quiz-engine';
import { HeaderNav, type AppScreen } from './HeaderNav';
import { HomeDashboard } from './HomeDashboard';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

function ViewLoadingFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Memuat tampilan...
      </div>
    </div>
  );
}

const QuizStage = dynamic(
  () => import('./QuizStage').then((m) => m.QuizStage),
  { loading: ViewLoadingFallback }
);
const ResultsView = dynamic(
  () => import('./ResultsView').then((m) => m.ResultsView),
  { loading: ViewLoadingFallback }
);
const StudyHubView = dynamic(
  () => import('./StudyHubView').then((m) => m.StudyHubView),
  { loading: ViewLoadingFallback }
);
const HistoryView = dynamic(
  () => import('./HistoryView').then((m) => m.HistoryView),
  { loading: ViewLoadingFallback }
);
const LibraryView = dynamic(
  () => import('./LibraryView').then((m) => m.LibraryView),
  { loading: ViewLoadingFallback }
);
const DeckCreatorView = dynamic(
  () => import('./DeckCreatorView').then((m) => m.DeckCreatorView),
  { loading: ViewLoadingFallback }
);

const HISTORY_STORAGE_KEY = 'munakahat_quiz_history_v1';
const BOOKMARKS_STORAGE_KEY = 'munakahat_bookmarks_v1';
const ACTIVE_DECK_STORAGE_KEY = 'munakahat_active_deck_v1';

export function QuizApp() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [mode, setMode] = useState<QuizMode>('practice');
  const [examDurationMinutes, setExamDurationMinutes] = useState<number | null>(30);
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('all');

  const [customDecks, setCustomDecks] = useState<StudyDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string>('');
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [createMode, setCreateMode] = useState<'upload' | 'manual'>('upload');
  const [studyInitialCategoryId, setStudyInitialCategoryId] = useState<
    string | null
  >(null);

  const [activeScope, setActiveScope] = useState<SessionScope>('full-deck');
  const [sessionKey, setSessionKey] = useState(0);
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [sessionDeckSnapshot, setSessionDeckSnapshot] =
    useState<StudyDeck | null>(null);
  const [resumedSessionSnapshot, setResumedSessionSnapshot] =
    useState<SavedQuizSession | null>(null);
  const [savedSession, setSavedSession] = useState<SavedQuizSession | null>(null);

  const [pendingShareDeck, setPendingShareDeck] = useState<StudyDeck | null>(
    null
  );

  const [lastAnswers, setLastAnswers] = useState<AnswerRecord[]>([]);
  const [lastSummary, setLastSummary] = useState<QuizResultSummary | null>(
    null
  );
  const [history, setHistory] = useState<QuizHistoryEntry[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [backupMeta, setBackupMeta] = useState<BackupTrackingMeta>({
    lastExportedAt: null,
    changesSinceBackup: 0,
  });
  const [hasHydrated, setHasHydrated] = useState(false);

  const allDecks = customDecks;

  const activeDeck = useMemo<StudyDeck | null>(
    () => allDecks.find((d) => d.id === activeDeckId) ?? allDecks[0] ?? null,
    [allDecks, activeDeckId]
  );

  const editingDeck = useMemo<StudyDeck | null>(
    () =>
      editingDeckId
        ? customDecks.find((d) => d.id === editingDeckId) ?? null
        : null,
    [customDecks, editingDeckId]
  );

  const recordBackupChange = (count = 1) => {
    setBackupMeta((prev) => {
      const next: BackupTrackingMeta = {
        ...prev,
        changesSinceBackup: prev.changesSinceBackup + count,
      };
      saveBackupTrackingMeta(next);
      return next;
    });
  };

  const handleBackupExported = () => {
    const next: BackupTrackingMeta = {
      lastExportedAt: new Date().toISOString(),
      changesSinceBackup: 0,
    };
    setBackupMeta(next);
    saveBackupTrackingMeta(next);
  };

  // Hydrate persisted history, bookmarks, saved decks, active deck, saved quiz session, backup meta, and share link
  useEffect(() => {
    let cancelled = false;
    const timerId = window.setTimeout(() => {
      void (async () => {
        let loadedHistory: QuizHistoryEntry[] = [];
        let loadedBookmarks: string[] = [];
        let storedActiveDeckId = '';

        try {
          const rawHistory = window.localStorage.getItem(HISTORY_STORAGE_KEY);
          if (rawHistory) {
            const parsed = JSON.parse(rawHistory);
            if (Array.isArray(parsed)) {
              loadedHistory = parsed;
            }
          }
          const rawBookmarks = window.localStorage.getItem(
            BOOKMARKS_STORAGE_KEY
          );
          if (rawBookmarks) {
            const parsedB = JSON.parse(rawBookmarks);
            if (Array.isArray(parsedB)) {
              loadedBookmarks = parsedB;
            }
          }
          const rawActive = window.localStorage.getItem(
            ACTIVE_DECK_STORAGE_KEY
          );
          if (rawActive && rawActive.trim().length > 0) {
            storedActiveDeckId = rawActive.trim();
          }
        } catch {
          // Ignore malformed localStorage
        }

        const loadedCustom = await loadCustomDecksFromBrowser();
        if (cancelled) return;

        const resolvedDeck =
          loadedCustom.find((d) => d.id === storedActiveDeckId) ??
          loadedCustom[0] ??
          null;

        const loadedSavedSession = loadActiveQuizSession();
        const loadedMeta = loadBackupTrackingMeta();

        setHistory(loadedHistory);
        setBookmarkedIds(loadedBookmarks);
        setCustomDecks(loadedCustom);
        setActiveDeckId(resolvedDeck?.id ?? '');
        setSavedSession(loadedSavedSession);
        setBackupMeta(loadedMeta);

        // Check share link in #share=... or ?share=...
        const hashMatch = window.location.hash.match(/^#share=(.+)$/);
        const params = new URLSearchParams(window.location.search);
        const shareToken = hashMatch?.[1] || params.get('share');
        if (shareToken) {
          const decoded = decodeDeckShareToken(shareToken);
          if (decoded) {
            setPendingShareDeck(decoded);
          }
          const cleanSearch = new URLSearchParams(window.location.search);
          cleanSearch.delete('share');
          const searchStr = cleanSearch.toString();
          const cleanUrl = `${window.location.pathname}${
            searchStr ? `?${searchStr}` : ''
          }`;
          window.history.replaceState(null, '', cleanUrl);
        } else if (
          params.get('autostart') === '1' &&
          resolvedDeck &&
          resolvedDeck.questions.length > 0
        ) {
          const qs = selectQuestionsForSession(
            resolvedDeck.questions,
            'full-deck',
            { shuffle: false, shuffleOptions: true }
          );
          if (qs.length > 0) {
            setActiveScope('full-deck');
            setSessionDeckSnapshot(resolvedDeck);
            setSessionQuestions(qs);
            setSessionKey((k) => k + 1);
            setScreen('quiz');
          }
        }

        setHasHydrated(true);
      })();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history, hasHydrated]);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(
        BOOKMARKS_STORAGE_KEY,
        JSON.stringify(bookmarkedIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarkedIds, hasHydrated]);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(ACTIVE_DECK_STORAGE_KEY, activeDeckId);
    } catch {
      // Ignore storage errors
    }
  }, [activeDeckId, hasHydrated]);

  useEffect(() => {
    if (!hasHydrated) return;
    void saveCustomDecksToBrowser(customDecks);
  }, [customDecks, hasHydrated]);

  const mastery = useMemo(
    () =>
      activeDeck
        ? computeCategoryMastery(history, activeDeck.categories, activeDeck.id)
        : {},
    [history, activeDeck]
  );

  const navigateTo = (nextScreen: AppScreen) => {
    if (nextScreen === 'create') {
      setEditingDeckId(null);
      setCreateMode('upload');
    } else if (screen === 'create') {
      setEditingDeckId(null);
    }
    if (nextScreen !== 'study') {
      setStudyInitialCategoryId(null);
    }
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const startQuizSession = (
    scope: SessionScope,
    targetDeck: StudyDeck | null = activeDeck
  ) => {
    if (!targetDeck || targetDeck.questions.length === 0) return;
    const shouldShuffle = scope === 'mixed-all';
    const qs = selectQuestionsForSession(targetDeck.questions, scope, {
      shuffle: shouldShuffle,
      shuffleOptions: true,
      difficultyFilter,
    });
    if (qs.length === 0) return;
    setActiveScope(scope);
    setSessionDeckSnapshot(targetDeck);
    setSessionQuestions(qs);
    setResumedSessionSnapshot(null);
    setLastAnswers([]);
    setLastSummary(null);
    setSessionKey((k) => k + 1);
    setScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startCustomQuestionsSession = (
    scope: 'retry-wrong' | 'bookmarked-only',
    targetQuestions: QuizQuestion[],
    targetDeck: StudyDeck | null = activeDeck
  ) => {
    if (!targetDeck || targetQuestions.length === 0) return;
    const randomized = randomizeSessionQuestions(targetQuestions, {
      shuffleQuestionOrder: false,
      shuffleOptions: true,
    });
    setActiveScope(scope);
    setSessionDeckSnapshot(targetDeck);
    setSessionQuestions(randomized);
    setResumedSessionSnapshot(null);
    setLastAnswers([]);
    setLastSummary(null);
    setSessionKey((k) => k + 1);
    setScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeSavedSession = () => {
    if (!savedSession) return;
    const matchedDeck =
      allDecks.find((d) => d.id === savedSession.deckId) ??
      activeDeck ?? {
        id: savedSession.deckId,
        title: savedSession.deckTitle,
        subtitle: '',
        description: '',
        sourceLabel: savedSession.deckTitle,
        referenceLabel: savedSession.referenceLabel,
        isBuiltIn: false,
        createdAt: savedSession.savedAt,
        categories: [],
        questions: savedSession.questions,
        studyModules: [],
      };

    setMode(savedSession.mode);
    setExamDurationMinutes(savedSession.examDurationMinutes);
    setActiveScope(savedSession.scope);
    setSessionDeckSnapshot(matchedDeck);
    setSessionQuestions(savedSession.questions);
    setResumedSessionSnapshot(savedSession);
    setLastAnswers([]);
    setLastSummary(null);
    setSessionKey((k) => k + 1);
    setScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDiscardSavedSession = () => {
    saveActiveQuizSession(null);
    setSavedSession(null);
    setResumedSessionSnapshot(null);
  };

  const handleExitQuiz = (keepSavedProgress: boolean) => {
    if (keepSavedProgress) {
      setSavedSession(loadActiveQuizSession());
    } else {
      saveActiveQuizSession(null);
      setSavedSession(null);
    }
    setResumedSessionSnapshot(null);
    navigateTo('home');
  };

  const handleFinishQuiz = (answers: AnswerRecord[]) => {
    if (!sessionDeckSnapshot) return;
    saveActiveQuizSession(null);
    setSavedSession(null);
    setResumedSessionSnapshot(null);

    const summary = summarizeQuizSession({
      deckId: sessionDeckSnapshot.id,
      scope: activeScope,
      mode,
      questions: sessionQuestions,
      answers,
    });
    const scopeTitle = getScopeTitle(
      activeScope,
      sessionDeckSnapshot.categories,
      {
        deckTitle: sessionDeckSnapshot.title,
        questionCount: sessionQuestions.length,
      }
    );
    const entry: QuizHistoryEntry = {
      ...summary,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      scopeTitle,
      deckTitle: sessionDeckSnapshot.title,
    };

    setLastAnswers(answers);
    setLastSummary(summary);
    setHistory((prev) => [entry, ...prev].slice(0, 60));
    recordBackupChange(1);
    setScreen('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleBookmark = (questionId: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const handleClearHistory = () => {
    setHistory([]);
    recordBackupChange(1);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const openCreator = (targetMode: 'upload' | 'manual' = 'upload') => {
    setEditingDeckId(null);
    setCreateMode(targetMode);
    setScreen('create');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenEditDeck = (deckId: string) => {
    setEditingDeckId(deckId);
    setCreateMode('upload');
    setScreen('create');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSaveDeck = (savedDeck: StudyDeck, isEdit: boolean) => {
    setCustomDecks((prev) => {
      if (isEdit && prev.some((d) => d.id === savedDeck.id)) {
        return prev.map((d) => (d.id === savedDeck.id ? savedDeck : d));
      }
      return [savedDeck, ...prev];
    });
    setActiveDeckId(savedDeck.id);
    setEditingDeckId(null);
    recordBackupChange(1);
    setScreen(isEdit ? 'library' : 'home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectDeck = (deckId: string) => {
    setActiveDeckId(deckId);
    setDifficultyFilter('all');
    navigateTo('home');
  };

  const handleStartDeckQuiz = (deckId: string) => {
    const target = allDecks.find((d) => d.id === deckId) ?? activeDeck;
    if (!target) return;
    setActiveDeckId(target.id);
    startQuizSession('full-deck', target);
  };

  const handleRenameDeck = (deckId: string, newTitle: string) => {
    setCustomDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, title: newTitle } : d))
    );
    recordBackupChange(1);
  };

  const handleDeleteDeck = (deckId: string) => {
    const remaining = customDecks.filter((d) => d.id !== deckId);
    setCustomDecks(remaining);
    if (activeDeckId === deckId) {
      setActiveDeckId(remaining[0]?.id ?? '');
    }
    recordBackupChange(1);
  };

  const handleLoadSampleDecks = (): number => {
    const existingIds = new Set(customDecks.map((d) => d.id));
    const missingSamples = SAMPLE_DECKS.filter((s) => !existingIds.has(s.id));
    if (missingSamples.length === 0) {
      if (!activeDeckId && customDecks[0]) {
        setActiveDeckId(customDecks[0].id);
      }
      return 0;
    }

    const updated = [...missingSamples, ...customDecks];
    setCustomDecks(updated);
    if (!activeDeckId || customDecks.length === 0) {
      setActiveDeckId(missingSamples[0].id);
    }
    recordBackupChange(missingSamples.length);
    return missingSamples.length;
  };

  const handleImportSharedDeck = () => {
    if (!pendingShareDeck) return;
    const existingIds = new Set(customDecks.map((d) => d.id));
    const finalDeck: StudyDeck = existingIds.has(pendingShareDeck.id)
      ? {
          ...pendingShareDeck,
          id: `shared-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: `${pendingShareDeck.title} (Impor)`,
        }
      : pendingShareDeck;

    setCustomDecks((prev) => [finalDeck, ...prev]);
    setActiveDeckId(finalDeck.id);
    setPendingShareDeck(null);
    recordBackupChange(1);
    navigateTo('home');
  };

  const handleApplyBackup = (
    bundle: BackupBundle,
    strategy: 'merge' | 'replace'
  ) => {
    const merged = mergeBackupData(
      {
        decks: customDecks,
        history,
        bookmarks: bookmarkedIds,
      },
      bundle,
      strategy
    );

    setCustomDecks(merged.decks);
    setHistory(merged.history);
    setBookmarkedIds(merged.bookmarks);

    const nextAllIds = new Set(merged.decks.map((d) => d.id));
    if (!nextAllIds.has(activeDeckId)) {
      setActiveDeckId(merged.decks[0]?.id ?? '');
    }
    recordBackupChange(1);

    return {
      addedDecks: merged.addedDecks,
      addedHistory: merged.addedHistory,
    };
  };

  const handleOpenStudyCategory = (categoryId: string) => {
    setStudyInitialCategoryId(categoryId);
    setScreen('study');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const activeScopeTitle = sessionDeckSnapshot
    ? getScopeTitle(activeScope, sessionDeckSnapshot.categories, {
        deckTitle: sessionDeckSnapshot.title,
        questionCount: sessionQuestions.length,
      })
    : 'Sesi Kuis';

  const showWorkspaceBar =
    screen !== 'quiz' &&
    screen !== 'create' &&
    allDecks.length > 0 &&
    activeDeck !== null;

  return (
    <div
      className="min-h-screen flex flex-col bg-slate-50"
      data-screen={screen}
      data-mode={mode}
      data-deck={activeDeck?.id ?? 'none'}
    >
      <HeaderNav currentScreen={screen} onNavigate={navigateTo} />

      {/* Share Link Import Modal */}
      {pendingShareDeck && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-import-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Paket Soal dari Tautan Berbagi
                  </p>
                  <h2
                    id="share-import-title"
                    className="mt-1 font-display text-lg font-bold text-slate-900"
                  >
                    {pendingShareDeck.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingShareDeck(null)}
                aria-label="Tutup dialog impor"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {pendingShareDeck.description}
            </p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong className="font-semibold">
                  {pendingShareDeck.questions.length}
                </strong>{' '}
                Butir Soal
              </span>
              <span>
                <strong className="font-semibold">
                  {pendingShareDeck.categories.length}
                </strong>{' '}
                Kategori
              </span>
              <span>Sumber: {pendingShareDeck.sourceLabel}</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingShareDeck(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Abaikan
              </button>
              <button
                type="button"
                onClick={handleImportSharedDeck}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Simpan ke Pustaka &amp; Buka
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Active Deck Switcher Bar (hidden when library is empty or printing) */}
      {showWorkspaceBar && activeDeck && (
        <div className="no-print border-b border-slate-200 bg-slate-100/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                <BookOpen
                  className="h-3.5 w-3.5 text-emerald-700"
                  aria-hidden="true"
                />
                <span>Materi Aktif:</span>
              </span>

              <select
                aria-label="Pilih materi kuis aktif"
                value={activeDeck.id}
                onChange={(e) => {
                  setActiveDeckId(e.target.value);
                  setDifficultyFilter('all');
                }}
                className="max-w-[260px] sm:max-w-sm rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none truncate"
              >
                {allDecks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.questions.length} soal)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('library')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-800 transition-colors whitespace-nowrap"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pustaka ({allDecks.length})</span>
              </button>

              <button
                type="button"
                onClick={() => startQuizSession('full-deck', activeDeck)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/25 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors whitespace-nowrap"
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                <span>Mulai Simulasi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1">
        {screen === 'home' && (
          <HomeDashboard
            deck={activeDeck}
            selectedMode={mode}
            onSelectMode={setMode}
            examDurationMinutes={examDurationMinutes}
            onSelectExamDuration={setExamDurationMinutes}
            difficultyFilter={difficultyFilter}
            onSelectDifficultyFilter={setDifficultyFilter}
            savedSession={savedSession}
            onResumeSavedSession={handleResumeSavedSession}
            onDiscardSavedSession={handleDiscardSavedSession}
            backupMeta={backupMeta}
            onLoadSampleDecks={() => {
              handleLoadSampleDecks();
            }}
            onStartQuiz={(scope) => startQuizSession(scope, activeDeck)}
            onOpenStudyHub={() => navigateTo('study')}
            onOpenHistory={() => navigateTo('history')}
            onOpenLibrary={() => navigateTo('library')}
            onOpenCreator={() => openCreator('upload')}
            onOpenManualCreator={() => openCreator('manual')}
            history={history}
            mastery={mastery}
            bookmarkCount={bookmarkedIds.length}
            pwaInstallAction={<PWAInstallButton compact />}
          />
        )}

        {screen === 'library' && (
          <LibraryView
            decks={allDecks}
            activeDeckId={activeDeck?.id ?? ''}
            history={history}
            bookmarks={bookmarkedIds}
            backupMeta={backupMeta}
            onBackupExported={handleBackupExported}
            onLoadSampleDecks={handleLoadSampleDecks}
            onSelectDeck={handleSelectDeck}
            onStartDeckQuiz={handleStartDeckQuiz}
            onEditDeck={handleOpenEditDeck}
            onRenameDeck={handleRenameDeck}
            onDeleteDeck={handleDeleteDeck}
            onOpenCreator={() => openCreator('upload')}
            onOpenManualCreator={() => openCreator('manual')}
            onApplyBackup={handleApplyBackup}
          />
        )}

        {screen === 'create' && (
          <DeckCreatorView
            key={editingDeck?.id ?? `create-${createMode}`}
            initialDeck={editingDeck}
            existingDecks={customDecks}
            startManual={!editingDeck && createMode === 'manual'}
            onSaveDeck={handleSaveDeck}
            onCancel={() => {
              setEditingDeckId(null);
              navigateTo(allDecks.length > 0 ? 'library' : 'home');
            }}
          />
        )}

        {screen === 'quiz' &&
          sessionDeckSnapshot &&
          sessionQuestions.length > 0 && (
            <QuizStage
              key={sessionKey}
              deckId={sessionDeckSnapshot.id}
              deckTitle={sessionDeckSnapshot.title}
              scope={activeScope}
              scopeTitle={activeScopeTitle}
              referenceLabel={sessionDeckSnapshot.referenceLabel}
              mode={mode}
              examDurationMinutes={examDurationMinutes}
              questions={sessionQuestions}
              bookmarkedIds={bookmarkedIds}
              resumedSession={resumedSessionSnapshot}
              onToggleBookmark={handleToggleBookmark}
              onFinish={handleFinishQuiz}
              onExit={handleExitQuiz}
            />
          )}

        {screen === 'results' && lastSummary && sessionDeckSnapshot && (
          <ResultsView
            scopeTitle={activeScopeTitle}
            deckTitle={sessionDeckSnapshot.title}
            referenceLabel={sessionDeckSnapshot.referenceLabel}
            summary={lastSummary}
            questions={sessionQuestions}
            answers={lastAnswers}
            bookmarkedIds={bookmarkedIds}
            onRetry={() => {
              if (
                activeScope === 'retry-wrong' ||
                activeScope === 'bookmarked-only'
              ) {
                startCustomQuestionsSession(
                  activeScope,
                  sessionQuestions,
                  sessionDeckSnapshot
                );
              } else {
                startQuizSession(activeScope, sessionDeckSnapshot);
              }
            }}
            onRetryWrong={(wrongQuestions) =>
              startCustomQuestionsSession(
                'retry-wrong',
                wrongQuestions,
                sessionDeckSnapshot
              )
            }
            onBackHome={() => navigateTo('home')}
            onOpenStudyHub={() => navigateTo('study')}
          />
        )}

        {screen === 'study' && (
          <StudyHubView
            key={`${activeDeck?.id ?? 'none'}-${studyInitialCategoryId ?? 'default'}`}
            deck={activeDeck}
            initialCategoryId={studyInitialCategoryId}
            onStartQuizFromStudy={(scope) =>
              startQuizSession(scope, activeDeck)
            }
            onOpenCreator={() => openCreator('upload')}
          />
        )}

        {screen === 'history' && (
          <HistoryView
            activeDeck={activeDeck}
            allDecks={allDecks}
            history={history}
            mastery={mastery}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onStartQuiz={(scope) => startQuizSession(scope, activeDeck)}
            onOpenStudyCategory={handleOpenStudyCategory}
            onPracticeBookmarked={(questions, targetDeck) =>
              startCustomQuestionsSession(
                'bookmarked-only',
                questions,
                targetDeck ?? activeDeck
              )
            }
            onClearHistory={handleClearHistory}
            onOpenCreator={() => openCreator('upload')}
          />
        )}
      </div>

      <footer className="no-print border-t border-slate-200 bg-white py-6 mt-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            {activeDeck
              ? `myQuis · Materi aktif: ${activeDeck.title} (${activeDeck.sourceLabel}).`
              : 'myQuis · Bank Materi & Bank Soal Interaktif · Penyimpanan Lokal Aman.'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => navigateTo('library')}
              className="hover:text-slate-900 transition-colors"
            >
              Pustaka &amp; Cadangan Data
            </button>
            <button
              type="button"
              onClick={() => navigateTo('study')}
              className="hover:text-slate-900 transition-colors"
            >
              Ringkasan Materi
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
