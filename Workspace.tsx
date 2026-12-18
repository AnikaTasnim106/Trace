// The problem panel (statement + picture) and the trace sheet, for any algorithm.
import type { ReactNode } from 'react';
import { GraphView, type GraphMarks } from './GraphView';
import { ArraySheet, DijkstraSheet, FlowSheet, HashSheet, KruskalSheet, OrderSheet } from './Sheets';
import { ArrayStrip, HashTable, HeapTree } from './Visual';
import { isForward } from '../engine/flow';
import { ekey } from '../engine/kruskal';
import type { Diagnosis } from '../engine/types';
import type { Problem } from '../engine/registry';
import { parsePath, rowLengths, type AnySheet, type SheetError } from '../state/sheet';

export function taskText(p: Problem): ReactNode {
  const s = p.graph?.source;
  switch (p.algo) {
    case 'dijkstra': return <>Find the shortest distance from <strong>{s}</strong> to every vertex with Dijkstra’s algorithm. Write one row per round.</>;
    case 'prim': return <>Build a minimum spanning tree with Prim’s algorithm, starting from <strong>{s}</strong>. Write one row per round. A vertex’s key is its cheapest edge to the tree.</>;
    case 'bfs': return <>Run breadth-first search from <strong>{s}</strong>. Write one row per round: the vertex you take from the queue, and every vertex’s level (∞ = not found yet).</>;
    case 'dfs': return <>Run DFS from <strong>{s}</strong>, taking neighbours in alphabetical order. Write the order in which vertices are first visited.</>;
    case 'kruskal': return <>Run Kruskal. List the edges in the order you consider them and decide for each one whether it is added to the tree.</>;
    case 'flow': return <>Find the maximum flow from <strong>s</strong> to <strong>t</strong> with Edmonds-Karp. Write one column per round: the path, how much you push (the bottleneck), and the capacity left on every edge.</>;
    case 'insertion': return <>Sort ascending with insertion sort. After each pass (inserting the next element), write the whole array.</>;
    case 'selection': return <>Sort ascending with selection sort (find the smallest remaining element and swap it to the front). After each pass, write the whole array.</>;
    case 'bubble': return <>Sort ascending with bubble sort (largest element moves to the end each pass). After each pass, write the whole array.</>;
    case 'buildheap': return <>Build a <strong>min-heap</strong> with the bottom-up method. After each sift-down, write the whole array.</>;
    case 'extractmin': return <>This array is a <strong>min-heap</strong>. Remove the minimum three times, and after each removal write the array that remains.</>;
    case 'hash': {
      const { m, method } = p.hash!;
      return (
        <>Insert the keys into a table of size <strong>m = {m}</strong> using <strong>{method} probing</strong>, with h1(k) = k mod {m}
          {method === 'linear' && <> and probes (h1(k) + i) mod {m}</>}
          {method === 'quadratic' && <> and probes (h1(k) + i²) mod {m}</>}
          {method === 'double' && <>, h2(k) = 1 + (k mod {m - 1}) and probes (h1(k) + i·h2(k)) mod {m}</>}, for i = 0, 1, 2, …
        </>
      );
    }
  }
}

export const pickLabel = (p: Problem) => (p.algo === 'prim' ? 'Added' : p.algo === 'bfs' ? 'Dequeued' : 'Finalised');
const stepLabel = (p: Problem) => (i: number) => (p.algo === 'buildheap' ? `sift ${Math.floor(p.arr!.length / 2) - 1 - i}` : p.algo === 'extractmin' ? `remove ${i + 1}` : `pass ${i + 1}`);

