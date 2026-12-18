// Kruskal: the student lists the edges in the order they consider them and writes add / skip.
import type { Edge, Graph } from './graph';
import { summarize, type Diagnosis, type Finding } from './types';

export type KRow = { edge: string; take: 'add' | 'skip' };
export const ekey = (e: Edge) => (e.u < e.v ? `${e.u}-${e.v}` : `${e.v}-${e.u}`);
export const edgeOf = (g: Graph, k: string) => g.edges.find((e) => ekey(e) === k);

class DSU {
  p: Record<string, string> = {};
  constructor(nodes: string[]) { for (const v of nodes) this.p[v] = v; }
  find(x: string): string { while (this.p[x] !== x) x = this.p[x]; return x; }
  union(a: string, b: string) { this.p[this.find(a)] = this.find(b); }
}

const sorted = (g: Graph) => g.edges.slice().sort((a, b) => a.w - b.w || ekey(a).localeCompare(ekey(b)));

export function kruskalRows(g: Graph, policy = 'correct'): KRow[] {
  const dsu = new DSU(g.nodes);
  const rows: KRow[] = [];
  let added = 0;
  const touched = new Set<string>();
  let order = sorted(g);
  if (policy === 'K_GROWS_ONE_TREE') {
    // Prim's order: always the cheapest edge leaving the tree that contains the first vertex
    order = [];
    const inTree = new Set([g.nodes[0]]);
    const left = g.edges.slice();
    while (left.length) {
      const cand = left.filter((e) => inTree.has(e.u) !== inTree.has(e.v)).sort((a, b) => a.w - b.w || ekey(a).localeCompare(ekey(b)));
      const e = cand[0] ?? left.sort((a, b) => a.w - b.w)[0];
      order.push(e);
      left.splice(left.indexOf(e), 1);
      inTree.add(e.u); inTree.add(e.v);
    }
  }
  for (const e of order) {
    if (added === g.nodes.length - 1) break;
    let take: 'add' | 'skip';
    if (policy === 'K_ADDS_CYCLE') take = 'add';
    else if (policy === 'K_SKIPS_TOUCHED') take = touched.has(e.u) && touched.has(e.v) ? 'skip' : dsu.find(e.u) !== dsu.find(e.v) ? 'add' : 'skip';
    else take = dsu.find(e.u) !== dsu.find(e.v) ? 'add' : 'skip';
    rows.push({ edge: ekey(e), take });
    if (take === 'add') { dsu.union(e.u, e.v); added++; touched.add(e.u); touched.add(e.v); }
  }
  return rows;
}

export function mstWeight(g: Graph): number {
  return kruskalRows(g).filter((r) => r.take === 'add').reduce((a, r) => a + edgeOf(g, r.edge)!.w, 0);
}

export function diagnoseKruskal(g: Graph, rows: KRow[]): Diagnosis {
  const findings: Finding[] = [];
  const dsu = new DSU(g.nodes);
  const considered = new Set<string>();
  const touched = new Set<string>();
  let added = 0, weightSum = 0, cycle = false;
  rows.forEach((r, i) => {
    const step = i + 1;
    const e = edgeOf(g, r.edge);
    if (!e) return;
    const left = g.edges.filter((x) => !considered.has(ekey(x)));
    const minW = Math.min(...left.map((x) => x.w));
    const d: Record<string, unknown> = { edge: r.edge, w: e.w, minW, mins: left.filter((x) => x.w === minW).map(ekey) };
    if (added === g.nodes.length - 1) {
      findings.push({ step, part: 'stop', code: 'K_EXTRA', kind: 'slip', cells: [r.edge], d });
    } else if (considered.has(r.edge)) {
      findings.push({ step, part: 'select', code: 'K_REPEAT', kind: 'slip', cells: [r.edge], d });
    } else if (e.w > minW) {
      // was it the cheapest edge leaving the first tree (Prim's rule)?
      const root = dsu.find(g.nodes[0]);
      const leaving = left.filter((x) => (dsu.find(x.u) === root) !== (dsu.find(x.v) === root));
      const lw = Math.min(...leaving.map((x) => x.w));
      const prim = leaving.some((x) => ekey(x) === r.edge) && e.w === lw;
      findings.push({ step, part: 'select', code: prim ? 'K_GROWS_ONE_TREE' : 'K_NOT_SORTED', kind: 'concept', cells: [r.edge], d });
    }
    const same = dsu.find(e.u) === dsu.find(e.v);
    if (added < g.nodes.length - 1) {
      if (r.take === 'add' && same) { findings.push({ step, part: 'relax', code: 'K_ADDS_CYCLE', kind: 'concept', cells: [r.edge], d: { ...d, u: e.u, v: e.v } }); cycle = true; }
      if (r.take === 'skip' && !same) {
        const both = touched.has(e.u) && touched.has(e.v);
        findings.push({ step, part: 'relax', code: both ? 'K_SKIPS_TOUCHED' : 'K_SLIP_SKIP', kind: both ? 'concept' : 'slip', cells: [r.edge], d: { ...d, u: e.u, v: e.v } });
      }
    }
    considered.add(r.edge);
    if (r.take === 'add') { if (!same) dsu.union(e.u, e.v); added++; weightSum += e.w; touched.add(e.u); touched.add(e.v); }
  });
  if (added < g.nodes.length - 1) {
    const rest = g.edges.filter((x) => !considered.has(ekey(x)) && dsu.find(x.u) !== dsu.find(x.v));
    if (rest.length) findings.push({ step: rows.length + 1, part: 'stop', code: 'K_STOPPED_EARLY', kind: 'slip', cells: rest.map(ekey), d: { added, need: g.nodes.length - 1 } });
  }
  return summarize(findings, !cycle && added === g.nodes.length - 1 && weightSum === mstWeight(g), rows.length);
}

export function kruskalDivergence(g: Graph, rows: KRow[]): number {
  const d = diagnoseKruskal(g, rows);
  return d.first?.step ?? 0;
}
