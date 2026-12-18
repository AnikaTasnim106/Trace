export type Kind = 'concept' | 'slip' | 'variant' | 'unknown';

/** One judged part of one row of the student's trace. */
export type Finding = {
  step: number; // 1-based row; rows.length + 1 = the final "stop" row
  part: 'select' | 'relax' | 'path' | 'bottleneck' | 'residual' | 'stop' | 'answer';
  code: string; // misconception / slip id from the catalog
  kind: Kind;
  also?: string[]; // other bugs that produce exactly the same row
  cells: string[]; // cells to highlight (vertex names or residual keys)
  d: Record<string, unknown>; // numbers used to write the explanation
};

export type MisconceptionHit = { code: string; steps: number[]; strength: 'pattern' | 'once' };

export type Diagnosis = {
  findings: Finding[];
  first: Finding | null;
  misconceptions: MisconceptionHit[];
  slips: Finding[];
  variants: Finding[];
  finalCorrect: boolean;
  processCorrect: boolean;
  stepsChecked: number;
};

/**
 * When one row fits several wrong rules, use the other rows as evidence:
 * the rule that explains the most rows overall becomes the label for every row it fits.
 */
function resolveAmbiguity(findings: Finding[]): Finding[] {
  const support = new Map<string, number>();
  for (const f of findings) if (f.kind === 'concept') for (const c of [f.code, ...(f.also ?? [])]) support.set(c, (support.get(c) ?? 0) + 1);
  return findings.map((f) => {
    if (f.kind !== 'concept' || !f.also?.length) return f;
    const cands = [f.code, ...f.also];
    const best = cands.reduce((a, b) => ((support.get(b) ?? 0) > (support.get(a) ?? 0) ? b : a), f.code);
    if (best === f.code) return f;
    return { ...f, code: best, also: cands.filter((c) => c !== best) };
  });
}

export function summarize(findings: Finding[], finalCorrect: boolean, stepsChecked: number): Diagnosis {
  const sorted = resolveAmbiguity(findings.slice().sort((a, b) => a.step - b.step));
  const byCode = new Map<string, number[]>();
  for (const f of sorted) {
    if (f.kind !== 'concept') continue;
    const s = byCode.get(f.code) ?? [];
    if (!s.includes(f.step)) s.push(f.step);
    byCode.set(f.code, s);
  }
  const misconceptions: MisconceptionHit[] = [...byCode.entries()]
    .map(([code, steps]) => ({ code, steps, strength: steps.length >= 2 ? ('pattern' as const) : ('once' as const) }))
    .sort((a, b) => b.steps.length - a.steps.length || a.steps[0] - b.steps[0]);
  return {
    findings: sorted,
    first: sorted.find((f) => f.kind !== 'variant') ?? sorted[0] ?? null,
    misconceptions,
    slips: sorted.filter((f) => f.kind === 'slip'),
    variants: sorted.filter((f) => f.kind === 'variant'),
    finalCorrect,
    processCorrect: sorted.filter((f) => f.kind !== 'variant').length === 0,
    stepsChecked,
  };
}
