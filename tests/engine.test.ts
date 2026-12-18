import { describe, expect, it } from 'vitest';
import { genPathGraph, INF } from '../src/engine/graph';
import { diagnoseDijkstra, runPolicy } from '../src/engine/dijkstra';
import { ALGOS, diagnose, divergence, makeProbe, makeProblem, runBug, solve, type AlgoId } from '../src/engine/registry';
import type { Method } from '../src/engine/hashing';

const ALL = Object.keys(ALGOS) as AlgoId[];
const methods: (Method | undefined)[] = [undefined];
const variants = (a: AlgoId) => (a === 'hash' ? (['linear', 'quadratic', 'double'] as Method[]) : methods);

describe('correct traces are never marked wrong', () => {
  for (const a of ALL) {
    it(a, () => {
      for (const m of variants(a)) {
        for (let s = 1; s <= 60; s++) {
          const p = makeProblem(a, s * 101, { method: m });
          expect(diagnose(p, solve(p)).findings.filter((f) => f.kind !== 'variant')).toEqual([]);
        }
      }
    });
  }
});

describe('each modelled wrong rule is recognised where it first shows up', () => {
  for (const a of ALL) {
    for (const m of variants(a)) {
      const bugs = ALGOS[a].bugs(makeProblem(a, 7, { method: m, directed: true }));
      for (const bug of bugs) {
        it(`${a}${m ? ` (${m})` : ''}: ${bug}`, () => {
          let tested = 0, hit = 0;
          for (let s = 1; s <= 80; s++) {
            const p = makeProblem(a, s * 31, { method: m, directed: bug === 'D_REL_IGNORES_DIRECTION' ? true : undefined });
            const t = runBug(p, bug);
            if (!t) continue;
            const dv = divergence(p, t);
            if (!dv) continue;
            tested++;
            const d = diagnose(p, t);
            const named = d.findings.filter((f) => f.kind === 'concept').flatMap((f) => [f.code, ...(f.also ?? [])]);
            if (named.includes(bug)) hit++;
          }
          expect(tested).toBeGreaterThan(0);
          // a row can sometimes be explained just as well by a slip; the rule must still be named almost always
          expect(hit / tested).toBeGreaterThanOrEqual(0.85);
        });
      }
    }
  }
});

describe('check problems exist for every modelled rule', () => {
  for (const a of ALL) {
    for (const m of variants(a)) {
      const p = makeProblem(a, 7, { method: m, directed: true });
      for (const bug of ALGOS[a].bugs(p)) {
        it(`${a}${m ? ` (${m})` : ''}: ${bug}`, () => {
          const pr = makeProbe(a, bug, 3, m);
          expect(pr).not.toBeNull();
          expect(pr!.probeFor).toBe(bug);
        });
      }
    }
  }
});

describe('error carried forward and slips', () => {
  it('a single Dijkstra slip is marked once, as a slip', () => {
    const g = genPathGraph(182, 6, false, 3);
    const rows = runPolicy(g);
    const v = g.nodes.find((x) => rows[1].dist[x] !== INF && x !== g.source && rows.slice(2).every((r) => r.dist[x] === rows[1].dist[x]))!;
    const bad = rows.map((r, i) => (i >= 1 ? { ...r, dist: { ...r.dist, [v]: r.dist[v] + 1 } } : r));
    const d = diagnoseDijkstra(g, bad);
    expect(d.misconceptions).toEqual([]);
    expect(d.findings.filter((f) => f.step === 2).map((f) => f.kind)).toContain('slip');
  });
  it('right answer, wrong method is detected (Dijkstra in label order)', () => {
    const g = genPathGraph(6, 6, false, 3);
    const d = diagnoseDijkstra(g, runPolicy(g, 'D_SEL_LABEL'));
    expect(d.finalCorrect).toBe(true);
    expect(d.processCorrect).toBe(false);
  });
  it('right answer, wrong method is detected (insertion sort done as bubble passes)', () => {
    const p = makeProblem('insertion', 11);
    const d = diagnose(p, runBug(p, 'SORT_AS_BUBBLE')!);
    expect(d.finalCorrect).toBe(true);
    expect(d.misconceptions[0].code).toBe('SORT_AS_BUBBLE');
  });
});
