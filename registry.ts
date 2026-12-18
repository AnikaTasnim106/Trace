// One place that knows every algorithm: how to make a problem, solve it, run a wrong rule,
// mark a trace, and find a check problem. The UI, the benchmark and the tests all go through here.
import { genFlowGraph, genPathGraph, rng, type Graph } from './graph';
import { diagnoseDijkstra, firstDivergence, runPolicy, VARIANTS, trueDistances, type DRow, type Variant } from './dijkstra';
import { CORRECT_POLICY, diagnoseFlow, firstFlowDivergence, runFlowPolicy, trueMaxflow, type FFinal, type FRow, type FlowPolicy } from './flow';
import { dfsDivergence, dfsOrder, dfsPolicy, diagnoseDfs } from './dfs';
import { diagnoseKruskal, kruskalRows, type KRow } from './kruskal';
import { diagnoseSort, passCount, sortDivergence, sortRows, SORT_BUGS, type SortAlgo } from './sorting';
import { buildRows, buildSteps, diagnoseBuild, diagnoseExtract, extractRows, heapify, EXTRACT_BUGS, EXTRACTIONS } from './heap';
import { diagnoseHash, hashDivergence, hashRows, HASH_BUGS, type HashSpec, type Method } from './hashing';
import type { Diagnosis } from './types';

export type AlgoId = 'dijkstra' | 'prim' | 'bfs' | 'dfs' | 'kruskal' | 'flow' | 'insertion' | 'selection' | 'bubble' | 'buildheap' | 'extractmin' | 'hash';
export type SheetKind = 'pick' | 'flow' | 'kruskal' | 'order' | 'array' | 'hash';
export type Family = 'Graphs' | 'Sorting' | 'Heaps' | 'Hashing';

export type Problem = {
  algo: AlgoId;
  id: string;
  title: string;
  graph?: Graph;
  arr?: number[];
  hash?: HashSpec;
  probeFor?: string;
};

export type Trace =
  | { kind: 'pick'; rows: DRow[] }
  | { kind: 'flow'; rows: FRow[]; final: FFinal }
  | { kind: 'kruskal'; rows: KRow[] }
  | { kind: 'order'; order: string[] }
  | { kind: 'array'; rows: number[][] }
  | { kind: 'hash'; slots: number[] };

type Def = { name: string; family: Family; sheet: SheetKind; bugs: (p: Problem) => string[]; answerMustChange: boolean };

const flowBugPolicy = (code: string): FlowPolicy | null => {
  switch (code) {
    case 'F_BN_ORIGINAL': case 'F_BN_MAX': case 'F_BN_FIRST': return { ...CORRECT_POLICY, bn: code };
    case 'F_RES_NO_BACK': case 'F_RES_SWAPPED': case 'F_RES_WRITES_FLOW': case 'F_RES_ONLY_BOTTLENECK': return { ...CORRECT_POLICY, upd: code };
    case 'F_STOP_IGNORES_BACK': return { ...CORRECT_POLICY, forwardOnly: true };
    default: return null;
  }
};
const pickBugs = (v: Variant) => () => [...VARIANTS[v].selBugs, ...VARIANTS[v].relBugs];

