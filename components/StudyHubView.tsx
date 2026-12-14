'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  ExternalLink,
  FileText,
  Plus,
} from 'lucide-react';
import type { StudyDeck } from '../data/quiz-data';
import type { SessionScope } from '../lib/quiz-engine';
import { RichText } from './RichText';

interface StudyHubViewProps {
  deck: StudyDeck | null;
  initialCategoryId?: string | null;
  onStartQuizFromStudy: (scope: SessionScope) => void;
  onOpenCreator: () => void;
}

export function StudyHubView({
  deck,
  initialCategoryId,
  onStartQuizFromStudy,
  onOpenCreator,
}: StudyHubViewProps) {
  const modules = deck?.studyModules ?? [];
  const [activeId, setActiveId] = useState(() => {
    if (!deck || deck.studyModules.length === 0) return '';
    if (initialCategoryId) {
      const catIndex = deck.categories.findIndex((c) => c.id === initialCategoryId);
      const cat = catIndex >= 0 ? deck.categories[catIndex] : null;
      const matched =
        (catIndex >= 0 ? deck.studyModules[catIndex] : null) ??
        (cat
          ? deck.studyModules.find(
              (m) =>
                m.badgeLabel.toLowerCase() === cat.code.toLowerCase() ||
                m.title.toLowerCase().includes(cat.title.toLowerCase())
            )
          : null);
      if (matched) return matched.id;
    }
    return deck.studyModules[0].id;
  });
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  if (!deck || modules.length === 0) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center space-y-4">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Ringkasan Materi Belum Tersedia
          </h1>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-slate-600">
            Unggah dokumen belajar (.pdf, .txt, atau .md), tempel catatan, atau
            buat paket soal manual agar ringkasan konsep tiap bab tersusun di sini.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenCreator}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Materi Pertama</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  const activeIndex = modules.findIndex((m) => m.id === activeId);
  const safeIndex = activeIndex >= 0 ? activeIndex : 0;
  const activeModule = modules[safeIndex] ?? modules[0];

  const handlePracticeTopic = () => {
    const matchedCategory = deck.categories[safeIndex] ?? deck.categories[0];
    onStartQuizFromStudy(matchedCategory ? matchedCategory.id : 'full-deck');
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            {deck.sourceLabel} · {deck.title}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
            Ringkasan Materi &amp; {deck.referenceLabel}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Peta konsep terstruktur tiap bab untuk meninjau intisari materi
            sebelum mulai berlatih soal.
          </p>
        </div>

        {deck.sourcePdfUrl && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowPdfPreview((p) => !p)}
              aria-expanded={showPdfPreview}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <FileText
                className="h-4 w-4 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                {showPdfPreview ? 'Tutup Pembaca PDF' : 'Lihat Dokumen PDF'}
              </span>
            </button>

            <a
              href={deck.sourcePdfUrl}
              download={deck.sourceFileName ?? 'Modul_Materi.pdf'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <span>Unduh PDF</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>

      {showPdfPreview && deck.sourcePdfUrl && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">
              Dokumen Sumber ({deck.sourceFileName ?? deck.title})
            </p>
            <button
              type="button"
              onClick={() => setShowPdfPreview(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Tutup
            </button>
          </div>
          <iframe
            src={deck.sourcePdfUrl}
            title={`Modul PDF ${deck.title}`}
            className="h-[520px] w-full rounded-xl border border-slate-200"
          />
        </section>
      )}

      {/* Chapter Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Pilih topik materi"
        className="mt-8 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5"
      >
        {modules.map((mod) => {
          const isSelected = mod.id === activeModule.id;
          return (
            <button
              key={mod.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveId(mod.id)}
              className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                isSelected
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mod.badgeLabel}
            </button>
          );
        })}
      </div>

      {/* Active Study Panel */}
      <motion.section
        key={activeModule.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {activeModule.badgeLabel} · Bagian {activeModule.kitabPages}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-900">
              {activeModule.title}
            </h2>
            <div className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-600">
              <RichText content={activeModule.summary} />
            </div>
          </div>

          <button
            type="button"
            onClick={handlePracticeTopic}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Latihan Soal Topik Ini</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Key Points Grid */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {activeModule.keyPoints.map((point, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
            >
              <h3 className="text-sm font-bold text-slate-900">
                0{idx + 1}. {point.heading}
              </h3>
              <div className="mt-2 text-sm leading-relaxed text-slate-700">
                <RichText content={point.detail} />
              </div>
            </div>
          ))}
        </div>

        {/* Highlight Reference */}
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <BookOpenCheck
              className="h-4 w-4 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              {deck.referenceLabel} · {activeModule.dalilHighlight.source}
            </span>
          </div>
          <div className="mt-2 text-sm italic leading-relaxed text-emerald-950">
            <RichText content={activeModule.dalilHighlight.quote} />
          </div>
          <div className="mt-2.5 text-xs font-medium text-emerald-900 flex flex-wrap items-baseline gap-1">
            <span>Intisari:</span>
            <RichText content={activeModule.dalilHighlight.takeaway} inline />
          </div>
        </div>
      </motion.section>
    </main>
  );
}
