// Insertion, selection and bubble sort: the student writes the array after each pass.
// Each pass is judged from the student's own previous row; wrong rows are matched against
// buggy passes AND against the other two sorting algorithms (algorithm confusion).
import { summarize, type Diagnosis, type Finding } from './types';

export type SortAlgo = 'insertion' | 'selection' | 'bubble';
type Pass = (a: number[], k: number) => number[];

const insertion: Pass = (a, k) => {
  const r = a.slice();
  const x = r[k + 1];
  let j = k;
  while (j >= 0 && r[j] > x) { r[j + 1] = r[j]; j--; }
  r[j + 1] = x;
  return r;
};
const selection: Pass = (a, k) => {
  const r = a.slice();
  let m = k;
  for (let j = k + 1; j < r.length; j++) if (r[j] < r[m]) m = j;
  [r[k], r[m]] = [r[m], r[k]];
  return r;
};
const bubble: Pass = (a, k) => {
  const r = a.slice();
  for (let j = 0; j < r.length - 1 - k; j++) if (r[j] > r[j + 1]) [r[j], r[j + 1]] = [r[j + 1], r[j]];
  return r;
};

export const PASS: Record<string, Pass> = {
  insertion, selection, bubble,
  // insertion: moves the new element only one place left
  IS_ONE_STEP: (a, k) => { const r = a.slice(); if (r[k] > r[k + 1]) [r[k], r[k + 1]] = [r[k + 1], r[k]]; return r; },
  // insertion: swaps the new element with the first larger one instead of shifting
  IS_SWAP_NOT_SHIFT: (a, k) => {
    const r = a.slice();
    const x = r[k + 1];
    const p = r.slice(0, k + 1).findIndex((y) => y > x);
    if (p >= 0) [r[p], r[k + 1]] = [r[k + 1], r[p]];
    return r;
  },
  // selection: swaps every time a smaller element is seen during the scan
  SS_SWAP_EVERY: (a, k) => { const r = a.slice(); for (let j = k + 1; j < r.length; j++) if (r[j] < r[k]) [r[k], r[j]] = [r[j], r[k]]; return r; },
  // selection: shifts the others right instead of swapping
  SS_SHIFT: (a, k) => {
    const r = a.slice();
    let m = k;
    for (let j = k + 1; j < r.length; j++) if (r[j] < r[m]) m = j;
    const [x] = r.splice(m, 1);
    r.splice(k, 0, x);
    return r;
  },
  // bubble: stops the pass after the first swap
  BS_ONE_SWAP: (a, k) => { const r = a.slice(); for (let j = 0; j < r.length - 1 - k; j++) if (r[j] > r[j + 1]) { [r[j], r[j + 1]] = [r[j + 1], r[j]]; break; } return r; },
  // bubble: after a swap, jumps past the next comparison
  BS_SKIP_AFTER_SWAP: (a, k) => { const r = a.slice(); for (let j = 0; j < r.length - 1 - k; j++) if (r[j] > r[j + 1]) { [r[j], r[j + 1]] = [r[j + 1], r[j]]; j++; } return r; },
};

export const SORT_BUGS: Record<SortAlgo, string[]> = {
  insertion: ['IS_ONE_STEP', 'IS_SWAP_NOT_SHIFT', 'SORT_AS_SELECTION', 'SORT_AS_BUBBLE'],
  selection: ['SS_SWAP_EVERY', 'SS_SHIFT', 'SORT_AS_INSERTION', 'SORT_AS_BUBBLE'],
  bubble: ['BS_ONE_SWAP', 'BS_SKIP_AFTER_SWAP', 'SORT_AS_INSERTION', 'SORT_AS_SELECTION'],
};
const passOf = (code: string): Pass => PASS[code.startsWith('SORT_AS_') ? code.slice(8).toLowerCase() : code];

export const passCount = (n: number) => n - 1;
const isSorted = (a: number[]) => a.every((x, i) => i === 0 || a[i - 1] <= x);
const sameMultiset = (a: number[], b: number[]) => a.length === b.length && a.slice().sort((x, y) => x - y).every((x, i) => x === b.slice().sort((p, q) => p - q)[i]);

export function sortRows(algo: SortAlgo, a0: number[], policy = 'correct'): number[][] {
  const fn = policy === 'correct' ? PASS[algo] : passOf(policy);
  const rows: number[][] = [];
  let a = a0;
  for (let k = 0; k < passCount(a0.length); k++) { a = fn(a, k); rows.push(a); }
  return rows;
}

export function diagnoseSort(algo: SortAlgo, a0: number[], rows: number[][]): Diagnosis {
  const findings: Finding[] = [];
  let prev = a0;
  rows.forEach((row, i) => {
    const step = i + 1;
    const exp = PASS[algo](prev, i);
    const cells = row.map((x, j) => (x !== exp[j] ? String(j) : '')).filter(Boolean);
    if (cells.length) {
      const d = { prev: prev.slice(), got: row.slice(), expected: exp, k: i, algo };
      if (!sameMultiset(row, prev)) findings.push({ step, part: 'relax', code: 'S_COPY', kind: 'slip', cells, d });
      else {
        const codes = SORT_BUGS[algo].filter((b) => { const o = passOf(b)(prev, i); return o.every((x, j) => x === row[j]); });
        if (codes.length) findings.push({ step, part: 'relax', code: codes[0], kind: 'concept', also: codes.slice(1), cells, d });
        else findings.push({ step, part: 'relax', code: 'S_SLIP', kind: 'slip', cells, d });
      }
    }
    prev = row;
  });
  if (rows.length < passCount(a0.length) && !isSorted(prev))
    findings.push({ step: rows.length + 1, part: 'stop', code: 'S_STOPPED_EARLY', kind: 'slip', cells: [], d: { left: passCount(a0.length) - rows.length } });
  const truth = a0.slice().sort((x, y) => x - y);
  const last = rows.length ? rows[rows.length - 1] : a0;
  return summarize(findings, last.every((x, j) => x === truth[j]), rows.length);
}

export function sortDivergence(algo: SortAlgo, a0: number[], rows: number[][]): number {
  let prev = a0;
  for (let i = 0; i < rows.length; i++) {
    const exp = PASS[algo](prev, i);
    if (exp.some((x, j) => x !== rows[i][j])) return i + 1;
    prev = rows[i];
  }
  return 0;
}
