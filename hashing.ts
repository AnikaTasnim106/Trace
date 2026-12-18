// Open addressing: the student writes the slot where each key ends up.
// h1(k) = k mod m;  linear: (h1 + i) mod m;  quadratic: (h1 + i²) mod m;
// double: (h1 + i·h2) mod m with h2(k) = 1 + (k mod (m − 1)).
import { summarize, type Diagnosis, type Finding } from './types';

export type Method = 'linear' | 'quadratic' | 'double';
export type HashSpec = { m: number; method: Method; keys: number[] };

const mod = (x: number, m: number) => ((x % m) + m) % m;
export const h1 = (k: number, m: number) => mod(k, m);
export const h2 = (k: number, m: number) => 1 + mod(k, m - 1);

type Probe = (k: number, i: number, m: number, prev: number) => number;
const PROBES: Record<string, Probe> = {
  linear: (k, i, m) => mod(h1(k, m) + i, m),
  quadratic: (k, i, m) => mod(h1(k, m) + i * i, m),
  double: (k, i, m) => mod(h1(k, m) + i * h2(k, m), m),
  // quadratic, but each jump is added to the previous probe (h, h+1, h+1+4, ...)
  H_QUAD_CUMULATIVE: (k, i, m, prev) => (i === 0 ? h1(k, m) : mod(prev + i * i, m)),
  // double hashing with the roles of h1 and h2 swapped
  H_DOUBLE_SWAPPED: (k, i, m) => mod(h2(k, m) + i * h1(k, m), m),
  // double hashing with h2 = k mod (m − 1), forgetting the + 1
  H_DOUBLE_NO_PLUS1: (k, i, m) => mod(h1(k, m) + i * mod(k, m - 1), m),
};

export const HASH_BUGS: Record<Method, string[]> = {
  linear: ['H_OVERWRITE', 'H_SKIP_HOME'],
  quadratic: ['H_OVERWRITE', 'H_SKIP_HOME', 'H_LINEAR_INSTEAD', 'H_QUAD_CUMULATIVE'],
  double: ['H_OVERWRITE', 'H_SKIP_HOME', 'H_LINEAR_INSTEAD', 'H_DOUBLE_SWAPPED', 'H_DOUBLE_NO_PLUS1'],
};

/** Probe sequence (first m probes) for a key under a rule. */
export function probeSeq(rule: string, k: number, m: number): number[] {
  const seq: number[] = [];
  let prev = 0;
  for (let i = 0; i < m; i++) { prev = PROBES[rule](k, i, m, prev); seq.push(prev); }
  return seq;
}

/** Where a key lands, given the occupied slots, under a policy. Null if no free slot is found. */
export function place(spec: HashSpec, k: number, occ: Set<number>, policy = 'correct'): number | null {
  const { m, method } = spec;
  if (policy === 'H_OVERWRITE') return h1(k, m);
  const rule = policy === 'correct' || policy === 'H_SKIP_HOME' ? method : policy === 'H_LINEAR_INSTEAD' ? 'linear' : policy;
  const seq = probeSeq(rule, k, m);
  const start = policy === 'H_SKIP_HOME' ? 1 : 0;
  for (let i = start; i < seq.length; i++) if (!occ.has(seq[i])) return seq[i];
  return null;
}

export function hashRows(spec: HashSpec, policy = 'correct'): number[] {
  const occ = new Set<number>();
  const out: number[] = [];
  for (const k of spec.keys) {
    const s = place(spec, k, occ, policy) ?? -1;
    out.push(s);
    occ.add(s);
  }
  return out;
}

export function diagnoseHash(spec: HashSpec, slots: number[]): Diagnosis {
  const findings: Finding[] = [];
  const occ = new Set<number>();
  spec.keys.forEach((k, i) => {
    const step = i + 1;
    const got = slots[i];
    if (got === undefined) return;
    const exp = place(spec, k, occ);
    if (got !== exp) {
      const seq = probeSeq(spec.method, k, spec.m);
      const d = { k, got, expected: exp, home: h1(k, spec.m), h2: h2(k, spec.m), m: spec.m, method: spec.method, seq: seq.slice(0, 6), occupied: [...occ].sort((a, b) => a - b) };
      const codes = HASH_BUGS[spec.method].filter((b) => place(spec, k, occ, b) === got);
      if (codes.length) findings.push({ step, part: 'relax', code: codes[0], kind: 'concept', also: codes.slice(1), cells: [String(got)], d });
      else if (occ.has(got)) findings.push({ step, part: 'relax', code: 'H_SLIP_TAKEN', kind: 'slip', cells: [String(got)], d });
      else findings.push({ step, part: 'relax', code: 'H_SLIP_PROBE', kind: 'slip', cells: [String(got)], d });
    }
    occ.add(got);
  });
  const truth = hashRows(spec);
  return summarize(findings, truth.every((s, i) => s === slots[i]), spec.keys.length);
}

export function hashDivergence(spec: HashSpec, slots: number[]): number {
  const occ = new Set<number>();
  for (let i = 0; i < spec.keys.length; i++) {
    if (place(spec, spec.keys[i], occ) !== slots[i]) return i + 1;
    occ.add(slots[i]);
  }
  return 0;
}
