// "Pick-and-update" tables: Dijkstra, Prim and BFS share one shape.
// Each round the student picks a vertex and writes the value row (distance / key / level) after updating its neighbours.
// Every row is judged from the student's OWN previous row (error carried forward), against correct and buggy step functions.

import { INF, neighbors, reverseNeighbors, weight, type Graph } from './graph';
import { summarize, type Diagnosis, type Finding } from './types';

export type Variant = 'dijkstra' | 'prim' | 'bfs';
export type Dist = Record<string, number>;
export type DState = { dist: Dist; done: string[] };
/** One row of the exam table: the vertex picked in this round, and the value row after updating. */
export type DRow = { pick: string; dist: Dist };
export type SelCtx = { last: string | null; discovery: string[] };

type RelaxFn = (g: Graph, s: DState, u: string) => Dist; // s.done already contains u
type SelectFn = (g: Graph, s: DState, ctx: SelCtx) => string[];

// ---------------- selection rules ----------------
const minPick: SelectFn = (g, s) => {
  let best = INF;
  for (const v of g.nodes) if (!s.done.includes(v) && s.dist[v] < best) best = s.dist[v];
  if (best === INF) return [];
  return g.nodes.filter((v) => !s.done.includes(v) && s.dist[v] === best);
};
const fifoPick: SelectFn = (_g, s, ctx) => {
  const v = ctx.discovery.find((x) => !s.done.includes(x) && s.dist[x] < INF);
  return v ? [v] : [];
};
const lifoPick: SelectFn = (_g, s, ctx) => {
  const v = ctx.discovery.slice().reverse().find((x) => !s.done.includes(x) && s.dist[x] < INF);
  return v ? [v] : [];
};
const nearestPick: SelectFn = (g, s, ctx) => {
  if (!ctx.last) return [];
  const opts = neighbors(g, ctx.last).filter(({ v }) => !s.done.includes(v));
  if (!opts.length) return [];
  const m = Math.min(...opts.map((o) => o.w));
  return opts.filter((o) => o.w === m).map((o) => o.v).sort();
};
const labelPick: SelectFn = (g, s) => {
  const v = g.nodes.find((x) => !s.done.includes(x) && s.dist[x] < INF);
  return v ? [v] : [];
};

// ---------------- update rules ----------------
const upd = (cand: (du: number, w: number) => number, when: 'less' | 'always' | 'unset', includeDone = false, both = false): RelaxFn =>
  (g, s, u) => {
    const d = { ...s.dist };
    const ns = both && g.directed ? [...neighbors(g, u), ...reverseNeighbors(g, u)] : neighbors(g, u);
    for (const { v, w } of ns) {
      if (v === u || (!includeDone && s.done.includes(v))) continue;
      const c = cand(s.dist[u], w);
      if (when === 'always' || (when === 'less' && c < d[v]) || (when === 'unset' && d[v] === INF)) d[v] = c;
    }
    return d;
  };
const sum = (du: number, w: number) => du + w;
const edge = (_du: number, w: number) => w;
const unit = (du: number) => du + 1;

// map every code (and each variant's correct rule) to a function
export const SELECT: Record<string, SelectFn> = {
  correct: minPick, min: minPick, fifo: fifoPick,
  D_SEL_NEAREST: nearestPick, D_SEL_FIFO: fifoPick, D_SEL_LABEL: labelPick,
  P_SEL_NEAREST: nearestPick, P_SEL_LABEL: labelPick,
  B_SEL_LIFO: lifoPick, B_SEL_LABEL: labelPick,
};
export const RELAX: Record<string, RelaxFn> = {
  correct: upd(sum, 'less'),
  dijkstra: upd(sum, 'less'), prim: upd(edge, 'less'), bfs: upd(unit, 'unset'),
  D_REL_EDGE_ONLY: upd(edge, 'less'),
  D_REL_OVERWRITE: upd(sum, 'always'),
  D_REL_FIRST_ONLY: upd(sum, 'unset'),
  D_REL_IGNORES_DIRECTION: upd(sum, 'less', false, true),
  P_REL_SUM: upd(sum, 'less'),
  P_REL_OVERWRITE: upd(edge, 'always'),
  P_REL_FIRST_ONLY: upd(edge, 'unset'),
  P_REL_IN_TREE: upd(edge, 'less', true),
  B_REL_OVERWRITE: upd(unit, 'always'),
};

