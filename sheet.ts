// Sheet models (what the student types) and conversion to engine rows.

import { INF, fmt, type Graph } from '../engine/graph';
import { initState, type DRow } from '../engine/dijkstra';
import { initResidual, residualKeys, type FFinal, type FRow } from '../engine/flow';

export type DSheetRow = { pick: string; cells: Record<string, string> };
export type DSheet = { rows: DSheetRow[] };
export type FSheetCol = { path: string; bn: string; cells: Record<string, string> };
export type FSheet = { cols: FSheetCol[]; maxflow: string };
export type SheetError = { msg: string; row?: number; cell?: string };

export function parseNum(s: string): number {
  const t = s.trim().toLowerCase();
  if (t === '' || t === '∞' || t === 'inf' || t === 'infinity' || t === '-' || t === '—' || t === 'oo') return INF;
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  return NaN;
}
export function parseInt0(s: string): number {
  const t = s.trim();
  return /^-?\d+$/.test(t) ? parseInt(t, 10) : NaN;
}

export function dInitialCells(g: Graph): Record<string, string> {
  const s = initState(g);
  return Object.fromEntries(g.nodes.map((v) => [v, fmt(s.dist[v])]));
}

export function newDSheet(g: Graph): DSheet {
  return { rows: [{ pick: '', cells: dInitialCells(g) }] };
}

export function dSheetFromRows(g: Graph, rows: DRow[]): DSheet {
  return { rows: rows.map((r) => ({ pick: r.pick, cells: Object.fromEntries(g.nodes.map((v) => [v, fmt(r.dist[v])])) })) };
}

export function dRowsFromSheet(g: Graph, sh: DSheet): { rows: DRow[] } | { error: SheetError } {
  const rows: DRow[] = [];
  for (let i = 0; i < sh.rows.length; i++) {
    const r = sh.rows[i];
    if (!r.pick) return { error: { msg: `Row ${i + 1}: choose the vertex you finalised in this round.`, row: i, cell: 'pick' } };
    const dist: Record<string, number> = {};
    const earlier = sh.rows.slice(0, i).map((x) => x.pick);
    for (const v of g.nodes) {
      // exam habit: finalised columns are often left blank afterwards — read blank as "unchanged"
      if ((r.cells[v] ?? '').trim() === '' && earlier.includes(v) && i > 0) { dist[v] = rows[i - 1].dist[v]; continue; }
      const x = parseNum(r.cells[v] ?? '');
      if (Number.isNaN(x)) return { error: { msg: `Row ${i + 1}, column ${v}: “${r.cells[v]}” is not a number. Use a whole number or ∞.`, row: i, cell: v } };
      dist[v] = x;
    }
    rows.push({ pick: r.pick, dist });
  }
  if (!rows.length) return { error: { msg: 'Add at least one row before checking.' } };
  return { rows };
}

export function fInitialCells(g: Graph): Record<string, string> {
  const R = initResidual(g);
  return Object.fromEntries(residualKeys(g).map((k) => [k, String(R[k])]));
}

export function newFSheet(g: Graph): FSheet {
  return { cols: [{ path: '', bn: '', cells: fInitialCells(g) }], maxflow: '' };
}

export function fSheetFromRows(g: Graph, rows: FRow[], final: FFinal): FSheet {
  return {
    cols: rows.map((r) => ({ path: r.path.join(' '), bn: String(r.bottleneck), cells: Object.fromEntries(residualKeys(g).map((k) => [k, String(r.residual[k] ?? 0)])) })),
    maxflow: String(final.maxflow),
  };
}

export function parsePath(g: Graph, s: string): string[] | null {
  const letters = (s.match(/[a-zA-Z]/g) ?? []).map((c) => c.toLowerCase());
  if (!letters.length || letters.some((c) => !g.nodes.includes(c))) return null;
  return letters;
}

export function fRowsFromSheet(g: Graph, sh: FSheet): { rows: FRow[]; final: FFinal } | { error: SheetError } {
  const rows: FRow[] = [];
  const keys = residualKeys(g);
  for (let i = 0; i < sh.cols.length; i++) {
    const c = sh.cols[i];
    const path = parsePath(g, c.path);
    if (!path) return { error: { msg: `Round ${i + 1}: write the augmenting path with vertex names, for example “s a c t”.`, row: i, cell: 'path' } };
    const bn = parseInt0(c.bn);
    if (Number.isNaN(bn)) return { error: { msg: `Round ${i + 1}: the bottleneck must be a whole number.`, row: i, cell: 'bn' } };
    const residual: Record<string, number> = {};
    for (const k of keys) {
      const x = parseInt0(c.cells[k] ?? '');
      if (Number.isNaN(x)) return { error: { msg: `Round ${i + 1}, ${k.replace('>', '→')}: enter the residual capacity as a whole number.`, row: i, cell: k } };
      residual[k] = x;
    }
    rows.push({ path, bottleneck: bn, residual });
  }
  const mf = parseInt0(sh.maxflow);
  if (Number.isNaN(mf)) return { error: { msg: 'Write the maximum flow value at the bottom once no augmenting path is left.', cell: 'maxflow' } };
  return { rows, final: { maxflow: mf } };
}

// ---------------- generic sheets for every algorithm ----------------
import type { Problem, Trace } from '../engine/registry';
import { ALGOS, stepsExpected } from '../engine/registry';
import { ekey, type KRow } from '../engine/kruskal';
import { EXTRACTIONS } from '../engine/heap';

