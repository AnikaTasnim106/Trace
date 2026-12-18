// Graph model, seeded RNG and readable random graph generation.

export type Edge = { u: string; v: string; w: number };
export type Pos = { x: number; y: number };

export type Graph = {
  id: string;
  nodes: string[];
  edges: Edge[];
  directed: boolean;
  source: string;
  sink?: string;
  pos: Record<string, Pos>;
  unweighted?: boolean;
};

export const INF = Number.POSITIVE_INFINITY;

export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)],
    shuffle: <T,>(arr: T[]) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    },
  };
}

/** Outgoing adjacency (both directions for undirected graphs). */
export function neighbors(g: Graph, u: string): { v: string; w: number }[] {
  const out: { v: string; w: number }[] = [];
  for (const e of g.edges) {
    if (e.u === u) out.push({ v: e.v, w: e.w });
    else if (!g.directed && e.v === u) out.push({ v: e.u, w: e.w });
  }
  return out;
}

/** Incoming-only neighbours of a directed graph (used by the "treats arrows as two-way" bug). */
export function reverseNeighbors(g: Graph, u: string): { v: string; w: number }[] {
  if (!g.directed) return [];
  return g.edges.filter((e) => e.v === u).map((e) => ({ v: e.u, w: e.w }));
}

export function weight(g: Graph, u: string, v: string): number | undefined {
  for (const e of g.edges) {
    if (e.u === u && e.v === v) return e.w;
    if (!g.directed && e.u === v && e.v === u) return e.w;
  }
  return undefined;
}

// ---------- layout helpers ----------