type VDef = { select: SelectFn; relax: string; selBugs: string[]; relBugs: string[]; slip: string; extra: string; early: string };
export const VARIANTS: Record<Variant, VDef> = {
  dijkstra: { select: minPick, relax: 'dijkstra', selBugs: ['D_SEL_NEAREST', 'D_SEL_FIFO', 'D_SEL_LABEL'], relBugs: ['D_REL_EDGE_ONLY', 'D_REL_OVERWRITE', 'D_REL_FIRST_ONLY', 'D_REL_IGNORES_DIRECTION'], slip: 'D', extra: 'D_EXTRA_ROW', early: 'D_STOPPED_EARLY' },
  prim: { select: minPick, relax: 'prim', selBugs: ['P_SEL_NEAREST', 'P_SEL_LABEL'], relBugs: ['P_REL_SUM', 'P_REL_OVERWRITE', 'P_REL_FIRST_ONLY', 'P_REL_IN_TREE'], slip: 'D', extra: 'D_EXTRA_ROW', early: 'D_STOPPED_EARLY' },
  bfs: { select: fifoPick, relax: 'bfs', selBugs: ['B_SEL_LIFO', 'B_SEL_LABEL'], relBugs: ['B_REL_OVERWRITE'], slip: 'D', extra: 'D_EXTRA_ROW', early: 'D_STOPPED_EARLY' },
};
// kept for the existing Dijkstra benchmark and tests
export const SELECT_BUGS = VARIANTS.dijkstra.selBugs;
export const RELAX_BUGS = VARIANTS.dijkstra.relBugs;

export function initState(g: Graph): DState {
  const dist: Dist = {};
  for (const v of g.nodes) dist[v] = v === g.source ? 0 : INF;
  return { dist, done: [] };
}

export function validPicks(g: Graph, s: DState, v: Variant = 'dijkstra', ctx: SelCtx = { last: null, discovery: [g.source] }): string[] {
  return VARIANTS[v].select(g, s, ctx);
}

function updateDiscovery(disc: string[], before: Dist, after: Dist, nodes: string[]) {
  for (const v of nodes) if (before[v] === INF && after[v] < INF && !disc.includes(v)) disc.push(v);
}

/** Run a (possibly buggy) policy to produce a full trace. sel/rel: 'correct' or a bug code. */
export function runPolicy(g: Graph, sel = 'correct', rel = 'correct', maxRows = g.nodes.length, variant: Variant = 'dijkstra'): DRow[] {
  const V = VARIANTS[variant];
  const selFn = sel === 'correct' ? V.select : SELECT[sel];
  const relFn = RELAX[rel === 'correct' ? V.relax : rel];
  let s = initState(g);
  const disc = [g.source];
  const rows: DRow[] = [];
  let last: string | null = null;
  while (rows.length < maxRows) {
    const ctx: SelCtx = { last, discovery: disc };
    const pick: string | undefined = selFn(g, s, ctx)[0] ?? V.select(g, s, ctx)[0];
    if (!pick) break;
    const s1: DState = { dist: s.dist, done: [...s.done, pick] };
    const dist = relFn(g, s1, pick);
    updateDiscovery(disc, s.dist, dist, g.nodes);
    rows.push({ pick, dist });
    s = { dist, done: s1.done };
    last = pick;
  }
  return rows;
}

export function trueDistances(g: Graph, variant: Variant = 'dijkstra'): Dist {
  const rows = runPolicy(g, 'correct', 'correct', g.nodes.length, variant);
  return rows.length ? rows[rows.length - 1].dist : initState(g).dist;
}

const eq = (a: number, b: number) => a === b;
const total = (d: Dist) => Object.values(d).reduce((a, b) => a + (b === INF ? 1e9 : b), 0);