export const ALGOS: Record<AlgoId, Def> = {
  dijkstra: { name: 'Dijkstra', family: 'Graphs', sheet: 'pick', bugs: (p) => pickBugs('dijkstra')().filter((b) => b !== 'D_REL_IGNORES_DIRECTION' || p.graph?.directed), answerMustChange: true },
  prim: { name: 'Prim', family: 'Graphs', sheet: 'pick', bugs: pickBugs('prim'), answerMustChange: false },
  kruskal: { name: 'Kruskal', family: 'Graphs', sheet: 'kruskal', bugs: () => ['K_SKIPS_TOUCHED', 'K_ADDS_CYCLE', 'K_GROWS_ONE_TREE'], answerMustChange: false },
  bfs: { name: 'BFS', family: 'Graphs', sheet: 'pick', bugs: pickBugs('bfs'), answerMustChange: false },
  dfs: { name: 'DFS', family: 'Graphs', sheet: 'order', bugs: () => ['DFS_WIDE', 'DFS_JUMP'], answerMustChange: false },
  flow: { name: 'Max flow', family: 'Graphs', sheet: 'flow', bugs: () => ['F_BN_ORIGINAL', 'F_BN_MAX', 'F_BN_FIRST', 'F_RES_NO_BACK', 'F_RES_SWAPPED', 'F_RES_WRITES_FLOW', 'F_RES_ONLY_BOTTLENECK', 'F_STOP_IGNORES_BACK'], answerMustChange: true },
  insertion: { name: 'Insertion sort', family: 'Sorting', sheet: 'array', bugs: () => SORT_BUGS.insertion, answerMustChange: false },
  selection: { name: 'Selection sort', family: 'Sorting', sheet: 'array', bugs: () => SORT_BUGS.selection, answerMustChange: false },
  bubble: { name: 'Bubble sort', family: 'Sorting', sheet: 'array', bugs: () => SORT_BUGS.bubble, answerMustChange: false },
  buildheap: { name: 'Build-heap', family: 'Heaps', sheet: 'array', bugs: () => ['BH_FORWARD', 'BH_ONE_LEVEL', 'BH_FIRST_CHILD', 'BH_MAX'], answerMustChange: false },
  extractmin: { name: 'Extract-min', family: 'Heaps', sheet: 'array', bugs: () => EXTRACT_BUGS, answerMustChange: false },
  hash: { name: 'Hashing', family: 'Hashing', sheet: 'hash', bugs: (p) => HASH_BUGS[p.hash!.method], answerMustChange: false },
};

export const variantOf = (a: AlgoId): Variant => (a === 'prim' ? 'prim' : a === 'bfs' ? 'bfs' : 'dijkstra');
const unweighted = (g: Graph): Graph => ({ ...g, edges: g.edges.map((e) => ({ ...e, w: 1 })), unweighted: true });
const distinctWeights = (g: Graph, seed: number): Graph => {
  const ws = rng(seed).shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, g.edges.length);
  return { ...g, edges: g.edges.map((e, i) => ({ ...e, w: ws[i] })) };
};
const values = (seed: number, n: number) => rng(seed).shuffle(Array.from({ length: 60 }, (_, i) => i + 3)).slice(0, n);

export function title(p: Problem): string {
  switch (p.algo) {
    case 'dijkstra': return `Dijkstra: shortest paths from ${p.graph!.source}${p.graph!.directed ? ' (directed)' : ''}`;
    case 'prim': return `Prim: minimum spanning tree from ${p.graph!.source}`;
    case 'kruskal': return 'Kruskal: minimum spanning tree';
    case 'bfs': return `Breadth-first search from ${p.graph!.source}`;
    case 'dfs': return `Depth-first search from ${p.graph!.source}`;
    case 'flow': return 'Edmonds-Karp: maximum flow from s to t';
    case 'insertion': return 'Insertion sort';
    case 'selection': return 'Selection sort';
    case 'bubble': return 'Bubble sort';
    case 'buildheap': return 'Build a min-heap';
    case 'extractmin': return `Extract-min ${EXTRACTIONS} times`;
    case 'hash': return `Hashing with ${p.hash!.method} probing`;
  }
}

