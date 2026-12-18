// Edmonds-Karp (max flow): residual graph model, correct steps, buggy variants, ECF diagnoser.

import type { Graph } from './graph';
import { summarize, type Diagnosis, type Finding } from './types';

export type Residual = Record<string, number>; // key "u>v"
export type FRow = { path: string[]; bottleneck: number; residual: Residual };
export type FFinal = { maxflow: number };

export const key = (u: string, v: string) => `${u}>${v}`;
export const splitKey = (k: string) => k.split('>') as [string, string];

/** Residual keys in a stable order: each edge's forward key then its back key. */
export function residualKeys(g: Graph): string[] {
  const ks: string[] = [];
  for (const e of g.edges) ks.push(key(e.u, e.v), key(e.v, e.u));
  return ks;
}
export const isForward = (g: Graph, k: string) => {
  const [u, v] = splitKey(k);
  return g.edges.some((e) => e.u === u && e.v === v);
};
export const capOf = (g: Graph, k: string) => {
  const [u, v] = splitKey(k);
  return g.edges.find((e) => e.u === u && e.v === v)?.w ?? 0;
};

export function initResidual(g: Graph): Residual {
  const r: Residual = {};
  for (const e of g.edges) { r[key(e.u, e.v)] = e.w; r[key(e.v, e.u)] = 0; }
  return r;
}

/** Shortest augmenting path by BFS (neighbours in label order). forwardOnly ignores back keys. */
export function bfsPath(g: Graph, R: Residual, forwardOnly = false): string[] | null {
  const s = g.source, t = g.sink!;
  const prev: Record<string, string | null> = { [s]: null };
  const q = [s];
  const nbrs = (u: string) =>
    Object.keys(R)
      .filter((k) => splitKey(k)[0] === u && R[k] > 0 && (!forwardOnly || isForward(g, k)))
      .map((k) => splitKey(k)[1])
      .sort();
  while (q.length) {
    const u = q.shift()!;
    if (u === t) break;
    for (const v of nbrs(u)) if (!(v in prev)) { prev[v] = u; q.push(v); }
  }
  if (!(t in prev)) return null;
  const path = [t];
  while (prev[path[0]] !== null) path.unshift(prev[path[0]]!);
  return path;
}

/** Depth-first augmenting path (label order) — what plain Ford-Fulkerson by hand often finds. */
export function dfsPath(g: Graph, R: Residual, forwardOnly = false): string[] | null {
  const s = g.source, t = g.sink!;
  const seen = new Set([s]);
  const go = (u: string, acc: string[]): string[] | null => {
    if (u === t) return acc;
    const nbrs = Object.keys(R)
      .filter((k) => splitKey(k)[0] === u && R[k] > 0 && (!forwardOnly || isForward(g, k)))
      .map((k) => splitKey(k)[1])
      .sort()
      .reverse(); // reverse label order: tends to find the "long way round"
    for (const v of nbrs) if (!seen.has(v)) { seen.add(v); const r = go(v, [...acc, v]); if (r) return r; }
    return null;
  };
  return go(s, [s]);
}

const pathKeys = (p: string[]) => p.slice(1).map((v, i) => key(p[i], v));

// ---------------- bottleneck: correct + bugs ----------------
type BnFn = (g: Graph, R: Residual, p: string[]) => number | null;
export const BOTTLENECK: Record<string, BnFn> = {
  correct: (_g, R, p) => Math.min(...pathKeys(p).map((k) => R[k] ?? 0)),
  F_BN_MAX: (_g, R, p) => Math.max(...pathKeys(p).map((k) => R[k] ?? 0)),
  F_BN_FIRST: (_g, R, p) => R[pathKeys(p)[0]] ?? 0,
  F_BN_ORIGINAL: (g, _R, p) => {
    const ks = pathKeys(p);
    if (ks.some((k) => !isForward(g, k))) return null;
    return Math.min(...ks.map((k) => capOf(g, k)));
  },
};
export const BN_BUGS = ['F_BN_ORIGINAL', 'F_BN_MAX', 'F_BN_FIRST'];

