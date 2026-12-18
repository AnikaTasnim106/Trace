// Benchmark for every algorithm in the registry.
// Simulated students: (1) correct, (2) one wrong rule throughout, (3) correct method with one miscopied number.
import { writeFileSync } from 'node:fs';
import { rng, INF } from '../src/engine/graph';
import { ALGOS, diagnose, divergence, finalAnswerCorrect, makeProblem, runBug, solve, variantOf, type AlgoId, type Problem, type Trace } from '../src/engine/registry';
import { initState, RELAX, VARIANTS, type DRow } from '../src/engine/dijkstra';
import { BOTTLENECK, UPDATE, bfsPath, type FRow } from '../src/engine/flow';
import { PASS } from '../src/engine/sorting';
import { EXTRACT, SIFT } from '../src/engine/heap';
import { place } from '../src/engine/hashing';
import type { Method } from '../src/engine/hashing';

const R = rng(20261215);
const N = 150;
type Row = { name: string; traces: number; bugTraces: number; rules: number; cleanFalse: number; located: number; named: number; namedAlone: number; rightAnswerWrongMethod: number; slipLocated: number | null; slipAsSlip: number | null; slipFalseConcept: number | null };
const pct = (a: number, n: number) => (n ? Math.round((1000 * a) / n) / 10 : 0);

/**
 * A realistic slip: one number goes wrong in one step, and every later step is done correctly
 * FROM the student's own (wrong) state, the way a student who made a slip would carry on.
 */
function perturb(p: Problem, t: Trace): { t: Trace; step: number } | null {
  if (t.kind === 'pick') {
    const g = p.graph!, V = VARIANTS[variantOf(p.algo)];
    if (t.rows.length < 1) return null;
    const k = R.int(0, t.rows.length - 1);
    const rows: DRow[] = t.rows.slice(0, k).map((r) => ({ pick: r.pick, dist: { ...r.dist } }));
    const r0 = t.rows[k];
    const vs = g.nodes.filter((v) => r0.dist[v] !== INF && r0.dist[v] > 0 && r0.dist[v] !== (k ? t.rows[k - 1].dist[v] : -1));
    if (!vs.length) return null;
    const v = R.pick(vs);
    rows.push({ pick: r0.pick, dist: { ...r0.dist, [v]: r0.dist[v] + R.pick([-1, 1, 2]) } });
    // continue correctly from the student's own state
    const disc = [g.source];
    let s = initState(g);
    rows.forEach((r) => { for (const x of g.nodes) if (s.dist[x] === INF && r.dist[x] < INF && !disc.includes(x)) disc.push(x); s = { dist: r.dist, done: [...s.done, r.pick] }; });
    for (;;) {
      const pick = V.select(g, s, { last: rows[rows.length - 1].pick, discovery: disc })[0];
      if (!pick) break;
      const s1 = { dist: s.dist, done: [...s.done, pick] };
      const dist = RELAX[V.relax](g, s1, pick);
      for (const x of g.nodes) if (s.dist[x] === INF && dist[x] < INF && !disc.includes(x)) disc.push(x);
      rows.push({ pick, dist });
      s = { dist, done: s1.done };
    }
    return { t: { kind: 'pick', rows }, step: k + 1 };
  }
  if (t.kind === 'flow') {
    const g = p.graph!;
    const k = R.int(0, t.rows.length - 1);
    const rows: FRow[] = t.rows.slice(0, k + 1).map((r) => ({ ...r, residual: { ...r.residual } }));
    const ks = rows[k].path.slice(1).map((v, i) => `${rows[k].path[i]}>${v}`);
    rows[k].residual[R.pick(ks)] += R.pick([-1, 1]);
    let Rs = rows[k].residual;
    for (let n = 0; n < 8; n++) {
      const path = bfsPath(g, Rs);
      if (!path) break;
      const b = BOTTLENECK.correct(g, Rs, path)!;
      if (!(b > 0)) break;
      Rs = UPDATE.correct(g, Rs, path, b);
      rows.push({ path, bottleneck: b, residual: Rs });
    }
    return { t: { kind: 'flow', rows, final: { maxflow: rows.reduce((a, r) => a + r.bottleneck, 0) } }, step: k + 1 };
  }
  if (t.kind === 'array') {
    const k = R.int(0, t.rows.length - 1);
    const rows = t.rows.slice(0, k + 1).map((r) => r.slice());
    const row = rows[k];
    if (row.length < 2) return null;
    const i = R.int(0, row.length - 2);
    [row[i], row[i + 1]] = [row[i + 1], row[i]];
    for (let j = k + 1; j < t.rows.length; j++) {
      const prev = rows[j - 1];
      if (p.algo === 'buildheap') rows.push(SIFT.correct(prev, Math.floor(p.arr!.length / 2) - 1 - j));
      else if (p.algo === 'extractmin') rows.push(EXTRACT.correct(prev));
      else rows.push(PASS[p.algo](prev, j));
    }
    return { t: { kind: 'array', rows }, step: k + 1 };
  }
  if (t.kind === 'hash') {
    const spec = p.hash!;
    const k = R.int(0, t.slots.length - 1);
    const slots = t.slots.slice(0, k);
    const occ = new Set(slots);
    const free = Array.from({ length: spec.m }, (_, i) => i).filter((i) => !occ.has(i) && i !== t.slots[k]);
    slots.push(R.pick(free));
    occ.add(slots[k]);
    for (let j = k + 1; j < spec.keys.length; j++) {
      const s2 = place(spec, spec.keys[j], occ);
      if (s2 === null) return null;
      slots.push(s2); occ.add(s2);
    }
    return { t: { kind: 'hash', slots }, step: k + 1 };
  }
  return null;
}