export function Visual({ p, sheet, focus, diag, onNode }: { p: Problem; sheet: AnySheet; focus: number; diag: Diagnosis | null; onNode?: (v: string) => void }) {
  const fs = diag ? diag.findings.filter((f) => f.step === focus + 1) : [];
  const flagged = fs.flatMap((f) => f.cells);
  const g = p.graph;
  if (g) {
    const marks: GraphMarks = {};
    let legend: ReactNode = null;
    if (sheet.kind === 'pick') {
      const rows = sheet.s.rows, r = rows[focus];
      marks.done = rows.slice(0, focus).map((x) => x.pick).filter(Boolean);
      marks.pick = r?.pick || null;
      if (r) marks.tags = Object.fromEntries(g.nodes.map((v) => [v, (r.cells[v] ?? '').trim() || '∞']));
      marks.flaggedNodes = flagged;
      const noun = p.algo === 'prim' ? 'key' : p.algo === 'bfs' ? 'level' : 'distance';
      legend = <>Showing round {focus + 1}: <span className="lg-done">{p.algo === 'prim' ? 'in the tree' : 'picked before'}</span>, <span className="lg-pick">picked now</span>; the number beside each vertex is your {noun}.</>;
    } else if (sheet.kind === 'flow') {
      const c = sheet.s.cols[focus];
      if (c) {
        const path = parsePath(g, c.path);
        if (path) marks.pathKeys = path.slice(1).map((v, i) => `${path[i]}>${v}`);
        marks.edgeText = Object.fromEntries(g.edges.map((e) => {
          const k = `${e.u}>${e.v}`;
          const rem = parseInt(c.cells[k] ?? '', 10);
          return [k, Number.isNaN(rem) ? String(e.w) : `${e.w - rem}/${e.w}`];
        }));
        const back = path?.slice(1).some((v, i) => !isForward(g, `${path[i]}>${v}`));
        legend = <>Showing round {focus + 1}: <span className="lg-path">your augmenting path</span>{back ? ', dashed where it uses a back edge' : ''}, labels are flow/capacity after that round.</>;
      }
      marks.flaggedKeys = flagged.filter((k) => k.includes('>'));
    } else if (sheet.kind === 'kruskal') {
      const added = sheet.s.rows.slice(0, focus + 1).filter((r) => r.take === 'add' && r.edge).map((r) => r.edge);
      const keyOf = (k: string) => { const e = g.edges.find((x) => ekey(x) === k)!; return `${e.u}>${e.v}`; };
      marks.pathKeys = added.map(keyOf);
      marks.flaggedKeys = flagged.filter((k) => k.includes('-')).map(keyOf);
      legend = <>Showing step {focus + 1}: <span className="lg-path">edges added so far</span>.</>;
    } else if (sheet.kind === 'order') {
      const order = [g.source, ...sheet.s.order];
      marks.done = order.slice(0, focus + 1).filter(Boolean);
      marks.pick = order[focus + 1] || null;
      marks.flaggedNodes = flagged;
      legend = <>Showing position {focus + 2}: <span className="lg-done">visited before</span>, <span className="lg-pick">visited now</span>.</>;
    }
    return (
      <>
        <GraphView g={g} marks={marks} onNode={onNode} label={`${p.title}. ${g.edges.map((e) => `${e.u} to ${e.v}${g.unweighted ? '' : ` weight ${e.w}`}`).join(', ')}`} />
        {legend && <p className="legend">{legend}</p>}
      </>
    );
  }
  if (sheet.kind === 'array') {
    const rows = sheet.s.rows;
    const lens = rowLengths(p);
    const cur = (rows[focus] ?? p.arr!.map(String)).slice(0, lens[focus] ?? p.arr!.length);
    const prev = focus === 0 ? p.arr!.map(String) : rows[focus - 1];
    return (
      <>
        <p className="small">Input</p>
        <ArrayStrip values={p.arr!} label={`Input array ${p.arr!.join(', ')}`} />
        <p className="small">Your array after {stepLabel(p)(focus)}</p>
        <ArrayStrip values={cur} prev={p.algo === 'extractmin' ? undefined : prev} flagged={flagged} label={`Your array: ${cur.join(', ')}`} />
        {(p.algo === 'buildheap' || p.algo === 'extractmin') && <HeapTree values={cur} flagged={flagged} label="Your array drawn as a tree" />}
        <p className="legend">{p.algo === 'buildheap' || p.algo === 'extractmin' ? 'The children of index i are at 2i + 1 and 2i + 2.' : 'Shaded cells changed in this pass.'}</p>
      </>
    );
  }
  if (sheet.kind === 'hash') {
    return (
      <>
        <p className="small">Keys, in insertion order: {p.hash!.keys.join(', ')}</p>
        <HashTable spec={p.hash!} slots={sheet.s.slots} upto={focus} flagged={flagged} />
        <p className="legend">The table as you have filled it before key {p.hash!.keys[focus]}.</p>
      </>
    );
  }
  return null;
}

export function SheetView({ p, sheet, setSheet, focus, setFocus, diag, error }: {
  p: Problem; sheet: AnySheet; setSheet: (s: AnySheet) => void; focus: number; setFocus: (i: number) => void; diag: Diagnosis | null; error: SheetError | null;
}) {
  const common = { focus, setFocus, diag, error };
  switch (sheet.kind) {
    case 'pick': return <DijkstraSheet g={p.graph!} sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'pick', s })} pickLabel={pickLabel(p)} {...common} />;
    case 'flow': return <FlowSheet g={p.graph!} sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'flow', s })} {...common} />;
    case 'kruskal': return <KruskalSheet g={p.graph!} sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'kruskal', s })} {...common} />;
    case 'order': return <OrderSheet g={p.graph!} sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'order', s })} {...common} />;
    case 'array': return <ArraySheet sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'array', s })} lens={rowLengths(p)} initial={p.arr!} rowLabel={stepLabel(p)} {...common} />;
    case 'hash': return <HashSheet keys={p.hash!.keys} sheet={sheet.s} setSheet={(s) => setSheet({ kind: 'hash', s })} {...common} />;
  }
}

/** Clicking a vertex fills the selected row: the pick, the next DFS position, or the augmenting path. */
export function nodeClick(p: Problem, sheet: AnySheet, focus: number, v: string): AnySheet | null {
  if (sheet.kind === 'pick') return { kind: 'pick', s: { rows: sheet.s.rows.map((r, i) => (i === focus ? { ...r, pick: v } : r)) } };
  if (sheet.kind === 'order') return { kind: 'order', s: { order: sheet.s.order.map((x, i) => (i === focus ? v : x)) } };
  if (sheet.kind === 'flow') {
    const cols = sheet.s.cols.slice();
    if (!cols[focus]) return null;
    const cur = parsePath(p.graph!, cols[focus].path) ?? [];
    const next = v === p.graph!.source || cur[cur.length - 1] === p.graph!.sink ? [v] : [...cur, v];
    cols[focus] = { ...cols[focus], path: next.join(' ') };
    return { kind: 'flow', s: { ...sheet.s, cols } };
  }
  return null;
}