function segIntersect(a: Pos, b: Pos, c: Pos, d: Pos): boolean {
  const o = (p: Pos, q: Pos, r: Pos) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function crosses(pos: Record<string, Pos>, edges: Edge[], u: string, v: string): boolean {
  for (const e of edges) {
    if (e.u === u || e.u === v || e.v === u || e.v === v) continue;
    if (segIntersect(pos[u], pos[v], pos[e.u], pos[e.v])) return true;
  }
  return false;
}

/** Edge passes too close to a third node (would look like it touches it). */
function grazes(pos: Record<string, Pos>, nodes: string[], u: string, v: string): boolean {
  const a = pos[u], b = pos[v];
  for (const n of nodes) {
    if (n === u || n === v) continue;
    const p = pos[n];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    const qx = a.x + t * dx, qy = a.y + t * dy;
    if (Math.hypot(p.x - qx, p.y - qy) < 0.17) return true;
  }
  return false;
}

const SLOTS: Record<number, Pos[]> = {
  4: [{ x: 0, y: 0.5 }, { x: 0.45, y: 0 }, { x: 0.45, y: 1 }, { x: 1, y: 0.5 }],
  5: [{ x: 0, y: 0.5 }, { x: 0.4, y: 0 }, { x: 0.4, y: 1 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
  6: [{ x: 0, y: 0.5 }, { x: 0.33, y: 0 }, { x: 0.33, y: 1 }, { x: 0.67, y: 0 }, { x: 0.67, y: 1 }, { x: 1, y: 0.5 }],
  7: [{ x: 0, y: 0.5 }, { x: 0.3, y: 0 }, { x: 0.3, y: 1 }, { x: 0.55, y: 0.5 }, { x: 0.8, y: 0 }, { x: 0.8, y: 1 }, { x: 1.05, y: 0.5 }],
};

/** Random connected weighted graph for shortest paths. Labels A, B, C...; source A. */
export function genPathGraph(seed: number, n: number, directed: boolean, extra = 3, reach = 0.75): Graph {
  const r = rng(seed);
  const nodes = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
  const slots = SLOTS[n] ?? SLOTS[6];
  const pos: Record<string, Pos> = {};
  nodes.forEach((v, i) => {
    pos[v] = { x: slots[i].x + (r.next() - 0.5) * 0.08, y: slots[i].y + (r.next() - 0.5) * 0.12 };
  });
  const edges: Edge[] = [];
  const has = (u: string, v: string) => edges.some((e) => (e.u === u && e.v === v) || (e.u === v && e.v === u));
  const dist = (u: string, v: string) => Math.hypot(pos[u].x - pos[v].x, pos[u].y - pos[v].y);
  // spanning tree grown from A towards the nearest unconnected node
  const inTree = new Set([nodes[0]]);
  while (inTree.size < n) {
    let best: [string, string] | null = null;
    let bd = INF;
    for (const u of inTree)
      for (const v of nodes)
        if (!inTree.has(v)) {
          const d = dist(u, v) + r.next() * 0.25;
          if (d < bd && !crosses(pos, edges, u, v) && !grazes(pos, nodes, u, v)) { bd = d; best = [u, v]; }
        }
    if (!best) {
      // fall back: ignore crossing check
      for (const u of inTree) for (const v of nodes) if (!inTree.has(v) && (!best || dist(u, v) < dist(best[0], best[1]))) best = [u, v];
    }
    const [u, v] = best!;
    edges.push({ u, v, w: r.int(1, 9) });
    inTree.add(v);
  }
  // extra edges
  const cands: [string, string][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) cands.push([nodes[i], nodes[j]]);
  let added = 0;
  for (const [a, b] of r.shuffle(cands)) {
    if (added >= extra) break;
    if (has(a, b) || dist(a, b) > reach || crosses(pos, edges, a, b) || grazes(pos, nodes, a, b)) continue;
    edges.push({ u: a, v: b, w: r.int(1, 9) });
    added++;
  }
  if (directed) {
    // orient mostly left -> right so everything stays reachable from A, then flip a few
    for (const e of edges) {
      const forward = pos[e.u].x < pos[e.v].x - 0.02 || (Math.abs(pos[e.u].x - pos[e.v].x) <= 0.02 && e.u < e.v);
      if (!forward) [e.u, e.v] = [e.v, e.u];
    }
    for (const e of edges) {
      if (r.next() < 0.25) {
        const flipped = { ...e, u: e.v, v: e.u };
        const trial = edges.map((x) => (x === e ? flipped : x));
        if (reachableAll({ id: '', nodes, edges: trial, directed, source: nodes[0], pos })) { e.u = flipped.u; e.v = flipped.v; }
      }
    }
  }
  return { id: `p${seed}-${n}${directed ? 'd' : 'u'}`, nodes, edges, directed, source: nodes[0], pos };
}

export function reachableAll(g: Graph): boolean {
  const seen = new Set([g.source]);
  const st = [g.source];
  while (st.length) {
    const u = st.pop()!;
    for (const { v } of neighbors(g, u)) if (!seen.has(v)) { seen.add(v); st.push(v); }
  }
  return seen.size === g.nodes.length;
}

const FLOW_SLOTS: Record<number, Pos[]> = {
  4: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 1, y: 0.5 }],
  5: [{ x: 0, y: 0.5 }, { x: 0.38, y: 0 }, { x: 0.38, y: 1 }, { x: 0.72, y: 0.5 }, { x: 1.05, y: 0.5 }],
  6: [{ x: 0, y: 0.5 }, { x: 0.36, y: 0 }, { x: 0.36, y: 1 }, { x: 0.7, y: 0 }, { x: 0.7, y: 1 }, { x: 1.05, y: 0.5 }],
};

/**
 * "Back-edge trap": BFS (label order) first sends flow s→a→c→t along the diagonal,
 * using up c→t that b needs; the maximum is only reached by re-routing through the back edge c→a.
 */
export function genTrapFlowGraph(seed: number): Graph {
  const r = rng(seed);
  const nodes = ['s', 'a', 'b', 'c', 'd', 't'];
  const P: Record<string, Pos> = {
    s: { x: 0, y: 0.5 }, a: { x: 0.36, y: 0 }, b: { x: 0.36, y: 1 }, d: { x: 0.72, y: 0 }, c: { x: 0.72, y: 1 }, t: { x: 1.06, y: 0.5 },
  };
  const pos: Record<string, Pos> = {};
  for (const v of nodes) pos[v] = { x: P[v].x + (r.next() - 0.5) * 0.05, y: P[v].y + (r.next() - 0.5) * 0.06 };
  const E: [string, string][] = [['s', 'a'], ['s', 'b'], ['a', 'd'], ['a', 'c'], ['b', 'c'], ['c', 't'], ['d', 't']];
  if (r.next() < 0.4) E.push(['c', 'd']);
  const edges = E.map(([u, v]) => ({ u, v, w: r.int(2, 9) }));
  return { id: `ft${seed}`, nodes, edges, directed: true, source: 's', sink: 't', pos };
}

/** Random flow network s -> t with labels s, a, b, c, d, t. No antiparallel edges. */
export function genFlowGraph(seed: number, n: number): Graph {
  if (n === 6 && seed % 3 === 0) return genTrapFlowGraph(seed);
  const r = rng(seed);
  const mids = 'abcd'.slice(0, n - 2).split('');
  const nodes = ['s', ...mids, 't'];
  const slots = FLOW_SLOTS[n] ?? FLOW_SLOTS[6];
  const pos: Record<string, Pos> = {};
  nodes.forEach((v, i) => (pos[v] = { x: slots[i].x + (r.next() - 0.5) * 0.06, y: slots[i].y + (r.next() - 0.5) * 0.08 }));
  const edges: Edge[] = [];
  const has = (u: string, v: string) => edges.some((e) => (e.u === u && e.v === v) || (e.u === v && e.v === u));
  const add = (u: string, v: string) => {
    if (u === v || has(u, v) || crosses(pos, edges, u, v) || grazes(pos, nodes, u, v)) return false;
    edges.push({ u, v, w: r.int(1, 9) });
    return true;
  };
  // every middle node gets an in-edge from the left and an out-edge to the right
  const byX = nodes.slice().sort((a, b) => pos[a].x - pos[b].x);
  for (const m of mids) {
    const left = byX.filter((x) => pos[x].x < pos[m].x - 0.1);
    const right = byX.filter((x) => pos[x].x > pos[m].x + 0.1);
    const near = (arr: string[]) => arr.sort((a, b) => Math.hypot(pos[a].x - pos[m].x, pos[a].y - pos[m].y) - Math.hypot(pos[b].x - pos[m].x, pos[b].y - pos[m].y));
    for (const u of near(left)) if (add(u, m)) break;
    for (const v of near(right)) if (add(m, v)) break;
  }
  // cross / vertical edges between middle nodes make back-edges matter
  const pairs: [string, string][] = [];
  for (const a of mids) for (const b of mids) if (a < b) pairs.push(r.next() < 0.5 ? [a, b] : [b, a]);
  let k = 0;
  for (const [a, b] of r.shuffle(pairs)) {
    if (k >= 2) break;
    if (Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y) > 1.15) continue;
    if (add(a, b)) k++;
  }
  if (r.next() < 0.6) {
    for (const m of r.shuffle(mids)) if (add('s', m)) break;
  }
  return { id: `f${seed}-${n}`, nodes, edges, directed: true, source: 's', sink: 't', pos };
}

export function fmt(x: number | null | undefined): string {
  if (x === null || x === undefined) return '—';
  return x === INF ? '∞' : String(x);
}