const out: Row[] = [];
const runs: { algo: AlgoId; method?: Method; name: string }[] = (Object.keys(ALGOS) as AlgoId[]).flatMap((a) =>
  a === 'hash' ? (['linear', 'quadratic', 'double'] as Method[]).map((m) => ({ algo: a, method: m, name: `Hashing (${m})` })) : [{ algo: a, name: ALGOS[a].name }]);

for (const { algo, method, name } of runs) {
  let traces = 0, clean = 0, cleanFalse = 0, bugN = 0, located = 0, named = 0, namedAlone = 0, rawm = 0, slipN = 0, slipLoc = 0, slipSlip = 0, slipFC = 0;
  const rules = new Set<string>();
  for (let i = 0; i < N; i++) {
    const p = makeProblem(algo, 50000 + i * 97, { method, directed: i % 2 === 0 });
    const ok = solve(p);
    clean++; traces++;
    if (diagnose(p, ok).findings.some((f) => f.kind !== 'variant')) cleanFalse++;
    for (const bug of ALGOS[algo].bugs(p)) {
      rules.add(bug);
      const t = runBug(p, bug);
      if (!t) continue;
      const dv = divergence(p, t);
      if (!dv) continue;
      bugN++; traces++;
      const d = diagnose(p, t);
      const first = d.findings.find((f) => f.kind !== 'variant');
      if (first && first.step === dv) located++;
      const fc = d.findings.find((f) => f.kind === 'concept' && (f.code === bug || f.also?.includes(bug)));
      if (fc) named++;
      if (fc && fc.code === bug && !(fc.also?.length)) namedAlone++;
      if (finalAnswerCorrect(p, t)) rawm++;
    }
    const s = perturb(p, ok);
    if (s) {
      slipN++; traces++;
      const d = diagnose(p, s.t);
      const first = d.findings[0];
      if (first && first.step === s.step) slipLoc++;
      if (first && first.step === s.step && first.kind === 'slip') slipSlip++;
      if (d.misconceptions.length) slipFC++;
    }
  }
  out.push({
    name, traces, bugTraces: bugN, rules: rules.size, cleanFalse: pct(cleanFalse, clean), located: pct(located, bugN), named: pct(named, bugN), namedAlone: pct(namedAlone, bugN),
    rightAnswerWrongMethod: pct(rawm, bugN),
    slipLocated: slipN ? pct(slipLoc, slipN) : null, slipAsSlip: slipN ? pct(slipSlip, slipN) : null, slipFalseConcept: slipN ? pct(slipFC, slipN) : null,
  });
  console.log(out[out.length - 1]);
}
const total = out.reduce((a, r) => a + r.traces, 0);
const bugs = out.reduce((a, r) => a + r.bugTraces, 0);
const rawm = Math.round((10 * out.reduce((a, r) => a + (r.rightAnswerWrongMethod * r.bugTraces) / 100, 0) * 100) / bugs) / 10;
const rules = out.reduce((a, r) => a + r.rules, 0);
writeFileSync(new URL('../src/state/bench_all.json', import.meta.url), JSON.stringify({ generated: new Date().toISOString(), totalTraces: total, wrongRuleTraces: bugs, rightAnswerWrongMethod: rawm, rows: out }, null, 2));
console.log('wrong-rule traces', bugs, 'right answer wrong method', rawm, 'rule-algorithm pairs', rules);
console.log('total traces', total);
