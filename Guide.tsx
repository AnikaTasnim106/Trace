// "How to fill this table": plain-language rules for each algorithm, and a worked first step.
import { INF, fmt, weight } from '../engine/graph';
import { solve, variantOf, type Problem } from '../engine/registry';
import { edgeOf } from '../engine/kruskal';
import { h1 } from '../engine/hashing';
import { sheetFromTrace, type AnySheet } from '../state/sheet';

export function howTo(p: Problem): string[] {
  switch (p.algo) {
    case 'dijkstra': return [
      'Each row is one round. In “Finalised”, choose the unvisited vertex with the smallest distance. You can click it in the graph.',
      'Update its neighbours: new distance = its distance + edge weight, but only if that is smaller than what is there.',
      'Copy every other number down unchanged. ∞ means “not reached yet”.',
    ];
    case 'prim': return [
      'Each row is one round. In “Added”, choose the vertex outside the tree with the smallest key. You can click it in the graph.',
      'For each neighbour outside the tree: key = the edge weight to the vertex you just added, if that is smaller than its key now.',
      'Copy every other number down unchanged.',
    ];
    case 'bfs': return [
      'Each row is one round. In “Dequeued”, take the vertex at the front of the queue: the one discovered earliest.',
      'Each neighbour that hasn’t been discovered yet gets this vertex’s level + 1, and joins the queue in alphabetical order.',
      'Never change a level once it is set. Copy everything else down.',
    ];
    case 'dfs': return [
      `Start at ${p.graph!.source}. From the current vertex, go to its first unvisited neighbour in alphabetical order.`,
      'If it has none, go back to the vertex you came from and try again from there.',
      'Write each vertex the first time you reach it.',
    ];
    case 'kruskal': return [
      'Go through the edges from lightest to heaviest.',
      'Add an edge if its two ends are not connected yet; otherwise skip it (it would make a cycle).',
      'Stop when you have added one edge fewer than the number of vertices.',
    ];
    case 'flow': return [
      'Each column is one round. Find a shortest path from s to t (fewest edges) that only uses edges with residual capacity above 0.',
      'The bottleneck is the smallest residual capacity on that path.',
      'Subtract the bottleneck from each edge on the path and add it to each reverse (back) edge. When no path is left, the max flow is the sum of the bottlenecks.',
    ];
    case 'insertion': return [
      'Pass 1 takes the value at index 1, pass 2 the value at index 2, and so on.',
      'Slide that value left past every larger value in front of it.',
      'Write the whole array after each pass.',
    ];
    case 'selection': return [
      'Pass 1 looks at the whole array, pass 2 from index 1 onwards, and so on.',
      'Find the smallest value in that part and swap it with the first value of that part.',
      'Write the whole array after each pass.',
    ];
    case 'bubble': return [
      'In each pass, compare neighbours from left to right and swap them if the left one is bigger.',
      'Each pass carries the largest remaining value to the end, so the next pass can stop one place earlier.',
      'Write the whole array after each pass.',
    ];
    case 'buildheap': return [
      `Start at the last parent (index ${Math.floor(p.arr!.length / 2) - 1}) and work back to index 0.`,
      'At each index, sift down: swap with the smaller child while that child is smaller, and keep going down.',
      'Write the whole array after each sift-down. The children of index i are at 2i + 1 and 2i + 2.',
    ];
    case 'extractmin': return [
      'Take out the root: it is the minimum.',
      'Move the last value of the array to the root.',
      'Sift it down: swap with the smaller child while that child is smaller. Write the array after each removal.',
    ];
    case 'hash': return [
      `Start at the home slot: k mod ${p.hash!.m}.`,
      'If that slot is taken, try the next probe (i = 1, 2, …) using the formula above.',
      'Write the first free slot you find.',
    ];
  }
}

const arr = (a: number[]) => `[${a.join(', ')}]`;