export function diagnoseDijkstra(g: Graph, rows: DRow[], variant: Variant = 'dijkstra'): Diagnosis {
  const V = VARIANTS[variant];
  const findings: Finding[] = [];
  let s = initState(g);
  const disc = [g.source];
  let last: string | null = null;
  const vname = variant === 'prim' ? 'key' : variant === 'bfs' ? 'level' : 'dist';

  rows.forEach((row, i) => {
    const step = i + 1;
    const ctx = { last, discovery: disc.slice() };
    const valid = V.select(g, s, ctx);
    const prevDist = s.dist;

    // ----- selection -----
    if (valid.length === 0) {
      findings.push({ step, part: 'select', code: V.extra, kind: 'slip', cells: [row.pick], d: { pick: row.pick } });
    } else if (!valid.includes(row.pick)) {
      const codes: string[] = [];
      if (s.done.includes(row.pick)) codes.push('D_SEL_FINALIZED');
      for (const b of V.selBugs) if (SELECT[b](g, s, ctx).includes(row.pick)) codes.push(b);
      if (!codes.length) codes.push(prevDist[row.pick] === INF ? 'D_SEL_UNREACHED' : variant === 'bfs' ? 'B_SEL_NOT_FRONT' : 'D_SEL_NOT_MIN');
      findings.push({
        step, part: 'select', code: codes[0], kind: 'concept', also: codes.slice(1), cells: [row.pick],
        d: { pick: row.pick, valid, pickDist: prevDist[row.pick], best: prevDist[valid[0]], last, vname, variant, queue: disc.filter((x) => !s.done.includes(x) && prevDist[x] < INF) },
      });
    }

    // ----- update, judged from the student's own pick and previous row (ECF) -----
    const s1: DState = { dist: prevDist, done: s.done.includes(row.pick) ? s.done : [...s.done, row.pick] };
    const expected = RELAX[V.relax](g, s1, row.pick);
    const diffs = g.nodes.filter((v) => !eq(row.dist[v], expected[v]));
    if (diffs.length) {
      const full: string[] = [];
      let bestPartial: { code: string; explained: string[] } | null = null;
      for (const b of V.relBugs) {
        if (b === 'D_REL_IGNORES_DIRECTION' && !g.directed) continue;
        const out = RELAX[b](g, s1, row.pick);
        const mism = g.nodes.filter((v) => !eq(out[v], row.dist[v]));
        if (!mism.length) { full.push(b); continue; }
        const explained = diffs.filter((v) => eq(out[v], row.dist[v]));
        const introduced = g.nodes.filter((v) => !eq(out[v], expected[v]) && eq(row.dist[v], expected[v]));
        if (explained.length && !introduced.length && (!bestPartial || explained.length > bestPartial.explained.length))
          bestPartial = { code: b, explained };
      }
      const u = row.pick;
      const cellInfo = (v: string) => {
        const w = weight(g, u, v);
        const calc = w === undefined ? '' : variant === 'prim' ? `${w}` : variant === 'bfs' ? `${prevDist[u]} + 1` : `${prevDist[u]} + ${w}`;
        return { u, v, du: prevDist[u], w, wRev: weight(g, v, u), prev: prevDist[v], got: row.dist[v], expected: expected[v], vname, calc, variant };
      };
      let leftover = diffs;
      if (full.length) {
        findings.push({ step, part: 'relax', code: full[0], kind: 'concept', also: full.slice(1), cells: diffs, d: { ...cellInfo(diffs[0]), cells: diffs.map(cellInfo) } });
        leftover = [];
      } else if (bestPartial) {
        findings.push({ step, part: 'relax', code: bestPartial.code, kind: 'concept', cells: bestPartial.explained, d: { ...cellInfo(bestPartial.explained[0]), cells: bestPartial.explained.map(cellInfo) } });
        leftover = diffs.filter((v) => !bestPartial!.explained.includes(v));
      }
      const adj = new Set(neighbors(g, u).map((x) => x.v));
      for (const v of leftover) {
        let code = 'D_SLIP_ARITH';
        if (!adj.has(v) && !eq(row.dist[v], prevDist[v])) code = 'D_SLIP_NOT_ADJACENT';
        else if (adj.has(v) && eq(row.dist[v], prevDist[v]) && expected[v] !== prevDist[v]) code = 'D_SLIP_MISSED';
        else if (adj.has(v) && s1.done.includes(v) && v !== u) code = 'D_SLIP_FINALIZED_CHANGED';
        if (v === u && !eq(row.dist[v], prevDist[v])) code = 'D_SLIP_FINALIZED_CHANGED';
        findings.push({ step, part: 'relax', code, kind: 'slip', cells: [v], d: cellInfo(v) });
      }
    }

    updateDiscovery(disc, prevDist, row.dist, g.nodes);
    s = { dist: row.dist, done: s1.done };
    last = row.pick;
  });

  // ----- stopping -----
  const remaining = V.select(g, s, { last, discovery: disc });
  if (remaining.length) {
    findings.push({ step: rows.length + 1, part: 'stop', code: V.early, kind: 'slip', cells: remaining, d: { remaining } });
  }
  const truth = trueDistances(g, variant);
  const finalDist = rows.length ? rows[rows.length - 1].dist : initState(g).dist;
  const finalCorrect = variant === 'prim' ? total(finalDist) === total(truth) : g.nodes.every((v) => eq(finalDist[v], truth[v]));
  return summarize(findings, finalCorrect, rows.length);
}

/** The first row at which a trace differs from what the correct algorithm would do from the same state. */
export function firstDivergence(g: Graph, rows: DRow[], variant: Variant = 'dijkstra'): number {
  const V = VARIANTS[variant];
  let s = initState(g);
  const disc = [g.source];
  let last: string | null = null;
  for (let i = 0; i < rows.length; i++) {
    const valid = V.select(g, s, { last, discovery: disc });
    if (!valid.includes(rows[i].pick)) return i + 1;
    const s1 = { dist: s.dist, done: [...s.done, rows[i].pick] };
    const exp = RELAX[V.relax](g, s1, rows[i].pick);
    if (g.nodes.some((v) => exp[v] !== rows[i].dist[v])) return i + 1;
    updateDiscovery(disc, s.dist, rows[i].dist, g.nodes);
    s = { dist: rows[i].dist, done: s1.done };
    last = rows[i].pick;
  }
  return V.select(g, s, { last, discovery: disc }).length ? rows.length + 1 : 0;
}
