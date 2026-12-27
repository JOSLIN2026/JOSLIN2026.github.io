// Fieldbook v1, shared with the standalone app through JSON import and export.
// No respondent data is sent to GitHub Pages, the ESP32 or the local server.
import { questions } from './survey-questions.js';

export const storageKey = 'skido-fieldbook.v1';
export const choices = q => typeof q.kind === 'object';
export const numeric = q => ['money', 'year'].includes(q.kind);
export const answered = (a, k) => Object.hasOwn(a, k) && typeof a[k] === 'string' && !!a[k].trim();
export const complete = rows => rows.filter(r => r.state === 'done');
export const ready = a => [0, 1, 2].every(page =>
  questions.some(q => q.page === page && q.show(a) && answered(a, q.key))
);

export function validNumber(q, value) {
  if (!/^\d+$/.test(value)) return false;
  const n = Number(value);
  return q.kind === 'year'
    ? n >= 1900 && n <= new Date().getFullYear()
    : n >= 0 && n <= 99999999;
}

export function newInterview(lang) {
  const id = 's' + Array.from(crypto.getRandomValues(new Uint8Array(12)),
    b => b.toString(16).padStart(2, '0')).join('');
  const created = new Date().toISOString();
  return { id, lang, created, updated: created, consent: true, step: 0, state: 'draft', a: {} };
}

function validRecord(r) {
  if (!r || typeof r.id !== 'string' || !/^s[0-9a-f]{24}$/.test(r.id) ||
      !['done', 'draft'].includes(r.state) || r.consent !== true ||
      !['en', 'ml'].includes(r.lang) || !Number.isInteger(r.step) || r.step < 0 || r.step > 3 ||
      !r.a || typeof r.a !== 'object' || Array.isArray(r.a)) return false;
  if (![r.created, r.updated].every(d => typeof d === 'string' && Number.isFinite(Date.parse(d)))) return false;
  for (const [key, value] of Object.entries(r.a)) {
    const q = questions.find(item => item.key === key);
    if (!q || !q.show(r.a) || typeof value !== 'string') return false;
    if (choices(q) && !Object.hasOwn(q.kind, value)) return false;
    if (numeric(q) && !validNumber(q, value)) return false;
    if (value.length > (q.kind === 'text' ? 60 : 600)) return false;
  }
  return r.state === 'draft' || ready(r.a);
}

export function readRows() {
  const rows = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(rows) || !rows.every(validRecord) ||
      new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Invalid survey storage');
  return rows;
}

export function writeRows(previous, next) {
  if (JSON.stringify(readRows()) !== JSON.stringify(previous)) throw Error('Survey changed in another tab');
  if (!next.every(validRecord)) throw Error('Invalid survey');
  localStorage.setItem(storageKey, JSON.stringify(next));
}

export function mergeBackup(rows, file) {
  if (file?.format !== storageKey || !Array.isArray(file.records) || !file.records.every(validRecord))
    throw Error('Invalid Fieldbook file');
  const ids = new Set(rows.map(r => r.id));
  const extra = file.records.filter(r => {
    if (ids.has(r.id)) return false;
    ids.add(r.id);
    return true;
  });
  return {
    merged: [...rows, ...extra].sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated)),
    added: extra.length,
    duplicates: file.records.length - extra.length,
  };
}

// Recompute from completed records after every change. Omitted answers and questions
// skipped by conditional logic do not contribute to the denominator. Keep ₹0.
export function summarize(rows) {
  const records = complete(rows);
  const fields = {};
  for (const q of questions) {
    const eligible = records.filter(r => q.show(r.a));
    const values = eligible.filter(r => answered(r.a, q.key)).map(r => r.a[q.key]);
    const counts = {};
    if (choices(q)) for (const value of values) counts[value] = (counts[value] || 0) + 1;
    const n = values.length;
    let median = null;
    if (n && numeric(q)) {
      const sorted = values.map(Number).sort((a, b) => a - b);
      median = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
    }
    fields[q.key] = { eligible: eligible.length, n, values, counts, median };
  }
  return { total: records.length, drafts: rows.length - records.length, fields };
}

export function surveyCSV(rows) {
  const english = s => s.split('|')[0];
  const header = ['Interview ID', 'Started (UTC)', 'Saved (UTC)', 'Interview start language',
    'Verbal consent', ...questions.map(q => english(q.title))];
  const lines = complete(rows).map(r => [
    r.id, r.created, r.updated, r.lang, 'Yes',
    ...questions.map(q => {
      if (!answered(r.a, q.key)) return '';
      const value = r.a[q.key];
      return choices(q) ? english(q.kind[value]) : value;
    }),
  ]);
  // Treat user-entered text as text even if a spreadsheet would evaluate it.
  const cell = value => '"' + (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" : '') +
    String(value).replaceAll('"', '""') + '"';
  return '\uFEFF' + [header, ...lines].map(line => line.map(cell).join(',')).join('\r\n');
}