/** Fills in the first step of the correct trace (and opens the second), with an explanation of why. */
export function firstStep(p: Problem): { sheet: AnySheet; text: string } {
  const t = solve(p);
  const full = sheetFromTrace(p, t);
  switch (full.kind) {
    case 'pick': {
      const r = full.s.rows[0];
      const row = (t as { rows: { pick: string; dist: Record<string, number> }[] }).rows[0];
      const v = variantOf(p.algo);
      const noun = v === 'prim' ? 'key' : v === 'bfs' ? 'level' : 'distance';
      const verb = v === 'prim' ? 'added to the tree' : v === 'bfs' ? 'dequeued' : 'finalised';
      const changed = p.graph!.nodes.filter((x) => x !== row.pick && row.dist[x] !== INF);
      const parts = changed.map((x) => {
        const w = weight(p.graph!, row.pick, x);
        return v === 'prim' ? `${x} = ${w}` : v === 'bfs' ? `${x} = 0 + 1 = 1` : `${x} = 0 + ${w} = ${row.dist[x]}`;
      });
      return {
        sheet: { kind: 'pick', s: { rows: [r, { pick: '', cells: { ...r.cells } }] } },
        text: `Round 1: ${v === 'bfs' ? `${row.pick} is the only vertex in the queue, so it is dequeued` : `${row.pick} has the smallest ${noun} (0), so it is ${verb}`}. Its neighbours get ${parts.join(', ')}. Everything else stays ∞. Round 2 is ready for you.`,
      };
    }
    case 'flow': {
      const c = full.s.cols[0];
      return {
        sheet: { kind: 'flow', s: { cols: [c, { path: '', bn: '', cells: { ...c.cells } }], maxflow: '' } },
        text: `Round 1: the shortest path is ${c.path.split(' ').join('→')}. Its smallest residual capacity is ${c.bn}, so push ${c.bn}: each edge on the path loses ${c.bn}, and each back edge gains ${c.bn}. Round 2 is ready for you.`,
      };
    }
    case 'kruskal': {
      const r = full.s.rows[0];
      const e = edgeOf(p.graph!, r.edge)!;
      return {
        sheet: { kind: 'kruskal', s: { rows: [r, { edge: '', take: '' }] } },
        text: `Step 1: the lightest edge is ${r.edge.replace('-', '–')} (weight ${e.w}). ${e.u} and ${e.v} are not connected yet, so it is added. Step 2 is ready for you.`,
      };
    }
    case 'order': {
      const n = full.s.order.length;
      return {
        sheet: { kind: 'order', s: { order: [full.s.order[0], ...Array(n - 1).fill('')] } },
        text: `Position 2: from ${p.graph!.source}, the first unvisited neighbour in alphabetical order is ${full.s.order[0]}. Carry on from ${full.s.order[0]}.`,
      };
    }
    case 'array': {
      const rows = (t as { rows: number[][] }).rows;
      const a0 = p.arr!, a1 = rows[0];
      let text = '';
      if (p.algo === 'insertion') text = a0[0] < a0[1]
        ? `Pass 1: take ${a0[1]}. The value before it (${a0[0]}) is smaller, so it stays where it is: ${arr(a1)}.`
        : `Pass 1: take ${a0[1]} and slide it left past every larger value: ${arr(a0)} → ${arr(a1)}.`;
      if (p.algo === 'selection') { const m = Math.min(...a0); text = `Pass 1: the smallest value is ${m}. Swap it with the first value: ${arr(a0)} → ${arr(a1)}.`; }
      if (p.algo === 'bubble') text = `Pass 1: compare neighbours left to right and swap when the left one is bigger. ${Math.max(...a0)} ends up at the end: ${arr(a0)} → ${arr(a1)}.`;
      if (p.algo === 'buildheap') { const i = Math.floor(a0.length / 2) - 1; text = `Step 1: start at the last parent, index ${i} (value ${a0[i]}). Sift it down past any smaller child: ${arr(a0)} → ${arr(a1)}.`; }
      if (p.algo === 'extractmin') text = `Removal 1: take out ${a0[0]}. Move the last value (${a0[a0.length - 1]}) to the root and sift it down, always swapping with the smaller child: → ${arr(a1)}.`;
      const next = p.algo === 'extractmin' ? a1.slice(0, a1.length - 1).map(String) : a1.map(String);
      return { sheet: { kind: 'array', s: { rows: [a1.map(String), next] } }, text: `${text} Step 2 is ready for you.` };
    }
    case 'hash': {
      const k = p.hash!.keys[0], m = p.hash!.m, h = h1(k, m);
      return {
        sheet: { kind: 'hash', s: { slots: [String(h), ...Array(p.hash!.keys.length - 1).fill('')] } },
        text: `Key ${k}: ${k} mod ${m} = ${h}. The table is empty, so slot ${h} is free and ${k} goes there. Carry on with the next key.`,
      };
    }
  }
}

export { fmt };
