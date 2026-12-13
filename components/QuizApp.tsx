'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { BookOpen, FolderOpen, Play } from 'lucide-react';
import type { QuizQuestion, StudyDeck } from '../data/quiz-data';
import {
  loadCustomDecksFromBrowser,
  mergeBackupData,
  saveCustomDecksToBrowser,
  type BackupBundle,
} from '../lib/deck-store';
import {
  computeCategoryMastery,
  getScopeTitle,
  selectQuestionsForSession,
  summarizeQuizSession,
  type AnswerRecord,
  type QuizHistoryEntry,
  type QuizMode,
  type QuizResultSummary,
  type SessionScope,
} from '../lib/quiz-engine';
import { HeaderNav, type AppScreen } from './HeaderNav';
import { HomeDashboard } from './HomeDashboard';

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
  const [customDecks, setCustomDecks] = useState<StudyDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string>('');
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [createMode, setCreateMode] = useState<'upload' | 'manual'>('upload');
  const [activeScope, setActiveScope] = useState<SessionScope>('full-deck');
  const [sessionKey, setSessionKey] = useState(0);
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [sessionDeckSnapshot, setSessionDeckSnapshot] =
    useState<StudyDeck | null>(null);
  const [lastAnswers, setLastAnswers] = useState<AnswerRecord[]>([]);
  const [lastSummary, setLastSummary] = useState<QuizResultSummary | null>(null);
  const [history, setHistory] = useState<QuizHistoryEntry[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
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

  // Hydrate persisted history, bookmarks, saved decks, active deck, and ?autostart=1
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
          const rawBookmarks = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
          if (rawBookmarks) {
            const parsedB = JSON.parse(rawBookmarks);
            if (Array.isArray(parsedB)) {
              loadedBookmarks = parsedB;
            }
          }
          const rawActive = window.localStorage.getItem(ACTIVE_DECK_STORAGE_KEY);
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

        setHistory(loadedHistory);
        setBookmarkedIds(loadedBookmarks);
        setCustomDecks(loadedCustom);
        setActiveDeckId(resolvedDeck?.id ?? '');

        const params = new URLSearchParams(window.location.search);
        if (
          params.get('autostart') === '1' &&
          resolvedDeck &&
          resolvedDeck.questions.length > 0
        ) {
          const qs = selectQuestionsForSession(
            resolvedDeck.questions,
            'full-deck',
            { shuffle: false }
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

  const startQuizSession = (
    scope: SessionScope,
    targetDeck: StudyDeck | null = activeDeck
  ) => {
    if (!targetDeck || targetDeck.questions.length === 0) return;
    const shouldShuffle = scope === 'mixed-all';
    const qs = selectQuestionsForSession(targetDeck.questions, scope, {
      shuffle: shouldShuffle,
    });
    if (qs.length === 0) return;
    setActiveScope(scope);
    setSessionDeckSnapshot(targetDeck);
    setSessionQuestions(qs);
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
    setActiveScope(scope);
    setSessionDeckSnapshot(targetDeck);
    setSessionQuestions(targetQuestions);
    setLastAnswers([]);
    setLastSummary(null);
    setSessionKey((k) => k + 1);
    setScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinishQuiz = (answers: AnswerRecord[]) => {
    if (!sessionDeckSnapshot) return;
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
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const navigateTo = (nextScreen: AppScreen) => {
    if (nextScreen === 'create') {
      setEditingDeckId(null);
      setCreateMode('upload');
    } else if (screen === 'create') {
      setEditingDeckId(null);
    }
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'auto' });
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
    setScreen(isEdit ? 'library' : 'home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectDeck = (deckId: string) => {
    setActiveDeckId(deckId);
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
  };

  const handleDeleteDeck = (deckId: string) => {
    const remaining = customDecks.filter((d) => d.id !== deckId);
    setCustomDecks(remaining);
    if (activeDeckId === deckId) {
      setActiveDeckId(remaining[0]?.id ?? '');
    }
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

    return {
      addedDecks: merged.addedDecks,
      addedHistory: merged.addedHistory,
    };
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

      {/* Workspace Active Deck Switcher Bar (hidden when library is empty) */}
      {showWorkspaceBar && activeDeck && (
        <div className="border-b border-slate-200 bg-slate-100/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                <BookOpen className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Materi Aktif:</span>
              </span>

              <select
                aria-label="Pilih materi kuis aktif"
                value={activeDeck.id}
                onChange={(e) => setActiveDeckId(e.target.value)}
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
            onStartQuiz={(scope) => startQuizSession(scope, activeDeck)}
            onOpenStudyHub={() => navigateTo('study')}
            onOpenHistory={() => navigateTo('history')}
            onOpenLibrary={() => navigateTo('library')}
            onOpenCreator={() => openCreator('upload')}
            onOpenManualCreator={() => openCreator('manual')}
            history={history}
            mastery={mastery}
            bookmarkCount={bookmarkedIds.length}
          />
        )}

        {screen === 'library' && (
          <LibraryView
            decks={allDecks}
            activeDeckId={activeDeck?.id ?? ''}
            history={history}
            bookmarks={bookmarkedIds}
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
              scopeTitle={activeScopeTitle}
              referenceLabel={sessionDeckSnapshot.referenceLabel}
              mode={mode}
              questions={sessionQuestions}
              bookmarkedIds={bookmarkedIds}
              onToggleBookmark={handleToggleBookmark}
              onFinish={handleFinishQuiz}
              onExit={() => navigateTo('home')}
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
            deck={activeDeck}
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

      <footer className="border-t border-slate-200 bg-white py-6 mt-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            {activeDeck
              ? `myQuis · Materi aktif: ${activeDeck.title} (${activeDeck.sourceLabel}).`
              : 'myQuis · Bank Materi & Bank Soal Interaktif · Penyimpanan Lokal Aman.'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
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
    </div>
  );
}