/** A new problem. small = the compact size used for check problems. */
export function makeProblem(algo: AlgoId, seed: number, opts: { small?: boolean; method?: Method; directed?: boolean } = {}): Problem {
  const small = !!opts.small;
  const mk = (x: Omit<Problem, 'title'>): Problem => ({ ...x, title: title(x as Problem) });
  for (let i = 0; ; i++) {
    const s = seed + i * 7919;
    switch (algo) {
      case 'dijkstra': {
        const directed = opts.directed ?? s % 2 === 0;
        const n = small ? (i % 3 === 0 ? 6 : 5) : 6;
        const g = genPathGraph(s, n, directed, n === 6 ? 3 : 2, small ? 0.75 : 1.12);
        if (!small && (runPolicy(g).length !== 6 || g.edges.length < 7)) continue;
        return mk({ algo, id: `dij-${s}`, graph: g });
      }
      case 'prim': case 'bfs': {
        const n = small ? 5 : 6;
        let g = genPathGraph(s, n, false, 3, 1.12);
        if (g.edges.length < n + 1) continue;
        if (algo === 'bfs') g = unweighted(genPathGraph(s, small ? 6 : 7, false, 3, 1.12));
        return mk({ algo, id: `${algo}-${s}`, graph: g });
      }
      case 'dfs': {
        const g = unweighted(genPathGraph(s, small ? 6 : 7, false, 3, 1.12));
        if (g.edges.length < g.nodes.length) continue;
        return mk({ algo, id: `dfs-${s}`, graph: g });
      }
      case 'kruskal': {
        const g = distinctWeights(genPathGraph(s, small ? 5 : 6, false, 3, 1.12), s);
        if (g.edges.length < g.nodes.length + 1) continue;
        return mk({ algo, id: `kr-${s}`, graph: g });
      }
      case 'flow': {
        const g = genFlowGraph(s, small ? (i % 2 ? 5 : 6) : 6);
        const r = runFlowPolicy(g);
        if (r.rows.length < 2 || r.rows.length > 4) continue;
        return mk({ algo, id: `flow-${s}`, graph: g });
      }
      case 'insertion': case 'selection': case 'bubble':
        return mk({ algo, id: `${algo}-${s}`, arr: values(s, small ? 5 : 6) });
      case 'buildheap':
        return mk({ algo, id: `bh-${s}`, arr: values(s, small ? 7 : 9) });
      case 'extractmin':
        return mk({ algo, id: `em-${s}`, arr: heapify(values(s, small ? 7 : 9)) });
      case 'hash': {
        const method = opts.method ?? (['linear', 'quadratic', 'double'] as Method[])[s % 3];
        const m = small ? 7 : rng(s).pick([11, 13]);
        const r = rng(s + 1);
        const cap = method === 'quadratic' ? Math.floor(m / 2) : Math.ceil(m * 0.6);
        const n = Math.min(cap, small ? 4 : 7);
        // bias towards collisions so probing actually matters
        const homes = r.shuffle(Array.from({ length: m }, (_, j) => j)).slice(0, Math.max(2, Math.floor(n / 2)));
        const keys: number[] = [];
        while (keys.length < n) {
          const k = r.pick(homes) + m * r.int(1, 7);
          if (!keys.includes(k)) keys.push(k);
        }
        const spec = { m, method, keys };
        if (hashRows(spec).includes(-1)) continue;
        return mk({ algo, id: `hash-${method}-${s}`, hash: spec });
      }
    }
  }
}

export function solve(p: Problem): Trace {
  return runBug(p, 'correct')!;
}

/** The trace a student who consistently follows `bug` would write ('correct' = the right algorithm). */
export function runBug(p: Problem, bug: string): Trace | null {
  const ok = bug === 'correct';
  switch (p.algo) {
    case 'dijkstra': case 'prim': case 'bfs': {
      const v = variantOf(p.algo);
      if (ok) return { kind: 'pick', rows: runPolicy(p.graph!, 'correct', 'correct', p.graph!.nodes.length, v) };
      const sel = bug.includes('_SEL_') ? bug : 'correct';
      const rel = bug.includes('_REL_') ? bug : 'correct';
      return { kind: 'pick', rows: runPolicy(p.graph!, sel, rel, p.graph!.nodes.length, v) };
    }
    case 'flow': {
      const pol = ok ? CORRECT_POLICY : flowBugPolicy(bug);
      if (!pol) return null;
      const r = runFlowPolicy(p.graph!, pol);
      return { kind: 'flow', rows: r.rows, final: r.final };
    }
    case 'kruskal': return { kind: 'kruskal', rows: kruskalRows(p.graph!, bug) };
    case 'dfs': return { kind: 'order', order: dfsPolicy(p.graph!, bug) };
    case 'insertion': case 'selection': case 'bubble': return { kind: 'array', rows: sortRows(p.algo, p.arr!, bug) };
    case 'buildheap': return { kind: 'array', rows: buildRows(p.arr!, bug) };
    case 'extractmin': return { kind: 'array', rows: extractRows(p.arr!, ok ? 'correct' : bug) };
    case 'hash': {
      const s = hashRows(p.hash!, bug);
      return s.includes(-1) ? null : { kind: 'hash', slots: s };
    }
  }
}

