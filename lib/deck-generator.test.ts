import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuizGenerationPrompt,
  buildQuizSystemInstruction,
  clampQuestionCount,
  extractJsonPayload,
  MAX_UPLOAD_BYTES,
  sanitizeFocusMode,
  sanitizeOptionalInput,
  validateUploadedDocumentMeta,
} from './deck-generator.ts';

test('validateUploadedDocumentMeta accepts pdf, txt, and md within size limit', () => {
  const pdf = validateUploadedDocumentMeta({
    name: 'Modul_Biologi.PDF',
    size: 1024 * 500,
    type: 'application/pdf',
  });
  assert.equal(pdf.ok, true);
  if (pdf.ok) {
    assert.equal(pdf.meta.kind, 'pdf');
    assert.equal(pdf.meta.mimeType, 'application/pdf');
  }

  const md = validateUploadedDocumentMeta({
    name: 'catatan_kuliah.md',
    size: 2048,
    type: 'text/markdown',
  });
  assert.equal(md.ok, true);
  if (md.ok) {
    assert.equal(md.meta.kind, 'text');
    assert.equal(md.meta.mimeType, 'text/plain');
  }
});

test('validateUploadedDocumentMeta rejects unsupported formats, empty files, and oversized files', () => {
  const empty = validateUploadedDocumentMeta({
    name: 'kosong.pdf',
    size: 0,
  });
  assert.equal(empty.ok, false);

  const tooBig = validateUploadedDocumentMeta({
    name: 'besar.pdf',
    size: MAX_UPLOAD_BYTES + 1,
  });
  assert.equal(tooBig.ok, false);

  const unsupported = validateUploadedDocumentMeta({
    name: 'gambar.png',
    size: 1000,
    type: 'image/png',
  });
  assert.equal(unsupported.ok, false);
});

test('clampQuestionCount, sanitizeFocusMode, and sanitizeOptionalInput bound inputs safely', () => {
  assert.equal(clampQuestionCount('20'), 20);
  assert.equal(clampQuestionCount('99'), 25);
  assert.equal(clampQuestionCount('2'), 5);
  assert.equal(clampQuestionCount('abc'), 15);

  assert.equal(sanitizeFocusMode('hots'), 'hots');
  assert.equal(sanitizeFocusMode('conceptual'), 'conceptual');
  assert.equal(sanitizeFocusMode('other'), 'mixed');

  assert.equal(sanitizeOptionalInput('-'), undefined);
  assert.equal(sanitizeOptionalInput('   '), undefined);
  assert.equal(sanitizeOptionalInput('Bahasa Indonesia'), 'Bahasa Indonesia');
});

test('extractJsonPayload handles raw JSON, markdown-fenced JSON, and leading/trailing chatter', () => {
  const raw = extractJsonPayload('{"title":"Uji"}') as { title: string };
  assert.equal(raw.title, 'Uji');

  const fenced = extractJsonPayload('```json\n{"title":"Fenced"}\n```') as {
    title: string;
  };
  assert.equal(fenced.title, 'Fenced');

  const noisy = extractJsonPayload(
    'Berikut hasil penyusunan paket soal:\n{"title":"Recovered","count":10}\nSemoga membantu.'
  ) as { title: string; count: number };
  assert.equal(noisy.title, 'Recovered');
  assert.equal(noisy.count, 10);
});

test('buildQuizSystemInstruction and buildQuizGenerationPrompt enforce quality rules and parameters', () => {
  const sys = buildQuizSystemInstruction();
  assert.match(sys, /myQuis/);
  assert.match(sys, /Fakta Terikat Sumber/i);
  assert.match(sys, /5 opsi/i);

  const prompt = buildQuizGenerationPrompt({
    fileName: 'ekonomi_mikro.pdf',
    customTitle: 'Ekonomi Mikro Bab 1',
    questionCount: 15,
    focus: 'hots',
    referenceLabel: 'Teori & Kurva',
  });

  assert.match(prompt, /ekonomi_mikro\.pdf/);
  assert.match(prompt, /Ekonomi Mikro Bab 1/);
  assert.match(prompt, /TEPAT 15 butir/);
  assert.match(prompt, /Teori & Kurva/);
  assert.match(prompt, /HOTS \(C4–C6\)/);
});
