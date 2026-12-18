// Depth-first search: the student writes the order in which vertices are discovered
// (neighbours taken in alphabetical order). Judged position by position from the student's own prefix.
import { neighbors, type Graph } from './graph';
import { summarize, type Diagnosis, type Finding } from './types';

const nb = (g: Graph, u: string) => neighbors(g, u).map((x) => x.v).sort();

type St = { visited: string[]; stack: string[] };

/** The vertex correct DFS discovers next from this state (popping exhausted vertices), and the trimmed stack. */
function nextCorrect(g: Graph, st: St): { v: string | null; stack: string[] } {
  const stack = st.stack.slice();
  while (stack.length) {
    const top = stack[stack.length - 1];
    const un = nb(g, top).filter((x) => !st.visited.includes(x));
    if (un.length) return { v: un[0], stack };
    stack.pop();
  }
  return { v: null, stack };
}

function absorb(g: Graph, st: St, x: string): St {
  if (st.visited.includes(x)) return st;
  const stack = st.stack.slice();
  while (stack.length && !nb(g, stack[stack.length - 1]).includes(x)) stack.pop();
  return { visited: [...st.visited, x], stack: [...stack, x] };
}

export function dfsOrder(g: Graph): string[] {
  let st: St = { visited: [g.source], stack: [g.source] };
  for (;;) {
    const { v, stack } = nextCorrect(g, st);
    if (!v) return st.visited;
    st = absorb(g, { ...st, stack }, v);
  }
}

/** Buggy policies used for check problems and the benchmark. */
export function dfsPolicy(g: Graph, bug: string): string[] {
  if (bug === 'DFS_WIDE') {
    // breadth-first order
    const order = [g.source];
    for (let i = 0; i < order.length; i++) for (const v of nb(g, order[i])) if (!order.includes(v)) order.push(v);
    return order;
  }
  if (bug === 'DFS_JUMP') {
    // when the current vertex is stuck, jump to the next unvisited vertex by label instead of backtracking
    const order = [g.source];
    let cur = g.source;
    while (order.length < g.nodes.length) {
      const un = nb(g, cur).filter((x) => !order.includes(x));
      const next = un[0] ?? g.nodes.find((x) => !order.includes(x))!;
      order.push(next);
      cur = next;
    }
    return order;
  }
  return dfsOrder(g);
}

export function diagnoseDfs(g: Graph, order: string[]): Diagnosis {
  const findings: Finding[] = [];
  let st: St = { visited: [g.source], stack: [g.source] };
  const rows = order.slice(1); // position 1 is the given start vertex
  rows.forEach((x, i) => {
    const step = i + 1;
    const { v: correct, stack } = nextCorrect(g, st);
    const top = stack[stack.length - 1];
    const d = { x, correct, top, path: stack.slice(), visited: st.visited.slice() };
    if (correct === null) {
      findings.push({ step, part: 'select', code: 'DFS_EXTRA', kind: 'slip', cells: [x], d });
    } else if (x !== correct) {
      if (st.visited.includes(x)) findings.push({ step, part: 'select', code: 'DFS_REVISIT', kind: 'concept', cells: [x], d });
      else if (stack.length < st.stack.length && x === g.nodes.find((y) => !st.visited.includes(y)) && !nb(g, top).includes(x))
        findings.push({ step, part: 'select', code: 'DFS_JUMP', kind: 'concept', cells: [x], d: { ...d, stuck: st.stack[st.stack.length - 1] } });
      else if (nb(g, top).includes(x)) findings.push({ step, part: 'select', code: 'DFS_ORDER', kind: 'slip', cells: [x], d });
      else {
        const anc = stack.slice(0, -1).reverse().find((a) => nb(g, a).includes(x));
        if (anc) findings.push({ step, part: 'select', code: 'DFS_WIDE', kind: 'concept', cells: [x], d: { ...d, anc } });
        else findings.push({ step, part: 'select', code: 'DFS_JUMP', kind: 'concept', cells: [x], d: { ...d, stuck: st.stack[st.stack.length - 1] } });
      }
    }
    st = absorb(g, { ...st, stack }, x);
  });
  const { v: left } = nextCorrect(g, st);
  if (left) findings.push({ step: rows.length + 1, part: 'stop', code: 'DFS_STOPPED', kind: 'slip', cells: [left], d: { left } });
  const truth = dfsOrder(g);
  const finalCorrect = order.length === truth.length && order.every((v, i) => v === truth[i]);
  return summarize(findings, finalCorrect, rows.length);
}

export function dfsDivergence(g: Graph, order: string[]): number {
  const truth = dfsOrder(g);
  for (let i = 1; i < Math.max(order.length, truth.length); i++) if (order[i] !== truth[i]) return i;
  return 0;
}