export function diagnose(p: Problem, t: Trace): Diagnosis {
  switch (t.kind) {
    case 'pick': return diagnoseDijkstra(p.graph!, t.rows, variantOf(p.algo));
    case 'flow': return diagnoseFlow(p.graph!, t.rows, t.final);
    case 'kruskal': return diagnoseKruskal(p.graph!, t.rows);
    case 'order': return diagnoseDfs(p.graph!, t.order);
    case 'array':
      if (p.algo === 'buildheap') return diagnoseBuild(p.arr!, t.rows);
      if (p.algo === 'extractmin') return diagnoseExtract(p.arr!, t.rows);
      return diagnoseSort(p.algo as SortAlgo, p.arr!, t.rows);
    case 'hash': return diagnoseHash(p.hash!, t.slots);
  }
}

/** First step where a trace stops following the correct algorithm from its own previous step (0 = never). */
export function divergence(p: Problem, t: Trace): number {
  switch (t.kind) {
    case 'pick': return firstDivergence(p.graph!, t.rows, variantOf(p.algo));
    case 'flow': return firstFlowDivergence(p.graph!, t.rows, t.final);
    case 'order': return dfsDivergence(p.graph!, t.order);
    case 'array': return p.algo === 'insertion' || p.algo === 'selection' || p.algo === 'bubble' ? sortDivergence(p.algo, p.arr!, t.rows) : (diagnose(p, t).first?.step ?? 0);
    case 'hash': return hashDivergence(p.hash!, t.slots);
    case 'kruskal': return diagnose(p, t).first?.step ?? 0;
  }
}

export function finalAnswerCorrect(p: Problem, t: Trace): boolean {
  switch (p.algo) {
    case 'dijkstra': { const r = (t as { rows: DRow[] }).rows; const tr = trueDistances(p.graph!); return !!r.length && p.graph!.nodes.every((v) => r[r.length - 1].dist[v] === tr[v]); }
    case 'flow': return (t as { final: FFinal }).final.maxflow === trueMaxflow(p.graph!);
    default: return diagnose(p, t).finalCorrect;
  }
}

/** Search for a small problem on which `code` shows up within the first steps and is recognised as itself. */
export function makeProbe(algo: AlgoId, code: string, seed: number, method?: Method): Problem | null {
  const def = ALGOS[algo];
  for (const strict of [true, false]) {
    for (let i = 0; i < 1500; i++) {
      const p = makeProblem(algo, seed * 104729 + i * 31, { small: true, method, directed: code === 'D_REL_IGNORES_DIRECTION' ? true : undefined });
      if (!def.bugs(p).includes(code)) return null;
      const t = runBug(p, code);
      if (!t) continue;
      const div = divergence(p, t);
      if (div < 1 || div > 3) continue;
      if (def.answerMustChange && finalAnswerCorrect(p, t)) continue;
      const d = diagnose(p, t);
      const f = d.findings.find((x) => x.kind === 'concept');
      if (!f || (f.code !== code && !f.also?.includes(code))) continue;
      if (strict && (f.code !== code || (f.also?.length ?? 0) > 0)) continue;
      return { ...p, id: `probe-${code}-${seed}-${i}`, probeFor: code };
    }
  }
  return null;
}

export function hasProbe(algo: AlgoId, code: string, p?: Problem): boolean {
  if (p) return ALGOS[algo].bugs(p).includes(code);
  return ALGOS[algo].bugs(makeProblem(algo, 1)).includes(code) || (algo === 'hash' && Object.values(HASH_BUGS).some((b) => b.includes(code)));
}

export const stepsExpected = (p: Problem): number => {
  switch (p.algo) {
    case 'insertion': case 'selection': case 'bubble': return passCount(p.arr!.length);
    case 'buildheap': return buildSteps(p.arr!.length);
    case 'extractmin': return EXTRACTIONS;
    default: return 0;
  }
};

export { dfsOrder };
