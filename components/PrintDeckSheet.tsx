'use client';

import React, { useState } from 'react';
import { ArrowLeft, CheckSquare, Printer, Square } from 'lucide-react';
import type { StudyDeck } from '../data/quiz-data';
import { RichText } from './RichText';

interface PrintDeckSheetProps {
  deck: StudyDeck;
  onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function PrintDeckSheet({ deck, onClose }: PrintDeckSheetProps) {
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [includeExplanations, setIncludeExplanations] = useState(true);

  const categoryMap = new Map(deck.categories.map((c) => [c.id, c]));

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 print-only-container">
      {/* Screen-only toolbar */}
      <div className="no-print mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Pustaka Materi</span>
          </button>
          <h1 className="mt-2 font-display text-xl font-bold text-slate-900">
            Pratinjau Cetak Lembar Soal
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Atur apakah kunci jawaban dan pembahasan ikut dicetak bersama soal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIncludeAnswerKey((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
          >
            {includeAnswerKey ? (
              <CheckSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            ) : (
              <Square className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
            <span>Sertakan Kunci Jawaban</span>
          </button>

          {includeAnswerKey && (
            <button
              type="button"
              onClick={() => setIncludeExplanations((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              {includeExplanations ? (
                <CheckSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <Square className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
              <span>Sertakan Pembahasan</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 print-only-container space-y-8">
        <header className="border-b-2 border-slate-900 pb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              myQuis · Lembar Latihan &amp; Evaluasi
            </p>
            <p className="font-mono text-xs text-slate-600">
              {deck.questions.length} Butir Soal · {deck.categories.length} Topik
            </p>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
            {deck.title}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Sumber: {deck.sourceLabel} · {deck.subtitle}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 text-xs text-slate-700 sm:grid-cols-3">
            <div>Nama: ________________________________</div>
            <div>Kelas / Program: _____________________</div>
            <div>Tanggal: _____________________________</div>
          </div>
        </header>

        {/* Questions List */}
        <section className="space-y-6">
          {deck.questions.map((q, idx) => {
            const cat = categoryMap.get(q.categoryId);
            return (
              <div
                key={q.id}
                className="print-avoid-break border-b border-slate-100 pb-5 last:border-b-0"
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
                  <span className="font-mono font-bold text-slate-800">
                    No. {idx + 1}
                  </span>
                  {cat && <span>· {cat.title}</span>}
                  <span>· {q.difficulty}</span>
                </div>

                <div className="text-sm font-medium leading-relaxed text-slate-900">
                  <RichText content={q.prompt} />
                </div>

                <ul className="mt-3 space-y-1.5 pl-1">
                  {q.options.map((opt, optIdx) => (
                    <li
                      key={optIdx}
                      className="flex items-start gap-2.5 text-sm text-slate-800"
                    >
                      <span className="font-mono text-xs font-bold text-slate-700 pt-0.5 shrink-0">
                        {OPTION_LETTERS[optIdx]}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <RichText content={opt} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        {/* Answer Key & Explanations Section */}
        {includeAnswerKey && (
          <section className="print-page-break border-t-2 border-slate-900 pt-6 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Lampiran Pengajar &amp; Belajar Mandiri
              </p>
              <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                Kunci Jawaban{includeExplanations ? ' & Pembahasan' : ''}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {deck.questions.map((q, idx) => (
                <div
                  key={`key-${q.id}`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-800"
                >
                  <span className="font-semibold">{idx + 1}.</span>{' '}
                  <span className="font-bold text-emerald-800">
                    {OPTION_LETTERS[q.correctIndex] ?? 'A'}
                  </span>
                </div>
              ))}
            </div>

            {includeExplanations && (
              <div className="space-y-4 pt-2">
                {deck.questions.map((q, idx) => (
                  <div
                    key={`exp-${q.id}`}
                    className="print-avoid-break rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-xs leading-relaxed text-slate-800"
                  >
                    <p className="font-semibold text-slate-900">
                      Soal {idx + 1} · Kunci:{' '}
                      {OPTION_LETTERS[q.correctIndex] ?? 'A'} ({q.dalilRef})
                    </p>
                    <div className="mt-1.5 text-slate-700">
                      <RichText content={q.explanation} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </article>
    </div>
  );
}