// ---------------- residual update: correct + bugs ----------------
type UpdFn = (g: Graph, R: Residual, p: string[], b: number) => Residual;
export const UPDATE: Record<string, UpdFn> = {
  correct: (_g, R, p, b) => {
    const r = { ...R };
    for (const k of pathKeys(p)) { const [u, v] = splitKey(k); r[k] = (r[k] ?? 0) - b; r[key(v, u)] = (r[key(v, u)] ?? 0) + b; }
    return r;
  },
  // forgets to add capacity on the back edge
  F_RES_NO_BACK: (_g, R, p, b) => {
    const r = { ...R };
    for (const k of pathKeys(p)) r[k] = (r[k] ?? 0) - b;
    return r;
  },
  // adds to the path direction and subtracts from the back edge (direction mixed up)
  F_RES_SWAPPED: (_g, R, p, b) => {
    const r = { ...R };
    for (const k of pathKeys(p)) { const [u, v] = splitKey(k); r[k] = (r[k] ?? 0) + b; r[key(v, u)] = (r[key(v, u)] ?? 0) - b; }
    return r;
  },
  // records the flow on the edge instead of the capacity that is left
  F_RES_WRITES_FLOW: (g, R, p, b) => {
    const r = { ...R };
    for (const k of pathKeys(p)) {
      if (isForward(g, k)) r[k] = capOf(g, k) - (R[k] ?? 0) + b;
      else { const [u, v] = splitKey(k); r[key(v, u)] = capOf(g, key(v, u)) - (R[key(v, u)] ?? 0) - b; }
    }
    return r;
  },
  // only updates the edge(s) that limited the flow
  F_RES_ONLY_BOTTLENECK: (_g, R, p, b) => {
    const r = { ...R };
    for (const k of pathKeys(p)) if ((R[k] ?? 0) === b) { const [u, v] = splitKey(k); r[k] -= b; r[key(v, u)] = (r[key(v, u)] ?? 0) + b; }
    return r;
  },
};
export const UPD_BUGS = ['F_RES_NO_BACK', 'F_RES_SWAPPED', 'F_RES_WRITES_FLOW', 'F_RES_ONLY_BOTTLENECK'];

export type FlowPolicy = { path: 'bfs' | 'dfs'; bn: string; upd: string; forwardOnly: boolean };
export const CORRECT_POLICY: FlowPolicy = { path: 'bfs', bn: 'correct', upd: 'correct', forwardOnly: false };

export function runFlowPolicy(g: Graph, pol: FlowPolicy = CORRECT_POLICY, maxRows = 10): { rows: FRow[]; final: FFinal } {
  let R = initResidual(g);
  const rows: FRow[] = [];
  let total = 0;
  while (rows.length < maxRows) {
    const p = pol.path === 'bfs' ? bfsPath(g, R, pol.forwardOnly) : dfsPath(g, R, pol.forwardOnly);
    if (!p) break;
    const b = (BOTTLENECK[pol.bn](g, R, p) ?? BOTTLENECK.correct(g, R, p)) as number;
    if (!(b > 0)) break;
    R = UPDATE[pol.upd](g, R, p, b);
    total += b;
    rows.push({ path: p, bottleneck: b, residual: R });
  }
  return { rows, final: { maxflow: total } };
}

export function trueMaxflow(g: Graph): number {
  return runFlowPolicy(g).final.maxflow;
}

// ---------------- diagnosis ----------------

