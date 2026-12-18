import type { Diagnosis, Finding } from '../engine/types';
import { entry } from '../engine/catalog';
import type { Graph } from '../engine/graph';
import { hasProbe, type Problem } from '../engine/registry';
import { GraphView } from './GraphView';

let UNIT = 'round';
export const unitOf = (p: Problem) => {
  switch (p.algo) {
    case 'insertion': case 'selection': case 'bubble': return 'pass';
    case 'hash': return 'insert';
    case 'dfs': return 'position';
    case 'kruskal': case 'buildheap': case 'extractmin': return 'step';
    default: return 'round';
  }
};
// DFS positions are shown 1-based with the start vertex at 1, so step k is position k + 1
const show = (s: number) => (UNIT === 'position' ? s + 1 : s);
function roundWord(step: number, total: number) {
  return step > total ? 'when you stopped' : `in ${UNIT} ${show(step)}`;
}
function roundsList(steps: number[], total: number) {
  const name = (s: number) => (s > total ? 'when you stopped' : String(show(s)));
  if (steps.length === 1) return steps[0] > total ? 'when you stopped' : `${UNIT} ${show(steps[0])}`;
  return `${UNIT}s ${steps.slice(0, -1).map(name).join(', ')} and ${name(steps[steps.length - 1])}`;
}

function missedText(g: Graph, f: Finding): Record<string, string> {
  const res = (f.d.res ?? {}) as Record<string, number>;
  const out: Record<string, string> = {};
  for (const e of g.edges) {
    const fw = `${e.u}>${e.v}`, bk = `${e.v}>${e.u}`;
    if (f.cells.includes(fw)) out[fw] = `${res[fw] ?? e.w} left`;
    else if (f.cells.includes(bk)) out[fw] = `↩ ${res[bk] ?? 0}`;
    else out[fw] = '';
  }
  return out;
}

export function verdict(d: Diagnosis): { head: string; sub: string; tone: 'good' | 'warn' | 'bad' } {
  const f = d.first;
  const where = f ? roundWord(f.step, d.stepsChecked) : '';
  if (d.processCorrect && d.finalCorrect)
    return { head: 'Correct, start to finish.', sub: d.variants.length ? 'Every round follows the method. One note on efficiency below.' : 'Every round follows from the one before it.', tone: 'good' };
  if (d.finalCorrect && !d.misconceptions.length)
    return { head: d.slips.length > 1 ? 'Right answer, with slips along the way.' : 'Right answer, with one slip along the way.', sub: `Your method is sound. A number goes wrong ${where}, and a later round happens to repair it.`, tone: 'warn' };
  if (d.finalCorrect)
    return { head: 'Right answer, wrong method.', sub: `Your final answer is correct, but the method breaks ${where}. On a different input the same method gives a wrong answer.`, tone: 'warn' };
  if (d.misconceptions.length && f && f.step > d.stepsChecked)
    return { head: 'Every step is right. Stopping was not.', sub: 'The mistake is in deciding the algorithm was finished.', tone: 'bad' };
  const fc = d.findings.find((x) => x.kind === 'concept');
  if (d.misconceptions.length && fc)
    return { head: `The first wrong idea shows up ${roundWord(fc.step, d.stepsChecked)}.`, sub: 'Everything after it is marked from your own numbers, so one early mistake isn’t counted again and again.', tone: 'bad' };
  if (d.slips.length)
    return { head: `Your method is sound. A slip ${where} changed the answer.`, sub: 'Nothing here points to a misunderstanding of the algorithm.', tone: 'warn' };
  return { head: 'Something doesn’t match the algorithm.', sub: '', tone: 'bad' };
}

