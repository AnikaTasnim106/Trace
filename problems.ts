import { genFlowGraph, genPathGraph, INF } from '../engine/graph';
import { runPolicy, type DRow } from '../engine/dijkstra';
import { CORRECT_POLICY, runFlowPolicy } from '../engine/flow';
import { ALGOS, diagnose, divergence, makeProblem, runBug, title, type AlgoId, type Problem, type Trace } from '../engine/registry';
import type { Method } from '../engine/hashing';

export type { Problem, AlgoId };
export type Algo = AlgoId;

const mk = (p: Omit<Problem, 'title'>): Problem => ({ ...p, title: title(p as Problem) });

// fixed problems used by the example students and study mode
export const DIJ_1 = mk({ algo: 'dijkstra', id: 'dij-1', graph: { ...genPathGraph(6, 6, false, 3), id: 'dij-1' } });
export const DIJ_2 = mk({ algo: 'dijkstra', id: 'dij-2', graph: { ...genPathGraph(157, 6, true, 3), id: 'dij-2' } });
export const FLOW_1 = mk({ algo: 'flow', id: 'flow-1', graph: { ...genFlowGraph(3, 6), id: 'flow-1' } });

/** Entries for the algorithm picker. */
export const MENU: { family: string; items: { label: string; algo: AlgoId; method?: Method }[] }[] = [
  { family: 'Graphs', items: [
    { label: 'Dijkstra', algo: 'dijkstra' }, { label: 'Prim', algo: 'prim' }, { label: 'Kruskal', algo: 'kruskal' },
    { label: 'BFS', algo: 'bfs' }, { label: 'DFS', algo: 'dfs' }, { label: 'Max flow', algo: 'flow' },
  ] },
  { family: 'Sorting', items: [{ label: 'Insertion', algo: 'insertion' }, { label: 'Selection', algo: 'selection' }, { label: 'Bubble', algo: 'bubble' }] },
  { family: 'Heaps', items: [{ label: 'Build-heap', algo: 'buildheap' }, { label: 'Extract-min', algo: 'extractmin' }] },
  { family: 'Hashing', items: [{ label: 'Linear', algo: 'hash', method: 'linear' }, { label: 'Quadratic', algo: 'hash', method: 'quadratic' }, { label: 'Double', algo: 'hash', method: 'double' }] },
];

export function randomProblem(algo: AlgoId, method?: Method, seed = Math.floor(Math.random() * 1e9)): Problem {
  return makeProblem(algo, seed, { method });
}

/** First problem in a fixed seed range where a student following `bug` goes wrong at step `from`..`to`. */
function findExample(algo: AlgoId, bug: string, from: number, to: number, method?: Method): { p: Problem; t: Trace } {
  for (let s = 1; s < 5000; s++) {
    const p = makeProblem(algo, s * 37, { method });
    if (!ALGOS[algo].bugs(p).includes(bug)) continue;
    const t = runBug(p, bug);
    if (!t) continue;
    const dv = divergence(p, t);
    if (dv < from || dv > to) continue;
    const d = diagnose(p, t);
    if (d.misconceptions[0]?.code !== bug || d.first?.code !== bug) continue;
    return { p, t };
  }
  throw new Error(`no example for ${bug}`);
}

export type Example = { id: string; who: string; blurb: string; problem: Problem; trace: Trace };

function withSlip(rows: DRow[], step: number, v: string, delta: number): DRow[] {
  return rows.map((r, i) => {
    if (i < step - 1) return r;
    const d = { ...r.dist };
    if (d[v] !== INF) d[v] += delta;
    return { ...r, dist: d };
  });
}

let cache: Example[] | null = null;
export function examples(): Example[] {
  if (cache) return cache;
  const fwd = runFlowPolicy(FLOW_1.graph!, { ...CORRECT_POLICY, forwardOnly: true });
  const priya = findExample('prim', 'P_REL_SUM', 2, 3);
  const leo = findExample('insertion', 'SORT_AS_BUBBLE', 1, 2);
  const noor = findExample('hash', 'H_QUAD_CUMULATIVE', 3, 5, 'quadratic');
  cache = [
    { id: 'right-answer', who: 'Maya', problem: DIJ_1, blurb: 'Dijkstra. Gets every final distance right. Was her method right?', trace: { kind: 'pick', rows: runPolicy(DIJ_1.graph!, 'D_SEL_LABEL', 'correct') } },
    { id: 'prim', who: 'Tomás', problem: DIJ_1, blurb: 'Dijkstra. Fills the table confidently and ends with the wrong distances.', trace: { kind: 'pick', rows: withSlip(runPolicy(DIJ_1.graph!, 'correct', 'D_REL_EDGE_ONLY'), 4, 'F', -1) } },
    { id: 'stop', who: 'Sam', problem: FLOW_1, blurb: 'Max flow. Updates every edge correctly and still stops below the maximum.', trace: { kind: 'flow', rows: fwd.rows, final: fwd.final } },
    { id: 'priya', who: 'Priya', problem: priya.p, blurb: 'Prim. Her tree looks reasonable, but her keys keep growing.', trace: priya.t },
    { id: 'leo', who: 'Leo', problem: leo.p, blurb: 'Insertion sort. His final array is perfectly sorted.', trace: leo.t },
    { id: 'noor', who: 'Noor', problem: noor.p, blurb: 'Quadratic probing. Fine until the collisions start.', trace: noor.t },
  ];
  return cache;
}