export function diagnoseFlow(g: Graph, rows: FRow[], final: FFinal): Diagnosis {
  const findings: Finding[] = [];
  const keys = residualKeys(g);
  let R = initResidual(g);
  let sum = 0;

  rows.forEach((row, i) => {
    const step = i + 1;
    const p = row.path;
    const pk = pathKeys(p);
    let pathOk = true;

    // ----- path -----
    if (p[0] !== g.source || p[p.length - 1] !== g.sink || p.length < 2) {
      findings.push({ step, part: 'path', code: 'F_PATH_ENDS', kind: 'slip', cells: [], d: { path: p } });
      pathOk = false;
    } else if (new Set(p).size !== p.length) {
      findings.push({ step, part: 'path', code: 'F_PATH_REPEATS', kind: 'slip', cells: [], d: { path: p } });
      pathOk = false;
    } else {
      const bad = pk.filter((k) => !(k in R));
      const zero = pk.filter((k) => k in R && R[k] <= 0);
      if (bad.length) {
        findings.push({ step, part: 'path', code: 'F_PATH_NO_EDGE', kind: 'concept', cells: bad, d: { path: p, k: bad[0] } });
        pathOk = false;
      } else if (zero.length) {
        const backZero = zero.filter((k) => !isForward(g, k));
        const code = backZero.length ? 'F_PATH_EMPTY_BACK' : 'F_PATH_SATURATED';
        const k = backZero[0] ?? zero[0];
        findings.push({ step, part: 'path', code, kind: 'concept', cells: zero, d: { path: p, k, cap: capOf(g, k) } });
        pathOk = false;
      } else {
        const shortest = bfsPath(g, R)!;
        if (p.length > shortest.length)
          findings.push({ step, part: 'path', code: 'F_PATH_NOT_SHORTEST', kind: 'variant', cells: pk, d: { path: p, shortest } });
      }
    }

    // ----- bottleneck -----
    if (pathOk) {
      const exp = BOTTLENECK.correct(g, R, p)!;
      if (row.bottleneck !== exp) {
        const codes = BN_BUGS.filter((b) => BOTTLENECK[b](g, R, p) === row.bottleneck);
        const minKey = pk.find((k) => R[k] === exp)!;
        if (codes.length)
          findings.push({ step, part: 'bottleneck', code: codes[0], kind: 'concept', also: codes.slice(1), cells: pk, d: { path: p, got: row.bottleneck, expected: exp, minKey, values: pk.map((k) => [k, R[k], capOf(g, k)]) } });
        else
          findings.push({ step, part: 'bottleneck', code: 'F_SLIP_BOTTLENECK', kind: 'slip', cells: pk, d: { path: p, got: row.bottleneck, expected: exp, minKey } });
      }
    }

    // ----- residual update (ECF: from the student's own previous residual, path and bottleneck) -----
    const b = row.bottleneck;
    const exp = UPDATE.correct(g, R, p, b);
    const diffs = keys.filter((k) => (row.residual[k] ?? 0) !== (exp[k] ?? 0));
    if (diffs.length) {
      const full: string[] = [];
      let bestPartial: { code: string; explained: string[] } | null = null;
      for (const bug of UPD_BUGS) {
        const out = UPDATE[bug](g, R, p, b);
        const mism = keys.filter((k) => (out[k] ?? 0) !== (row.residual[k] ?? 0));
        if (!mism.length) { full.push(bug); continue; }
        const explained = diffs.filter((k) => (out[k] ?? 0) === (row.residual[k] ?? 0));
        const introduced = keys.filter((k) => (out[k] ?? 0) !== (exp[k] ?? 0) && (row.residual[k] ?? 0) === (exp[k] ?? 0));
        if (explained.length && !introduced.length && (!bestPartial || explained.length > bestPartial.explained.length))
          bestPartial = { code: bug, explained };
      }
      const info = (k: string) => ({ k, prev: R[k] ?? 0, got: row.residual[k] ?? 0, expected: exp[k] ?? 0, b, forward: isForward(g, k), cap: capOf(g, k) });
      let leftover = diffs;
      if (full.length) {
        findings.push({ step, part: 'residual', code: full[0], kind: 'concept', also: full.slice(1), cells: diffs, d: { ...info(diffs[0]), cells: diffs.map(info), path: p } });
        leftover = [];
      } else if (bestPartial) {
        findings.push({ step, part: 'residual', code: bestPartial.code, kind: 'concept', cells: bestPartial.explained, d: { ...info(bestPartial.explained[0]), cells: bestPartial.explained.map(info), path: p } });
        leftover = diffs.filter((k) => !bestPartial!.explained.includes(k));
      }
      const onPath = new Set([...pk, ...pk.map((k) => { const [u, v] = splitKey(k); return key(v, u); })]);
      for (const k of leftover) {
        let code = 'F_SLIP_RESIDUAL';
        if (!onPath.has(k)) code = 'F_SLIP_OFF_PATH';
        else if ((row.residual[k] ?? 0) === (R[k] ?? 0)) code = 'F_SLIP_NOT_UPDATED';
        findings.push({ step, part: 'residual', code, kind: 'slip', cells: [k], d: { ...info(k), path: p } });
      }
    }

    sum += row.bottleneck;
    R = { ...row.residual };
  });

  // ----- stopping -----
  const stepStop = rows.length + 1;
  const left = bfsPath(g, R);
  if (left) {
    const fwd = bfsPath(g, R, true);
    if (fwd) findings.push({ step: stepStop, part: 'stop', code: 'F_STOP_EARLY', kind: 'slip', cells: pathKeys(fwd), d: { path: fwd, res: { ...R } } });
    else findings.push({ step: stepStop, part: 'stop', code: 'F_STOP_IGNORES_BACK', kind: 'concept', cells: pathKeys(left), d: { path: left, backs: pathKeys(left).filter((k) => !isForward(g, k)), res: { ...R } } });
  }
  if (final.maxflow !== sum)
    findings.push({ step: stepStop, part: 'answer', code: 'F_SLIP_SUM', kind: 'slip', cells: [], d: { got: final.maxflow, expected: sum } });
  return summarize(findings, final.maxflow === trueMaxflow(g), rows.length);
}

export function firstFlowDivergence(g: Graph, rows: FRow[], final: FFinal): number {
  let R = initResidual(g);
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i].path;
    const pk = pathKeys(p);
    if (pk.some((k) => !(k in R) || R[k] <= 0)) return i + 1;
    if (rows[i].bottleneck !== BOTTLENECK.correct(g, R, p)) return i + 1;
    const exp = UPDATE.correct(g, R, p, rows[i].bottleneck);
    if (residualKeys(g).some((k) => (exp[k] ?? 0) !== (rows[i].residual[k] ?? 0))) return i + 1;
    R = rows[i].residual;
  }
  const sum = rows.reduce((a, r) => a + r.bottleneck, 0);
  return bfsPath(g, R) || final.maxflow !== sum ? rows.length + 1 : 0;
}
