// Builds a fixed set of traces (with known ground truth) to compare TRACE against general chatbots.
import { writeFileSync } from 'node:fs';
import { genFlowGraph, genPathGraph, fmt, type Graph } from '../src/engine/graph';
import { runPolicy, diagnoseDijkstra, type DRow } from '../src/engine/dijkstra';
import { runFlowPolicy, diagnoseFlow, residualKeys, CORRECT_POLICY, type FRow, type FFinal } from '../src/engine/flow';

type C = { id: number; algo: string; g: Graph; text: string; truthStep: string; truthRule: string; trace: string };
const cases: C[] = [];
const edges = (g: Graph) => g.edges.map((e) => `${e.u}${g.directed ? '->' : '-'}${e.v} (${e.w})`).join(', ');
const dText = (g: Graph, rows: DRow[]) =>
  `Round | finalised | ${g.nodes.join(' ')}\nstart | - | ${g.nodes.map((v) => (v === g.source ? '0' : '∞')).join(' ')}\n` +
  rows.map((r, i) => `${i + 1} | ${r.pick} | ${g.nodes.map((v) => fmt(r.dist[v])).join(' ')}`).join('\n');
const fText = (g: Graph, rows: FRow[], fin: FFinal) => {
  const ks = residualKeys(g);
  return rows.map((r, i) => `Round ${i + 1}: path ${r.path.join('-')}, bottleneck ${r.bottleneck}; residual after: ${ks.map((k) => `${k.replace('>', '->')}=${r.residual[k]}`).join(', ')}`).join('\n') +
    `\nThen: "no augmenting path left, max flow = ${fin.maxflow}"`;
};
function addD(g: Graph, rows: DRow[], truthRule: string) {
  const d = diagnoseDijkstra(g, rows);
  cases.push({ id: cases.length + 1, algo: 'Dijkstra', g, text: `${g.directed ? 'Directed' : 'Undirected'} graph, source ${g.source}. Edges: ${edges(g)}`, trace: dText(g, rows), truthStep: d.first ? (d.first.step > rows.length ? 'stop' : String(d.first.step)) : 'correct', truthRule });
}
function addF(g: Graph, r: { rows: FRow[]; final: FFinal }, truthRule: string) {
  const d = diagnoseFlow(g, r.rows, r.final);
  cases.push({ id: cases.length + 1, algo: 'Edmonds-Karp max flow', g, text: `Directed network, source s, sink t. Capacities: ${edges(g)}`, trace: fText(g, r.rows, r.final), truthStep: d.first ? (d.first.step > r.rows.length ? 'stop' : String(d.first.step)) : 'correct', truthRule });
}
const g1 = genPathGraph(6, 6, false, 3);
addD(g1, runPolicy(g1, 'D_SEL_LABEL'), 'selection not by minimum distance (label/queue order); final answer still correct');
addD(g1, runPolicy(g1, 'correct', 'D_REL_EDGE_ONLY'), 'uses edge weight instead of dist[u]+w (Prim confusion)');
const g2 = genPathGraph(157, 6, true, 3);
addD(g2, runPolicy(g2), 'correct');
addD(g2, runPolicy(g2, 'correct', 'D_REL_FIRST_ONLY'), 'never lowers a distance once set (first found = final)');
const g3 = genPathGraph(182, 6, false, 3);
const r3 = runPolicy(g3).map((r, i) => (i === 2 ? { ...r, dist: { ...r.dist, F: r.dist.F === Infinity ? 9 : r.dist.F + 1 } } : r));
addD(g3, r3, 'arithmetic slip only (method correct)');
const f1 = genFlowGraph(3, 6);
addF(f1, runFlowPolicy(f1, { ...CORRECT_POLICY, upd: 'F_RES_NO_BACK' }), 'does not add back-edge capacity');
addF(f1, runFlowPolicy(f1, { ...CORRECT_POLICY, forwardOnly: true }), 'stops although an augmenting path via a back edge exists');
const f2 = genFlowGraph(30, 6);
addF(f2, runFlowPolicy(f2, { ...CORRECT_POLICY, bn: 'F_BN_ORIGINAL' }), 'bottleneck from original capacities, not residual');

const prompt = `You are marking students' hand-traces of graph algorithms. For EACH case below, answer in one line: "Case N: first wrong round = <number | stop | correct>; reason = <short phrase naming the misconception or 'slip'>". The "first wrong round" is the first round where the student's row does not follow from their own previous row by the algorithm's rules (if every round is right but they stop too early, answer "stop"). Ties between equal tentative distances are fine either way.\n\n` +
  cases.map((c) => `Case ${c.id} (${c.algo}). ${c.text}\n${c.trace}`).join('\n\n');
writeFileSync('docs/llm-baseline/llm_prompt.txt', prompt);
writeFileSync('docs/llm-baseline/llm_truth.json', JSON.stringify(cases.map(({ id, truthStep, truthRule }) => ({ id, truthStep, truthRule })), null, 1));
console.log(prompt.length);
console.log(cases.map((c) => `${c.id}: ${c.truthStep} — ${c.truthRule}`).join('\n'));