export type KSheet = { rows: { edge: string; take: string }[] };
export type OSheet = { order: string[] }; // positions after the start vertex
export type ASheet = { rows: string[][] };
export type HSheet = { slots: string[] };
export type AnySheet =
  | { kind: 'pick'; s: DSheet }
  | { kind: 'flow'; s: FSheet }
  | { kind: 'kruskal'; s: KSheet }
  | { kind: 'order'; s: OSheet }
  | { kind: 'array'; s: ASheet }
  | { kind: 'hash'; s: HSheet };

/** Length of each array row the student fills in. */
export function rowLengths(p: Problem): number[] {
  const n = p.arr!.length;
  if (p.algo === 'extractmin') return Array.from({ length: EXTRACTIONS }, (_, k) => n - k - 1);
  return Array.from({ length: stepsExpected(p) }, () => n);
}

export function newSheet(p: Problem): AnySheet {
  switch (ALGOS[p.algo].sheet) {
    case 'pick': return { kind: 'pick', s: newDSheet(p.graph!) };
    case 'flow': return { kind: 'flow', s: newFSheet(p.graph!) };
    case 'kruskal': return { kind: 'kruskal', s: { rows: [{ edge: '', take: '' }] } };
    case 'order': return { kind: 'order', s: { order: Array.from({ length: p.graph!.nodes.length - 1 }, () => '') } };
    case 'array': {
      // first row starts as a copy of the input, later rows are added one at a time
      const lens = rowLengths(p);
      return { kind: 'array', s: { rows: [p.arr!.slice(0, lens[0]).map(String)] } };
    }
    case 'hash': return { kind: 'hash', s: { slots: p.hash!.keys.map(() => '') } };
  }
}

export function sheetFromTrace(p: Problem, t: Trace): AnySheet {
  switch (t.kind) {
    case 'pick': return { kind: 'pick', s: dSheetFromRows(p.graph!, t.rows) };
    case 'flow': return { kind: 'flow', s: fSheetFromRows(p.graph!, t.rows, t.final) };
    case 'kruskal': return { kind: 'kruskal', s: { rows: t.rows.map((r) => ({ edge: r.edge, take: r.take })) } };
    case 'order': return { kind: 'order', s: { order: t.order.slice(1) } };
    case 'array': return { kind: 'array', s: { rows: t.rows.map((r) => r.map(String)) } };
    case 'hash': return { kind: 'hash', s: { slots: t.slots.map(String) } };
  }
}

export function traceFromSheet(p: Problem, sh: AnySheet): { trace: Trace } | { error: SheetError } {
  const g = p.graph;
  switch (sh.kind) {
    case 'pick': { const r = dRowsFromSheet(g!, sh.s); return 'error' in r ? r : { trace: { kind: 'pick', rows: r.rows } }; }
    case 'flow': { const r = fRowsFromSheet(g!, sh.s); return 'error' in r ? r : { trace: { kind: 'flow', rows: r.rows, final: r.final } }; }
    case 'kruskal': {
      const rows: KRow[] = [];
      for (let i = 0; i < sh.s.rows.length; i++) {
        const r = sh.s.rows[i];
        if (!r.edge) return { error: { msg: `Row ${i + 1}: choose the edge you considered.`, row: i, cell: 'edge' } };
        if (r.take !== 'add' && r.take !== 'skip') return { error: { msg: `Row ${i + 1}: choose add or skip.`, row: i, cell: 'take' } };
        rows.push({ edge: r.edge, take: r.take });
      }
      return { trace: { kind: 'kruskal', rows } };
    }
    case 'order': {
      const filled = sh.s.order.filter(Boolean);
      const firstBlank = sh.s.order.findIndex((x) => !x);
      if (firstBlank >= 0 && sh.s.order.slice(firstBlank).some(Boolean)) return { error: { msg: `Position ${firstBlank + 2}: fill the positions in order, without gaps.`, row: firstBlank, cell: 'v' } };
      if (!filled.length) return { error: { msg: 'Fill in at least one vertex after the start.' } };
      return { trace: { kind: 'order', order: [g!.source, ...filled] } };
    }
    case 'array': {
      const lens = rowLengths(p);
      const rows: number[][] = [];
      for (let i = 0; i < sh.s.rows.length; i++) {
        const r = sh.s.rows[i].slice(0, lens[i]);
        const nums = r.map((x) => parseInt0(x));
        const bad = nums.findIndex((x) => Number.isNaN(x));
        if (bad >= 0) return { error: { msg: `Row ${i + 1}, position ${bad}: enter a whole number.`, row: i, cell: String(bad) } };
        rows.push(nums);
      }
      if (!rows.length) return { error: { msg: 'Add at least one row before checking.' } };
      return { trace: { kind: 'array', rows } };
    }
    case 'hash': {
      const slots: number[] = [];
      for (let i = 0; i < sh.s.slots.length; i++) {
        const x = parseInt0(sh.s.slots[i]);
        if (Number.isNaN(x) || x < 0 || x >= p.hash!.m) return { error: { msg: `Key ${p.hash!.keys[i]}: enter a slot from 0 to ${p.hash!.m - 1}.`, row: i, cell: 'slot' } };
        slots.push(x);
      }
      return { trace: { kind: 'hash', slots } };
    }
  }
}

export const edgeLabel = (k: string, g: { edges: { u: string; v: string; w: number }[] }) => {
  const e = g.edges.find((x) => ekey(x) === k);
  return e ? `${k.replace('-', '–')} (${e.w})` : k;
};
