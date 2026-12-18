// Binary min-heaps stored in arrays (index 0 = root, children of i at 2i+1 and 2i+2).
// Build-heap: the array after sift-down at each internal index, from the last one up to the root.
// Extract-min: the array after each extraction.
import { summarize, type Diagnosis, type Finding } from './types';

type Sift = (a: number[], i: number) => number[];

const siftWith = (pickChild: (a: number[], i: number, n: number) => number, levels = Infinity, less = (x: number, y: number) => x < y): Sift =>
  (a0, i0) => {
    const a = a0.slice();
    let i = i0, lv = 0;
    while (lv < levels) {
      const c = pickChild(a, i, a.length);
      if (c < 0 || !less(a[c], a[i])) break;
      [a[i], a[c]] = [a[c], a[i]];
      i = c; lv++;
    }
    return a;
  };
const smaller = (a: number[], i: number, n: number) => {
  const l = 2 * i + 1, r = l + 1;
  if (l >= n) return -1;
  return r < n && a[r] < a[l] ? r : l;
};
const larger = (a: number[], i: number, n: number) => {
  const l = 2 * i + 1, r = l + 1;
  if (l >= n) return -1;
  return r < n && a[r] > a[l] ? r : l;
};
// first child that is smaller than the parent, left before right
const firstSmaller = (a: number[], i: number, n: number) => {
  const l = 2 * i + 1, r = l + 1;
  if (l < n && a[l] < a[i]) return l;
  if (r < n && a[r] < a[i]) return r;
  return -1;
};

export const SIFT: Record<string, Sift> = {
  correct: siftWith(smaller),
  ONE_LEVEL: siftWith(smaller, 1),
  FIRST_CHILD: siftWith(firstSmaller),
  MAX: siftWith(larger, Infinity, (x, y) => x > y),
};

const lastInternal = (n: number) => Math.floor(n / 2) - 1;
export const buildSteps = (n: number) => lastInternal(n) + 1;

// ---------------- build-heap ----------------
export function buildRows(a0: number[], policy = 'correct'): number[][] {
  const rows: number[][] = [];
  let a = a0;
  const n = a0.length;
  for (let k = 0; k < buildSteps(n); k++) {
    const i = policy === 'BH_FORWARD' ? k : lastInternal(n) - k;
    const fn = policy === 'BH_ONE_LEVEL' ? SIFT.ONE_LEVEL : policy === 'BH_FIRST_CHILD' ? SIFT.FIRST_CHILD : policy === 'BH_MAX' ? SIFT.MAX : SIFT.correct;
    a = fn(a, i);
    rows.push(a);
  }
  return rows;
}

const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const multiset = (a: number[]) => a.slice().sort((x, y) => x - y).join(',');
const diffCells = (a: number[], b: number[]) => a.map((x, j) => (x !== b[j] ? String(j) : '')).filter(Boolean);

export function diagnoseBuild(a0: number[], rows: number[][]): Diagnosis {
  const findings: Finding[] = [];
  const n = a0.length;
  let prev = a0;
  rows.forEach((row, k) => {
    const step = k + 1;
    const i = lastInternal(n) - k;
    const exp = i >= 0 ? SIFT.correct(prev, i) : prev;
    if (!same(row, exp)) {
      const d = { prev, got: row, expected: exp, i, k };
      const cells = diffCells(row, exp);
      if (multiset(row) !== multiset(prev)) findings.push({ step, part: 'relax', code: 'H_COPY', kind: 'slip', cells, d });
      else {
        const codes: string[] = [];
        if (k !== i && k <= lastInternal(n) && same(row, SIFT.correct(prev, k))) codes.push('BH_FORWARD');
        if (i >= 0 && same(row, SIFT.ONE_LEVEL(prev, i))) codes.push('BH_ONE_LEVEL');
        if (i >= 0 && same(row, SIFT.FIRST_CHILD(prev, i))) codes.push('BH_FIRST_CHILD');
        if (i >= 0 && same(row, SIFT.MAX(prev, i))) codes.push('BH_MAX');
        if (codes.length) findings.push({ step, part: 'relax', code: codes[0], kind: 'concept', also: codes.slice(1), cells, d });
        else findings.push({ step, part: 'relax', code: 'H_SLIP', kind: 'slip', cells, d });
      }
    }
    prev = row;
  });
  if (rows.length < buildSteps(n)) findings.push({ step: rows.length + 1, part: 'stop', code: 'H_STOPPED_EARLY', kind: 'slip', cells: [], d: { left: buildSteps(n) - rows.length } });
  const truth = buildRows(a0).at(-1) ?? a0;
  return summarize(findings, same(prev, truth), rows.length);
}

// ---------------- extract-min ----------------
type Extract = (a: number[]) => number[];
const moveLast = (a: number[]) => { const r = a.slice(); const last = r.pop()!; if (r.length) r[0] = last; return r; };
export const EXTRACT: Record<string, Extract> = {
  correct: (a) => SIFT.correct(moveLast(a), 0),
  EM_SHIFT: (a) => a.slice(1),
  EM_NO_SIFT: (a) => moveLast(a),
  EM_ONE_LEVEL: (a) => SIFT.ONE_LEVEL(moveLast(a), 0),
  EM_FIRST_CHILD: (a) => SIFT.FIRST_CHILD(moveLast(a), 0),
};
export const EXTRACT_BUGS = ['EM_SHIFT', 'EM_NO_SIFT', 'EM_ONE_LEVEL', 'EM_FIRST_CHILD'];
export const EXTRACTIONS = 3;

export function extractRows(h0: number[], policy = 'correct', count = EXTRACTIONS): number[][] {
  const rows: number[][] = [];
  let a = h0;
  for (let k = 0; k < count; k++) { a = EXTRACT[policy](a); rows.push(a); }
  return rows;
}

export function diagnoseExtract(h0: number[], rows: number[][]): Diagnosis {
  const findings: Finding[] = [];
  let prev = h0;
  rows.forEach((row, k) => {
    const step = k + 1;
    const exp = EXTRACT.correct(prev);
    if (!same(row, exp)) {
      const d = { prev, got: row, expected: exp, min: Math.min(...prev), last: prev[prev.length - 1] };
      const cells = diffCells(row, exp);
      const want = prev.slice(); want.splice(want.indexOf(Math.min(...prev)), 1);
      if (row.length !== exp.length || multiset(row) !== multiset(want)) findings.push({ step, part: 'relax', code: 'H_COPY_EXTRACT', kind: 'slip', cells, d });
      else {
        const codes = EXTRACT_BUGS.filter((b) => same(row, EXTRACT[b](prev)));
        if (codes.length) findings.push({ step, part: 'relax', code: codes[0], kind: 'concept', also: codes.slice(1), cells, d });
        else findings.push({ step, part: 'relax', code: 'H_SLIP', kind: 'slip', cells, d });
      }
    }
    prev = row;
  });
  if (rows.length < EXTRACTIONS) findings.push({ step: rows.length + 1, part: 'stop', code: 'H_STOPPED_EARLY', kind: 'slip', cells: [], d: { left: EXTRACTIONS - rows.length } });
  const truth = extractRows(h0).at(-1)!;
  return summarize(findings, same(prev, truth), rows.length);
}

/** A valid min-heap to extract from. */
export function heapify(a: number[]): number[] {
  return buildRows(a).at(-1) ?? a;
}
