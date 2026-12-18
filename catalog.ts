// Human-readable catalog of every bug TRACE can recognise.
// explain() turns the numbers from a finding into a sentence about THIS student's row.

import { fmt } from './graph';
import type { Kind } from './types';

type D = Record<string, any>;
export type Entry = {
  algo: 'dijkstra' | 'flow' | 'prim' | 'bfs' | 'dfs' | 'kruskal' | 'insertion' | 'selection' | 'bubble' | 'buildheap' | 'extractmin' | 'hash';
  kind: Kind;
  title: string; // name of the mental model / slip
  belief?: string; // the wrong rule the student seems to be using, in their voice
  explain: (d: D) => string; // what happened in this row
  concept: string; // the correct idea
  probe?: boolean; // TRACE can build a discriminating check problem
};

const arrow = (k: string) => k.replace('>', '→');
const path = (p: string[]) => p.join('→');
const list = (xs: string[]) => xs.join(', ');
const arr = (a: number[]) => a.join(', ');
const algoName = (a: string) => ({ insertion: 'Insertion sort', selection: 'Selection sort', bubble: 'Bubble sort' })[a] ?? a;

export const CATALOG: Record<string, Entry> = {
  // ---------------- Dijkstra: selection ----------------
  D_SEL_NEAREST: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Walking to the nearest neighbour',
    belief: '“Next, I go to whichever vertex is closest to where I am now.”',
    explain: (d) => `You finalised ${d.pick} because it is the cheapest edge out of ${d.last}. But Dijkstra compares total distances from the source: ${list(d.valid)} had the smallest tentative distance (${fmt(d.best)}), while ${d.pick} had ${fmt(d.pickDist)}.`,
    concept: 'Dijkstra does not walk along a route. Each round it finalises the unvisited vertex with the smallest distance from the SOURCE, wherever it is in the graph.',
  },
  D_SEL_FIFO: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Using a queue instead of a priority queue',
    belief: '“Vertices are processed in the order I discovered them.”',
    explain: (d) => `You finalised ${d.pick}, the vertex discovered earliest. That is BFS order. The vertex with the smallest tentative distance was ${list(d.valid)} (${fmt(d.best)}), and ${d.pick} had ${fmt(d.pickDist)}.`,
    concept: 'With weighted edges, discovery order says nothing about distance. Dijkstra needs a min-priority queue keyed by tentative distance; a plain FIFO queue only works when every edge has the same weight.',
  },
  D_SEL_LABEL: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Going through vertices alphabetically',
    belief: '“I just take the next vertex in order.”',
    explain: (d) => `You finalised ${d.pick}, the next reachable vertex by label. The smallest tentative distance was at ${list(d.valid)} (${fmt(d.best)}), not ${d.pick} (${fmt(d.pickDist)}).`,
    concept: 'The order in which Dijkstra finalises vertices is decided by distance, never by name. That order is exactly what makes a finalised distance safe to trust.',
  },
  D_SEL_FINALIZED: {
    algo: 'dijkstra', kind: 'concept',
    title: 'Re-visiting a finalised vertex',
    belief: '“A vertex can be picked again if it still looks small.”',
    explain: (d) => `${d.pick} was already picked in an earlier row, so it cannot be picked again. The correct pick was ${list(d.valid)} (${fmt(d.best)}).`,
    concept: 'Once a vertex is extracted, its distance is final and it leaves the queue for good. Picking only unvisited vertices is what guarantees each vertex is processed once.',
  },
  D_SEL_UNREACHED: {
    algo: 'dijkstra', kind: 'concept',
    title: 'Picking a vertex that has not been reached',
    belief: '“Every vertex gets a turn, even if its distance is still ∞.”',
    explain: (d) => `${d.pick} still had distance ∞ — no path to it was known yet — but ${list(d.valid)} had a finite distance (${fmt(d.best)}).`,
    concept: '∞ means “no path found yet”. Dijkstra only finalises a vertex when its distance is the smallest known one, and ∞ is never smaller than a real number.',
  },
  D_SEL_NOT_MIN: {
    algo: 'dijkstra', kind: 'concept',
    title: 'Not picking the minimum',
    belief: '“Any unvisited vertex with a distance is fine to take next.”',
    explain: (d) => `You picked ${d.pick} with ${d.vname === 'key' ? 'key' : 'distance'} ${fmt(d.pickDist)}, but ${list(d.valid)} had a smaller one (${fmt(d.best)}).`,
    concept: 'The greedy choice is the whole proof: the smallest tentative distance cannot be improved later (weights are non-negative), so only that vertex is safe to finalise.',
  },
  // ---------------- Dijkstra: relaxation ----------------
  D_REL_EDGE_ONLY: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Mixing up Dijkstra and Prim',
    belief: '“The distance to a vertex is the weight of the edge that reaches it.”',
    explain: (d) => `You wrote dist[${d.v}] = ${fmt(d.got)}, which is the weight of edge ${d.u}–${d.v} alone. Dijkstra adds the distance already travelled: dist[${d.u}] + w = ${fmt(d.du)} + ${fmt(d.w)} = ${fmt(d.du + d.w)}${d.expected !== d.du + d.w ? `, and since the old value ${fmt(d.prev)} is smaller it stays ${fmt(d.expected)}` : ''}.`,
    concept: 'Prim’s key is “cheapest edge into the tree”; Dijkstra’s key is “total length of the path from the source”. The two tables look alike, which is why they get mixed up.',
  },
  D_REL_OVERWRITE: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Overwriting with a longer distance',
    belief: '“Whenever I reach a vertex, I write the new distance.”',
    explain: (d) => `Through ${d.u} you reach ${d.v} with ${fmt(d.du)} + ${fmt(d.w)} = ${fmt(d.got)}, but ${d.v} already had ${fmt(d.prev)}, which is shorter. Relaxation keeps the smaller value, so it stays ${fmt(d.expected)}.`,
    concept: 'Relaxation is a comparison: dist[v] = min(dist[v], dist[u] + w). A new path only replaces the old one if it is strictly shorter.',
  },
  D_REL_FIRST_ONLY: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Treating the first distance found as final',
    belief: '“Once a vertex has a number, it is done.”',
    explain: (d) => `${d.v} already had ${fmt(d.prev)}, so you left it. But the path through ${d.u} is shorter: ${fmt(d.du)} + ${fmt(d.w)} = ${fmt(d.expected)}.`,
    concept: 'A tentative distance is only an upper bound until the vertex is extracted. Later rounds may find shorter paths, and every relaxation must check for them.',
  },
  D_REL_IGNORES_DIRECTION: {
    algo: 'dijkstra', kind: 'concept', probe: true,
    title: 'Following arrows backwards',
    belief: '“An edge connects two vertices, so I can use it both ways.”',
    explain: (d) => `You updated ${d.v} from ${d.u}, but the edge goes ${d.v}→${d.u}, not ${d.u}→${d.v}. In a directed graph ${d.v} cannot be reached that way, so it stays ${fmt(d.expected)}.`,
    concept: 'In a directed graph you may only relax outgoing edges u→v. An arrow is a one-way street.',
  },
  // ---------------- Dijkstra: slips ----------------
  D_SLIP_ARITH: {
    algo: 'dijkstra', kind: 'slip', title: 'Arithmetic slip',
    explain: (d) => `${d.vname ?? 'dist'}[${d.v}] should be ${fmt(d.expected)}${d.calc ? ` (from ${d.calc})` : ''}, you wrote ${fmt(d.got)}. Your other cells follow the right rule, so this looks like a slip, not a misconception.`,
    concept: 'Work out the candidate value again, then compare it with the old one.',
  },
  D_SLIP_MISSED: {
    algo: 'dijkstra', kind: 'slip', title: 'Missed an edge',
    explain: (d) => `You did not update ${d.v} from ${d.u}: it should change from ${fmt(d.prev)} to ${fmt(d.expected)}${d.calc ? ` (${d.calc})` : ''}.`,
    concept: 'When you pick a vertex, go through every one of its edges, one by one.',
  },
  D_SLIP_NOT_ADJACENT: {
    algo: 'dijkstra', kind: 'slip', title: 'Changed a vertex that is not a neighbour',
    explain: (d) => `${d.v} is not connected to ${d.u}, so its value should not change this round (it stays ${fmt(d.expected)}); you wrote ${fmt(d.got)}.`,
    concept: 'Only the neighbours of the picked vertex can change in a round. Everything else is copied down.',
  },
  D_SLIP_FINALIZED_CHANGED: {
    algo: 'dijkstra', kind: 'slip', title: 'Changed a finalised distance',
    explain: (d) => `${d.v} was already picked, so its value (${fmt(d.expected)}) must not change; you wrote ${fmt(d.got)}.`,
    concept: 'Once a vertex is picked, its value is final.',
  },
  D_EXTRA_ROW: {
    algo: 'dijkstra', kind: 'slip', title: 'Extra row',
    explain: () => 'Every reachable vertex had already been picked, so the algorithm had stopped before this row.',
    concept: 'Stop when no unpicked vertex has a finite value.',
  },
  D_STOPPED_EARLY: {
    algo: 'dijkstra', kind: 'slip', title: 'Stopped too early',
    explain: (d) => `${list(d.remaining)} still had a finite value and had not been picked.`,
    concept: 'Keep going until every reachable vertex has been picked.',
  },

  // ---------------- Prim ----------------
  P_REL_SUM: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Mixing up Prim and Dijkstra',
    belief: '“A vertex’s key is the total distance from the start.”',
    explain: (d) => `You wrote key[${d.v}] = ${fmt(d.got)}, which is key[${d.u}] + w = ${fmt(d.du)} + ${fmt(d.w)}. Prim only needs the edge that would join ${d.v} to the tree: w(${d.u},${d.v}) = ${fmt(d.w)}${d.expected !== d.w ? `, and the old key ${fmt(d.prev)} is smaller, so it stays ${fmt(d.expected)}` : ''}.`,
    concept: 'Prim grows a tree, not paths. A key is “the cheapest single edge connecting this vertex to the tree”, never a sum along a path. That is Dijkstra’s rule.',
  },
  P_REL_OVERWRITE: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Replacing a key with a larger edge',
    belief: '“The newest edge I see becomes the key.”',
    explain: (d) => `The edge ${d.u}–${d.v} costs ${fmt(d.got)}, but ${d.v} could already join the tree for ${fmt(d.prev)}. A key only changes when the new edge is cheaper, so it stays ${fmt(d.expected)}.`,
    concept: 'Each update is key[v] = min(key[v], w(u, v)). Keep the cheapest connection seen so far.',
  },
  P_REL_FIRST_ONLY: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Never lowering a key',
    belief: '“Once a vertex has a key, it’s settled.”',
    explain: (d) => `${d.v} had key ${fmt(d.prev)}, so you left it. The new tree vertex ${d.u} offers a cheaper edge: ${fmt(d.w)}.`,
    concept: 'A key is the cheapest connection found so far. Every new tree vertex can offer a cheaper one.',
  },
  P_REL_IN_TREE: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Updating vertices already in the tree',
    belief: '“Every neighbour gets updated.”',
    explain: (d) => `${d.v} is already in the tree, so its key is final; you changed it to ${fmt(d.got)}.`,
    concept: 'Only vertices outside the tree have keys that can change. Once a vertex joins, the edge that brought it in is part of the answer.',
  },
  P_SEL_NEAREST: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Growing from the last vertex only',
    belief: '“I extend the tree from the vertex I just added.”',
    explain: (d) => `You added ${d.pick}, the cheapest edge out of ${d.last}. But Prim looks at edges out of the WHOLE tree: ${list(d.valid)} had the smallest key (${fmt(d.best)}).`,
    concept: 'Prim’s tree can grow from any vertex already in it. Each round, add the vertex whose cheapest connection to the whole tree is smallest.',
  },
  P_SEL_LABEL: {
    algo: 'prim', kind: 'concept', probe: true,
    title: 'Adding vertices alphabetically',
    belief: '“I just take the next vertex in order.”',
    explain: (d) => `You added ${d.pick}, the next reachable vertex by label. The smallest key was at ${list(d.valid)} (${fmt(d.best)}).`,
    concept: 'The order is decided by key, the cheapest edge to the tree, never by name.',
  },
  // ---------------- BFS ----------------
  B_SEL_LIFO: {
    algo: 'bfs', kind: 'concept', probe: true,
    title: 'Using a stack instead of a queue',
    belief: '“I explore from the vertex I found most recently.”',
    explain: (d) => `You dequeued ${d.pick}, the vertex discovered most recently. A queue is first-in, first-out: the front was ${list(d.valid)} (queue: ${list(d.queue)}).`,
    concept: 'BFS finishes a whole level before going deeper, and a FIFO queue is what makes that happen. Taking the newest vertex turns it into depth-first search.',
  },
  B_SEL_LABEL: {
    algo: 'bfs', kind: 'concept', probe: true,
    title: 'Dequeuing in alphabetical order',
    belief: '“I take discovered vertices in label order.”',
    explain: (d) => `You took ${d.pick}, the first by label. The queue order was ${list(d.queue)}, so ${list(d.valid)} comes out first.`,
    concept: 'The queue’s order is the order of discovery. Alphabetical order only decides the order in which one vertex’s neighbours join the queue.',
  },
  B_SEL_NOT_FRONT: {
    algo: 'bfs', kind: 'concept',
    title: 'Not taking the front of the queue',
    explain: (d) => `You took ${d.pick}, but the front of the queue was ${list(d.valid)} (queue: ${list(d.queue)}).`,
    concept: 'BFS always dequeues the vertex that has waited longest.',
  },
  B_REL_OVERWRITE: {
    algo: 'bfs', kind: 'concept', probe: true,
    title: 'Re-discovering visited vertices',
    belief: '“Every neighbour gets the next level.”',
    explain: (d) => `${d.v} was already discovered at level ${fmt(d.prev)}; you changed it to ${fmt(d.got)}. In BFS the first time a vertex is reached is already the shortest.`,
    concept: 'Mark a vertex when it is first discovered and never update it again. Because BFS goes level by level, the first discovery is the closest.',
  },
  // ---------------- DFS ----------------
  DFS_WIDE: {
    algo: 'dfs', kind: 'concept', probe: true,
    title: 'Going wide instead of deep',
    belief: '“I visit all of a vertex’s neighbours first.”',
    explain: (d) => `You went to ${d.x}, a neighbour of ${d.anc}, but ${d.top} still had an unvisited neighbour: ${d.correct}. DFS keeps going deeper from the newest vertex before coming back.`,
    concept: 'DFS follows one path as far as it can, and only backtracks when the current vertex has no unvisited neighbours. Visiting all neighbours first is breadth-first search.',
  },
  DFS_JUMP: {
    algo: 'dfs', kind: 'concept', probe: true,
    title: 'Jumping instead of backtracking',
    belief: '“At a dead end I start again from the next letter.”',
    explain: (d) => `${d.stuck} had no unvisited neighbours, so DFS backtracks along the path to the latest vertex that still has one, and visits ${d.correct}. You jumped to ${d.x} instead.`,
    concept: 'A dead end means “go back one step”, not “start somewhere new”. The recursion (or stack) remembers the way back.',
  },
  DFS_REVISIT: {
    algo: 'dfs', kind: 'concept',
    title: 'Visiting a vertex twice',
    explain: (d) => `${d.x} was already visited. The next new vertex was ${d.correct}.`,
    concept: 'DFS marks vertices as visited so that each is entered once.',
  },
  DFS_ORDER: {
    algo: 'dfs', kind: 'slip', title: 'Neighbour order',
    explain: (d) => `From ${d.top}, the unvisited neighbours are taken in alphabetical order, so ${d.correct} comes before ${d.x}.`,
    concept: 'When several neighbours are possible, use the order the question gives (here, alphabetical).',
  },
  DFS_EXTRA: { algo: 'dfs', kind: 'slip', title: 'Extra vertex', explain: () => 'Every reachable vertex was already visited.', concept: 'Stop when the stack is empty.' },
  DFS_STOPPED: { algo: 'dfs', kind: 'slip', title: 'Stopped too early', explain: (d) => `${d.left} is still reachable and unvisited.`, concept: 'Backtrack all the way to the start before stopping.' },
  // ---------------- Kruskal ----------------
  K_ADDS_CYCLE: {
    algo: 'kruskal', kind: 'concept', probe: true,
    title: 'Adding an edge that closes a cycle',
    belief: '“Cheap edges always go in.”',
    explain: (d) => `${d.u} and ${d.v} were already connected by edges you had added, so ${d.edge} would close a cycle and must be skipped.`,
    concept: 'Kruskal takes the cheapest edge only if it joins two different components. A cycle adds weight without connecting anything new.',
  },
  K_SKIPS_TOUCHED: {
    algo: 'kruskal', kind: 'concept', probe: true,
    title: 'Skipping because both ends are “already in”',
    belief: '“If both vertices are already in the tree, the edge makes a cycle.”',
    explain: (d) => `You skipped ${d.edge} because ${d.u} and ${d.v} already had edges. But they were in different components, so this edge joins two pieces and must be added.`,
    concept: 'Kruskal’s forest can have several separate pieces. The test is “same component?”, not “already touched?”. Union-find answers exactly that.',
  },
  K_GROWS_ONE_TREE: {
    algo: 'kruskal', kind: 'concept', probe: true,
    title: 'Growing one tree like Prim',
    belief: '“The next edge must touch what I already have.”',
    explain: (d) => `You took ${d.edge} (weight ${d.w}), the cheapest edge leaving your current tree. Kruskal takes the cheapest edge anywhere in the graph: ${list(d.mins as string[])} (weight ${d.minW}).`,
    concept: 'Kruskal sorts ALL edges and may build several pieces that merge later. Growing a single tree from one side is Prim’s algorithm. Both give a minimum spanning tree, but by different steps.',
  },
  K_NOT_SORTED: {
    algo: 'kruskal', kind: 'concept',
    title: 'Not taking edges in increasing weight',
    explain: (d) => `${d.edge} has weight ${d.w}, but ${list(d.mins as string[])} (weight ${d.minW}) had not been considered yet.`,
    concept: 'Kruskal considers edges strictly from lightest to heaviest. That order is what makes each choice safe.',
  },
  K_SLIP_SKIP: { algo: 'kruskal', kind: 'slip', title: 'Skipped a useful edge', explain: (d) => `${d.u} and ${d.v} were in different components, so ${d.edge} should be added.`, concept: 'Check the components again before skipping.' },
  K_REPEAT: { algo: 'kruskal', kind: 'slip', title: 'Edge listed twice', explain: (d) => `${d.edge} was already considered.`, concept: 'Each edge is considered once.' },
  K_EXTRA: { algo: 'kruskal', kind: 'slip', title: 'Kept going after the tree was complete', explain: () => 'You already had V − 1 edges, so the tree was complete.', concept: 'A spanning tree on V vertices has exactly V − 1 edges.' },
  K_STOPPED_EARLY: { algo: 'kruskal', kind: 'slip', title: 'Stopped too early', explain: (d) => `You added ${d.added} edges, but a spanning tree needs ${d.need}.`, concept: 'Keep going until the tree has V − 1 edges.' },

  // ---------------- Sorting ----------------
  SORT_AS_INSERTION: {
    algo: 'selection', kind: 'concept', probe: true,
    title: 'Doing an insertion-sort pass',
    belief: '“Each pass, I slide the next element into place.”',
    explain: (d) => `Pass ${d.k + 1} turned [${arr(d.prev)}] into [${arr(d.got)}]. That is exactly an insertion-sort pass. ${algoName(d.algo)} gives [${arr(d.expected)}].`,
    concept: 'The three simple sorts look alike on paper but have different invariants. Insertion sort keeps the first part sorted among itself. Selection sort fills position k with the smallest remaining element. Bubble sort carries the largest remaining element to the end.',
  },
  SORT_AS_SELECTION: {
    algo: 'insertion', kind: 'concept', probe: true,
    title: 'Doing a selection-sort pass',
    belief: '“Each pass, I find the smallest and put it in front.”',
    explain: (d) => `Pass ${d.k + 1} turned [${arr(d.prev)}] into [${arr(d.got)}]. That is a selection-sort pass. ${algoName(d.algo)} gives [${arr(d.expected)}].`,
    concept: 'The three simple sorts look alike on paper but have different invariants. Insertion sort keeps the first part sorted among itself. Selection sort fills position k with the smallest remaining element. Bubble sort carries the largest remaining element to the end.',
  },
  SORT_AS_BUBBLE: {
    algo: 'insertion', kind: 'concept', probe: true,
    title: 'Doing a bubble-sort pass',
    belief: '“Each pass, I swap neighbours that are out of order.”',
    explain: (d) => `Pass ${d.k + 1} turned [${arr(d.prev)}] into [${arr(d.got)}]. That is a bubble-sort pass. ${algoName(d.algo)} gives [${arr(d.expected)}].`,
    concept: 'The three simple sorts look alike on paper but have different invariants. Insertion sort keeps the first part sorted among itself. Selection sort fills position k with the smallest remaining element. Bubble sort carries the largest remaining element to the end.',
  },
  IS_ONE_STEP: {
    algo: 'insertion', kind: 'concept', probe: true,
    title: 'Moving the new element only one place',
    belief: '“Each pass, the new element swaps with its left neighbour.”',
    explain: (d) => `In pass ${d.k + 1} the new element ${d.prev[d.k + 1]} moved one place left. It has to keep moving until the element on its left is smaller: [${arr(d.expected)}].`,
    concept: 'Insertion sort inserts the new element into its correct place in the sorted part, which can be several positions to the left.',
  },
  IS_SWAP_NOT_SHIFT: {
    algo: 'insertion', kind: 'concept', probe: true,
    title: 'Swapping instead of shifting',
    belief: '“I swap the new element with the one that’s in its spot.”',
    explain: (d) => `You swapped ${d.prev[d.k + 1]} with a larger element, which threw that element to the back. Insertion sort shifts the larger elements one place right and drops ${d.prev[d.k + 1]} into the gap: [${arr(d.expected)}].`,
    concept: 'Shifting keeps the sorted part in order. A long-distance swap breaks it.',
  },
  SS_SWAP_EVERY: {
    algo: 'selection', kind: 'concept', probe: true,
    title: 'Swapping during the scan',
    belief: '“Whenever I see something smaller, I swap it to the front.”',
    explain: (d) => `You swapped each time a smaller element appeared. Selection sort first finds the minimum of the rest, then makes ONE swap: [${arr(d.expected)}].`,
    concept: 'Selection sort makes at most one swap per pass. That is its main advantage when writes are expensive.',
  },
  SS_SHIFT: {
    algo: 'selection', kind: 'concept', probe: true,
    title: 'Shifting instead of swapping',
    belief: '“The minimum is inserted at the front and the rest move over.”',
    explain: (d) => `You moved the minimum to position ${d.k} and shifted the others right. Standard selection sort swaps the minimum with the element at position ${d.k}: [${arr(d.expected)}].`,
    concept: 'Selection sort swaps, which is why it is not stable. Shifting is how insertion sort moves elements.',
  },
  BS_ONE_SWAP: {
    algo: 'bubble', kind: 'concept', probe: true,
    title: 'Ending the pass after one swap',
    belief: '“A pass is one swap.”',
    explain: (d) => `Your pass stopped after the first swap. A bubble pass compares every neighbouring pair up to the unsorted end: [${arr(d.expected)}].`,
    concept: 'One full pass carries the largest unsorted element all the way to the end. That is the invariant that shrinks the problem by one each pass.',
  },
  BS_SKIP_AFTER_SWAP: {
    algo: 'bubble', kind: 'concept', probe: true,
    title: 'Skipping a comparison after a swap',
    belief: '“After a swap, I move on to the next pair.”',
    explain: () => 'After a swap at positions j and j+1, you jumped to j+2. The element you just moved right must be compared with its next neighbour too.',
    concept: 'In each pass the comparison window moves one step at a time, so the largest element keeps travelling right.',
  },
  S_COPY: { algo: 'insertion', kind: 'slip', title: 'Copying slip', explain: (d) => `Row [${arr(d.got)}] doesn't contain the same numbers as the row before it.`, concept: 'A sorting pass only rearranges the numbers.' },
  S_SLIP: { algo: 'insertion', kind: 'slip', title: 'Pass slip', explain: (d) => `Pass ${d.k + 1} should give [${arr(d.expected)}]; you wrote [${arr(d.got)}]. It doesn't match any wrong rule, so it looks like a slip.`, concept: 'Redo the pass one comparison at a time.' },
  S_STOPPED_EARLY: { algo: 'insertion', kind: 'slip', title: 'Stopped before sorted', explain: (d) => `${d.left} pass(es) are missing and the array is not sorted yet.`, concept: 'An array of n elements needs n − 1 passes.' },
  // ---------------- Heaps ----------------
  BH_FORWARD: {
    algo: 'buildheap', kind: 'concept', probe: true,
    title: 'Building from the root downwards',
    belief: '“I fix the heap from the top, index 0 first.”',
    explain: (d) => `In step ${d.k + 1} you sifted down index ${d.k}. Build-heap starts at the last internal node and works back to the root, so this step is index ${d.i}.`,
    concept: 'Sift-down only works if both subtrees are already heaps. Going from the last internal node back to the root guarantees that, and it is also what makes build-heap O(n).',
  },
  BH_ONE_LEVEL: {
    algo: 'buildheap', kind: 'concept', probe: true,
    title: 'Sifting down only one level',
    belief: '“One swap with the child fixes the node.”',
    explain: (d) => `After the first swap at index ${d.i}, the value can still be larger than its new children. Keep sifting down: [${arr(d.expected)}].`,
    concept: 'Sift-down repeats until the value is smaller than both children or reaches a leaf.',
  },
  BH_FIRST_CHILD: {
    algo: 'buildheap', kind: 'concept', probe: true,
    title: 'Swapping with the wrong child',
    belief: '“I swap with the first child that is smaller.”',
    explain: (d) => `You swapped with the left child because it was smaller than the parent, but the right child was smaller still. Swap with the SMALLER child: [${arr(d.expected)}].`,
    concept: 'Swapping with the smaller child keeps the heap property for the other child too. Swapping with the larger one leaves a parent bigger than its child.',
  },
  BH_MAX: {
    algo: 'buildheap', kind: 'concept', probe: true,
    title: 'Building a max-heap',
    belief: '“Bigger values go up.”',
    explain: (d) => `You moved larger values up. This is a min-heap, so the smallest value goes on top: [${arr(d.expected)}].`,
    concept: 'In a min-heap every parent is ≤ its children; in a max-heap every parent is ≥. Read which one the question asks for.',
  },
  EM_SHIFT: {
    algo: 'extractmin', kind: 'concept', probe: true,
    title: 'Shifting the array left',
    belief: '“Removing the root moves everything up one place.”',
    explain: (d) => `You removed ${d.min} and shifted the array left. That breaks the parent–child positions. Move the last element (${d.last}) to the root and sift it down: [${arr(d.expected)}].`,
    concept: 'Positions encode the tree: the children of i are 2i+1 and 2i+2. Shifting changes every relationship at once; moving the last leaf to the root changes only one path.',
  },
  EM_NO_SIFT: {
    algo: 'extractmin', kind: 'concept', probe: true,
    title: 'Forgetting to sift down',
    belief: '“Putting the last element on top is enough.”',
    explain: (d) => `You moved ${d.last} to the root but left it there. It is larger than its children, so sift it down: [${arr(d.expected)}].`,
    concept: 'After the last element replaces the root, the heap property only holds again once that element has sifted down to its place.',
  },
  EM_ONE_LEVEL: {
    algo: 'extractmin', kind: 'concept', probe: true,
    title: 'Sifting down only one level',
    belief: '“One swap with the child fixes the root.”',
    explain: (d) => `After one swap, the value can still be larger than its new children. Keep going: [${arr(d.expected)}].`,
    concept: 'Sift-down repeats until the value is smaller than both children or reaches a leaf.',
  },
  EM_FIRST_CHILD: {
    algo: 'extractmin', kind: 'concept', probe: true,
    title: 'Swapping with the wrong child',
    belief: '“I swap with the first child that is smaller.”',
    explain: (d) => `You swapped with the left child, but the right child was smaller. Swap with the SMALLER child: [${arr(d.expected)}].`,
    concept: 'Swapping with the smaller child keeps the heap property for the other child too.',
  },
  H_COPY: { algo: 'buildheap', kind: 'slip', title: 'Copying slip', explain: (d) => `Row [${arr(d.got)}] doesn't contain the same numbers as the row before it.`, concept: 'Sift-down only swaps values.' },
  H_COPY_EXTRACT: { algo: 'extractmin', kind: 'slip', title: 'Copying slip', explain: (d) => `After removing ${d.min}, the heap should contain exactly the other values.`, concept: 'Extract-min removes one value: the minimum.' },
  H_SLIP: { algo: 'buildheap', kind: 'slip', title: 'Heap slip', explain: (d) => `This step should give [${arr(d.expected)}]; you wrote [${arr(d.got)}]. It doesn't match any wrong rule, so it looks like a slip.`, concept: 'Redo the sift-down one level at a time.' },
  H_STOPPED_EARLY: { algo: 'buildheap', kind: 'slip', title: 'Stopped early', explain: (d) => `${d.left} step(s) are missing.`, concept: 'Finish every step the question asks for.' },
  // ---------------- Hashing ----------------
  H_OVERWRITE: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Writing over an occupied slot',
    belief: '“A key always goes in its home slot.”',
    explain: (d) => `Slot ${d.home} (= ${d.k} mod ${d.m}) was already taken, so ${d.k} has to probe further. It lands in slot ${d.expected}.`,
    concept: 'Open addressing never stores two keys in one slot. A collision starts the probe sequence.',
  },
  H_SKIP_HOME: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Probing even when the home slot is free',
    belief: '“The first probe is home + 1.”',
    explain: (d) => `${d.k} mod ${d.m} = ${d.home}, and slot ${d.home} was free, so ${d.k} goes there. Probing only starts after a collision.`,
    concept: 'The probe sequence starts at i = 0, which is the home slot itself.',
  },
  H_LINEAR_INSTEAD: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Probing linearly',
    belief: '“After a collision I try the next slot.”',
    explain: (d) => `You placed ${d.k} by trying ${d.home}, ${d.home}+1, … That is linear probing. With ${d.method} probing the sequence is ${d.seq.join(', ')}…, so it lands in slot ${d.expected}.`,
    concept: 'Linear probing builds long clusters. Quadratic and double hashing jump further to break them up, which is why the step size matters.',
  },
  H_QUAD_CUMULATIVE: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Adding i² to the previous probe',
    belief: '“Each jump is i² from where I just was.”',
    explain: (d) => `Quadratic probing measures every probe from the HOME slot: (${d.home} + i²) mod ${d.m} gives ${d.seq.join(', ')}…. You added i² to the previous probe instead, so you landed in ${d.got}, not ${d.expected}.`,
    concept: 'The probes are h, h+1, h+4, h+9, …, all offsets from h. They are not h, h+1, h+1+4, ….',
  },
  H_DOUBLE_SWAPPED: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Swapping the two hash functions',
    belief: '“h2 tells me where to start.”',
    explain: (d) => `Double hashing starts at h1(${d.k}) = ${d.home} and steps by h2(${d.k}) = ${d.h2}: ${d.seq.join(', ')}…. You started at h2 and stepped by h1.`,
    concept: 'h1 picks the start, h2 picks the step. Keys that share a start get different steps, which is the point of double hashing.',
  },
  H_DOUBLE_NO_PLUS1: {
    algo: 'hash', kind: 'concept', probe: true,
    title: 'Forgetting the + 1 in h2',
    belief: '“h2(k) = k mod (m − 1).”',
    explain: (d) => `Here h2(k) = 1 + (k mod ${d.m - 1}) = ${d.h2}. Without the + 1 the step can be 0, which would probe the same slot forever.`,
    concept: 'The step must never be 0 and should be coprime with m. That is why the formula adds 1.',
  },
  H_SLIP_TAKEN: { algo: 'hash', kind: 'slip', title: 'Slot already taken', explain: (d) => `Slot ${d.got} was already occupied. ${d.k} belongs in slot ${d.expected}.`, concept: 'Check the table before placing a key.' },
  H_SLIP_PROBE: { algo: 'hash', kind: 'slip', title: 'Probe arithmetic slip', explain: (d) => `${d.k} mod ${d.m} = ${d.home}; the probe sequence is ${d.seq.join(', ')}…, so ${d.k} lands in slot ${d.expected}, not ${d.got}.`, concept: 'Recompute the home slot and each probe mod m.' },

  // ---------------- Flow: path ----------------
  F_PATH_SATURATED: {
    algo: 'flow', kind: 'concept',
    title: 'Pushing through a full edge',
    belief: '“The path exists in the original graph, so I can use it.”',
    explain: (d) => `Your path ${path(d.path)} uses ${arrow(d.k)}, but its residual capacity is 0 — it is already full. Augmenting paths must use edges with residual capacity > 0.`,
    concept: 'Augmenting paths live in the residual graph, not the original one. A saturated edge has disappeared from the residual graph in that direction.',
  },
  F_PATH_EMPTY_BACK: {
    algo: 'flow', kind: 'concept',
    title: 'Using a back edge with nothing to cancel',
    belief: '“Back edges are always available.”',
    explain: (d) => `Your path uses the back edge ${arrow(d.k)}, but no flow has gone the other way yet, so its residual capacity is 0.`,
    concept: 'A back edge v→u has capacity equal to the flow currently on u→v. It lets you cancel flow, so it only exists once flow has been sent.',
  },
  F_PATH_NO_EDGE: {
    algo: 'flow', kind: 'concept',
    title: 'Using an edge that does not exist',
    explain: (d) => `${arrow(d.k)} is not an edge of the graph (or its residual graph).`,
    concept: 'The residual graph only contains original edges and their reverse (back) edges.',
  },
  F_PATH_NOT_SHORTEST: {
    algo: 'flow', kind: 'variant',
    title: 'Not the shortest augmenting path',
    explain: (d) => `${path(d.path)} is a valid augmenting path, but Edmonds-Karp takes a shortest one (fewest edges), found by BFS — here ${path(d.shortest)}. Your trace is still correct Ford-Fulkerson.`,
    concept: 'Choosing shortest paths (BFS) is exactly what turns Ford-Fulkerson into Edmonds-Karp and bounds it at O(V·E²) no matter the capacities. Any path gives the right max flow, but can need far more rounds.',
  },
  F_PATH_ENDS: {
    algo: 'flow', kind: 'slip', title: 'Path does not go from s to t',
    explain: (d) => `${path(d.path)} must start at s and end at t.`, concept: 'An augmenting path runs from the source to the sink.',
  },
  F_PATH_REPEATS: {
    algo: 'flow', kind: 'slip', title: 'Path visits a vertex twice',
    explain: (d) => `${path(d.path)} repeats a vertex. An augmenting path is a simple path.`, concept: 'Drop the loop: it adds nothing.',
  },
  // ---------------- Flow: bottleneck ----------------
  F_BN_ORIGINAL: {
    algo: 'flow', kind: 'concept', probe: true,
    title: 'Bottleneck from the original capacities',
    belief: '“An edge can always carry its capacity.”',
    explain: (d) => `You sent ${d.got}, the smallest ORIGINAL capacity on ${path(d.path)}. But some of those edges already carry flow; the smallest residual capacity is ${d.expected} (on ${arrow(d.minKey)}).`,
    concept: 'What an edge can still carry is capacity − current flow. The bottleneck is the minimum residual capacity on the path.',
  },
  F_BN_MAX: {
    algo: 'flow', kind: 'concept', probe: true,
    title: 'Bottleneck = largest edge',
    belief: '“I can push as much as the biggest pipe allows.”',
    explain: (d) => `You sent ${d.got}, the largest residual capacity on the path. A path can only carry as much as its weakest edge: ${d.expected} (on ${arrow(d.minKey)}).`,
    concept: 'Flow through a chain of pipes is limited by the narrowest one — the minimum, not the maximum.',
  },
  F_BN_FIRST: {
    algo: 'flow', kind: 'concept', probe: true,
    title: 'Bottleneck = first edge',
    belief: '“What leaves the source is what arrives.”',
    explain: (d) => `You sent ${d.got}, the residual capacity of the first edge only. The minimum along the whole path is ${d.expected} (on ${arrow(d.minKey)}).`,
    concept: 'Check every edge on the path; any of them can be the bottleneck.',
  },
  F_SLIP_BOTTLENECK: {
    algo: 'flow', kind: 'slip', title: 'Bottleneck slip',
    explain: (d) => `The minimum residual capacity on ${path(d.path)} is ${d.expected}, you wrote ${d.got}.`, concept: 'Read the current residual values along the path and take the smallest.',
  },
  // ---------------- Flow: residual update ----------------
  F_RES_NO_BACK: {
    algo: 'flow', kind: 'concept', probe: true,
    title: 'No back edges',
    belief: '“Sending flow only uses up capacity.”',
    explain: (d) => `You reduced the path edges by ${d.b} but did not add ${d.b} to the back edges (e.g. ${arrow(d.k)} should be ${d.expected}, you wrote ${d.got}).`,
    concept: 'Every unit pushed on u→v creates one unit of capacity on v→u. Back edges let a later path undo an earlier bad choice; without them the greedy method can get stuck below the maximum flow.',
  },
  F_RES_SWAPPED: {
    algo: 'flow', kind: 'concept',
    title: 'Updated in the wrong direction',
    belief: '“Sending flow adds to the edge.”',
    explain: (d) => `${arrow(d.k)} should go from ${d.prev} to ${d.expected}; you wrote ${d.got}. Forward residual goes DOWN by the bottleneck, the back edge goes UP.`,
    concept: 'Residual capacity is what is left. Sending b units leaves b less forward and gives b more backward.',
  },
  F_RES_WRITES_FLOW: {
    algo: 'flow', kind: 'concept',
    title: 'Writing flow instead of residual capacity',
    belief: '“The residual graph shows how much flow is on each edge.”',
    explain: (d) => `On ${arrow(d.k)} you wrote ${d.got}, which is the flow now on that edge. The residual graph records what is still free: ${d.expected}.`,
    concept: 'Flow and residual capacity are different tables: residual(u→v) = capacity − flow, and residual(v→u) = flow.',
  },
  F_RES_ONLY_BOTTLENECK: {
    algo: 'flow', kind: 'concept',
    title: 'Only updating the bottleneck edge',
    belief: '“Only the edge that limited the flow changes.”',
    explain: (d) => `The flow of ${d.b} goes through every edge of ${path(d.path)}, so all of them change. ${arrow(d.k)} should be ${d.expected}; you left ${d.got}.`,
    concept: 'Every edge on the augmenting path carries the same extra flow, so every one of them (and its back edge) is updated.',
  },
  F_SLIP_RESIDUAL: {
    algo: 'flow', kind: 'slip', title: 'Residual arithmetic slip',
    explain: (d) => `${arrow(d.k)}: ${d.prev} ${d.expected > d.prev ? '+' : '−'} ${d.b} = ${d.expected}, you wrote ${d.got}.`, concept: 'Forward: old − b. Back: old + b.',
  },
  F_SLIP_NOT_UPDATED: {
    algo: 'flow', kind: 'slip', title: 'Forgot one edge on the path',
    explain: (d) => `${arrow(d.k)} is on the path (or its back edge) and should change from ${d.prev} to ${d.expected}.`, concept: 'Go along the path edge by edge so none is skipped.',
  },
  F_SLIP_OFF_PATH: {
    algo: 'flow', kind: 'slip', title: 'Changed an edge off the path',
    explain: (d) => `${arrow(d.k)} is not on the path, so it should stay ${d.expected}; you wrote ${d.got}.`, concept: 'Only path edges and their back edges change.',
  },
  // ---------------- Flow: stopping ----------------
  F_STOP_IGNORES_BACK: {
    algo: 'flow', kind: 'concept', probe: true,
    title: 'Stopping when no forward path is left',
    belief: '“If I can’t follow the arrows from s to t, the flow is maximum.”',
    explain: (d) => `You stopped, but ${path(d.path)} is still an augmenting path — it uses the back edge${d.backs.length > 1 ? 's' : ''} ${d.backs.map(arrow).join(', ')}. Pushing flow along it re-routes earlier flow and increases the total.`,
    concept: 'The flow is maximum only when the RESIDUAL graph (back edges included) has no s→t path. That is the max-flow min-cut theorem in action.',
  },
  F_STOP_EARLY: {
    algo: 'flow', kind: 'slip', title: 'Stopped with a path left',
    explain: (d) => `${path(d.path)} still has residual capacity on every edge.`, concept: 'Search the residual graph once more before stopping.',
  },
  F_SLIP_SUM: {
    algo: 'flow', kind: 'slip', title: 'Max-flow total slip',
    explain: (d) => `Your bottlenecks add up to ${d.expected}, but you wrote ${d.got} as the max flow.`, concept: 'Max flow = sum of the bottlenecks you pushed.',
  },
};

export function entry(code: string): Entry {
  return CATALOG[code] ?? { algo: 'dijkstra', kind: 'unknown', title: code, explain: () => '', concept: '' };
}

const ALGO_LABEL: Record<string, string> = {
  dijkstra: 'Dijkstra', prim: 'Prim', bfs: 'BFS', dfs: 'DFS', kruskal: 'Kruskal', flow: 'Max flow', insertion: 'Insertion sort',
  selection: 'Selection sort', bubble: 'Bubble sort', buildheap: 'Build-heap', extractmin: 'Extract-min', hash: 'Hashing',
};
/** Short algorithm label for a rule (the shared sorting-confusion rules are labelled "Sorting"). */
export function ruleAlgo(code: string): string {
  if (code.startsWith('SORT_AS_')) return 'Sorting';
  return ALGO_LABEL[entry(code).algo] ?? entry(code).algo;
}
/** Whether TRACE can build a check problem for this rule in some algorithm. */
export function ruleHasProbe(code: string): boolean {
  return !!CATALOG[code]?.probe;
}