export function DiagnosisPanel({ d, p, onProbe, probeFor, isExample, onJump }: {
  d: Diagnosis; p: Problem; onProbe: (code: string) => void; probeFor?: string; isExample?: boolean; onJump?: (step: number) => void;
}) {
  UNIT = unitOf(p);
  const v = verdict(d);
  const firstOf = (code: string): Finding => d.findings.find((f) => f.code === code)!;
  const probeResult = probeFor ? (d.misconceptions.some((m) => m.code === probeFor) ? 'still' : 'clear') : null;

  return (
    <section className={`report tone-${v.tone}`} aria-live="polite">
      {probeResult && (
        <p className={`probe-result ${probeResult}`}>
          {probeResult === 'clear'
            ? `Passed: no sign of “${entry(probeFor!).title}” on a problem built to catch it.`
            : `“${entry(probeFor!).title}” showed up again. Read the idea below and try another practice problem.`}
        </p>
      )}
      <h2 className="verdict">{v.head}</h2>
      {v.sub && <p className="verdict-sub">{v.sub}</p>}

      <div className="stepline" aria-label="Your steps at a glance">
        {Array.from({ length: d.stepsChecked }, (_, i) => i + 1).map((st) => {
          const fs = d.findings.filter((f) => f.step === st && f.kind !== 'variant');
          const k = fs.some((f) => f.kind === 'concept') ? 'bad' : fs.length ? 'slip' : 'ok';
          const label = `${UNIT[0].toUpperCase()}${UNIT.slice(1)} ${show(st)}: ${k === 'ok' ? 'correct' : k === 'slip' ? 'slip' : entry(fs.find((f) => f.kind === 'concept')!.code).title}`;
          return (
            <button key={st} type="button" className={`stepchip ${k}`} title={label} aria-label={label} onClick={() => onJump?.(st)}>
              <span className="sc-n">{show(st)}</span><span className="sc-m">{k === 'ok' ? '✓' : k === 'slip' ? '~' : '✗'}</span>
            </button>
          );
        })}
        {d.findings.some((f) => f.step > d.stepsChecked) && (
          <button type="button" className="stepchip bad" onClick={() => onJump?.(d.stepsChecked)} aria-label="Problem when you stopped">
            <span className="sc-n">end</span><span className="sc-m">✗</span>
          </button>
        )}
        <span className="stepline-key"><span className="k-ok">✓ correct</span><span className="k-slip">~ slip (a careless mistake)</span><span className="k-bad">✗ wrong idea</span><span>Click a {UNIT} to see it in the table.</span></span>
      </div>

      {d.misconceptions.map((m) => {
        const e = entry(m.code);
        const f = firstOf(m.code);
        return (
          <article key={m.code} className="misc">
            <h3>{e.title}</h3>
            <p className="strength">
              {m.strength === 'pattern' ? `Seen in ${roundsList(m.steps, d.stepsChecked)}: a consistent pattern, not a one-off.` : m.steps[0] > d.stepsChecked ? 'Seen when you stopped.' : `Seen in ${roundsList(m.steps, d.stepsChecked)}.`}
            </p>
            {e.belief && <p className="belief">{e.belief}</p>}
            <p className="what">{e.explain(f.d)}</p>
            {f.part === 'stop' && p.algo === 'flow' && f.cells.length > 0 && (
              <figure className="missed">
                <GraphView g={p.graph!} marks={{ pathKeys: f.cells, edgeText: missedText(p.graph!, f) }} label={`The augmenting path still left: ${(f.d.path as string[]).join(' to ')}`} />
                <figcaption>The augmenting path still left in your residual graph, with the capacity left on each edge it uses. Dashed: a back edge (↩ = flow that can be sent back).</figcaption>
              </figure>
            )}
            <p className="concept"><span className="concept-lbl">The right idea:</span> {e.concept}</p>
            {f.also && f.also.length > 0 && (
              <p className="also">This round is also what “{f.also.map((c) => entry(c).title).join('” or “')}” would produce. A check problem tells them apart.</p>
            )}
            {hasProbe(p.algo, m.code, p) && (
              <button type="button" className="primary" onClick={() => onProbe(m.code)}>
                Practise this: try a problem built to catch it
              </button>
            )}
          </article>
        );
      })}

      {d.slips.length > 0 && (
        <div className="slips">
          <h3>Slips</h3>
          <p className="minor">Careless mistakes that don’t match any wrong idea. Worth re-checking, not re-learning.</p>
          <ul>
            {d.slips.map((f, i) => (
              <li key={i}><strong>{f.step > d.stepsChecked ? 'End' : `${UNIT[0].toUpperCase()}${UNIT.slice(1)} ${show(f.step)}`}: {entry(f.code).title}.</strong> {entry(f.code).explain(f.d)}</li>
            ))}
          </ul>
        </div>
      )}

      {d.variants.length > 0 && (
        <div className="variants">
          {[...new Map(d.variants.map((f) => [f.code, f])).values()].map((f) => (
            <p key={f.code}><strong>Round {show(f.step)}: {entry(f.code).title}.</strong> {entry(f.code).explain(f.d)} {entry(f.code).concept}</p>
          ))}
        </div>
      )}
      {isExample && <p className="minor">This is an example student’s trace. Edit any cell and check again to see the marking change.</p>}
    </section>
  );
}
