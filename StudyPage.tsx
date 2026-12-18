// Pilot-study mode: pre-test -> TRACE feedback (+ check problem) -> post-test -> short survey -> JSON export.
import { useState } from 'react';
import { ALGOS, diagnose, hasProbe, makeProbe, makeProblem, type AlgoId, type Problem } from '../engine/registry';
import { entry } from '../engine/catalog';
import type { Diagnosis } from '../engine/types';
import { newSheet, traceFromSheet, type AnySheet, type SheetError } from '../state/sheet';
import { SheetView, Visual, nodeClick, taskText } from './Workspace';
import { DiagnosisPanel } from './DiagnosisPanel';

// the same two problems for every participant
const studyProblems = (algo: AlgoId) => ({
  pre: makeProblem(algo, 1001, { method: algo === 'hash' ? 'quadratic' : undefined }),
  post: makeProblem(algo, 2002, { method: algo === 'hash' ? 'quadratic' : undefined }),
});

type Brief = { first: number | null; firstCode: string | null; misconceptions: string[]; slips: number; finalCorrect: boolean; processCorrect: boolean; ms: number };
const brief = (d: Diagnosis, ms: number): Brief => ({
  first: d.first?.step ?? null, firstCode: d.first?.code ?? null, misconceptions: d.misconceptions.map((m) => m.code),
  slips: d.slips.length, finalCorrect: d.finalCorrect, processCorrect: d.processCorrect, ms,
});

type Stage = 'intro' | 'pre' | 'feedback' | 'probe' | 'post' | 'survey' | 'done';
const LIKERT = [
  'The feedback showed me exactly where my trace went wrong.',
  'I understand why the step it marked was wrong.',
  'I would use TRACE to practise for an exam.',
];

export function StudyPage() {
  const [stage, setStage] = useState<Stage>('intro');
  const [code, setCode] = useState('');
  const [algo, setAlgo] = useState<AlgoId>('dijkstra');
  const [pre, setPre] = useState<{ d: Diagnosis; b: Brief } | null>(null);
  const [probe, setProbe] = useState<{ p: Problem; code: string } | null>(null);
  const [probeRes, setProbeRes] = useState<{ d: Diagnosis; b: Brief } | null>(null);
  const [post, setPost] = useState<Brief | null>(null);
  const [likert, setLikert] = useState<number[]>([0, 0, 0]);
  const [comment, setComment] = useState('');
  const [startedAt] = useState(() => new Date().toISOString());
  const P = studyProblems(algo);

  const exportJson = () => {
    const data = {
      app: 'TRACE study', version: 2, participant: code.trim(), algo, startedAt, finishedAt: new Date().toISOString(),
      pre: pre?.b ?? null, probe: probe ? { target: probe.code, result: probeRes?.b ?? null } : null, post, likert, comment,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `trace-study-${code.trim() || 'anon'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="page study">
      <h1>Study mode</h1>
      {stage === 'intro' && (
        <>
          <p className="lede">A 15-minute session: one trace without feedback, TRACE’s feedback on it, one check problem if needed, one new trace without feedback, and three quick questions.</p>
          <div className="study-form">
            <label>Participant code <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. P07" /></label>
            <label>Algorithm{' '}
              <select value={algo} onChange={(e) => setAlgo(e.target.value as AlgoId)}>
                {(Object.keys(ALGOS) as AlgoId[]).map((a) => <option key={a} value={a}>{ALGOS[a].name}{a === 'hash' ? ' (quadratic)' : ''}</option>)}
              </select>
            </label>
            <button className="primary" disabled={!code.trim()} onClick={() => setStage('pre')}>Start session</button>
          </div>
        </>
      )}
      {stage === 'pre' && (
        <Task key="pre" p={P.pre} step="Part 1 of 3: trace this on your own. You will not see feedback yet." submitLabel="Submit trace"
          onDone={(d, ms) => { setPre({ d, b: brief(d, ms) }); setStage('feedback'); }} />
      )}
      {stage === 'feedback' && pre && (
        <>
          <p className="study-step">Part 2 of 3: here is TRACE’s feedback on your trace.</p>
          <DiagnosisPanel d={pre.d} p={P.pre}
            onProbe={(c) => { const pr = makeProbe(algo, c, 7, P.pre.hash?.method); if (pr) { setProbe({ p: pr, code: c }); setStage('probe'); } }} />
          {!pre.d.misconceptions.some((m) => hasProbe(algo, m.code, P.pre)) && (
            <button className="primary big study-next" onClick={() => setStage('post')}>Continue to part 3</button>
          )}
        </>
      )}
      {stage === 'probe' && probe && (
        <Task key="probe" p={probe.p} step={`Part 2 of 3: check problem for “${entry(probe.code).title}”.`} submitLabel="Check my trace" showFeedback
          onDone={(d, ms) => setProbeRes({ d, b: brief(d, ms) })} after={probeRes ? <button className="primary big study-next" onClick={() => setStage('post')}>Continue to part 3</button> : null} />
      )}
      {stage === 'post' && (
        <Task key="post" p={P.post} step="Part 3 of 3: one more trace on a new problem, without feedback." submitLabel="Submit trace"
          onDone={(d, ms) => { setPost(brief(d, ms)); setStage('survey'); }} />
      )}
      {stage === 'survey' && (
        <div className="survey">
          <p className="study-step">Last step: how much do you agree? (1 = strongly disagree, 5 = strongly agree)</p>
          {LIKERT.map((q, i) => (
            <fieldset key={i} className="likert">
              <legend>{q}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n}><input type="radio" name={`q${i}`} checked={likert[i] === n} onChange={() => setLikert(likert.map((x, j) => (j === i ? n : x)))} /> {n}</label>
              ))}
            </fieldset>
          ))}
          <label className="comment">Anything else? <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} /></label>
          <button className="primary big" disabled={likert.some((x) => !x)} onClick={() => setStage('done')}>Finish</button>
        </div>
      )}
      {stage === 'done' && (
        <div>
          <p className="lede">Thank you. Download the session file and send it to the researcher.</p>
          <button className="primary big" onClick={exportJson}>Download session file</button>
        </div>
      )}
    </section>
  );
}

function Task({ p, step, submitLabel, onDone, showFeedback, after }: {
  p: Problem; step: string; submitLabel: string; onDone: (d: Diagnosis, ms: number) => void; showFeedback?: boolean; after?: React.ReactNode;
}) {
  const [t0] = useState(() => Date.now());
  const [sheet, setSheet] = useState<AnySheet>(() => newSheet(p));
  const [focus, setFocus] = useState(0);
  const [error, setError] = useState<SheetError | null>(null);
  const [diag, setDiag] = useState<Diagnosis | null>(null);

  const submit = () => {
    const r = traceFromSheet(p, sheet);
    if ('error' in r) return setError(r.error);
    const d = diagnose(p, r.trace);
    setError(null);
    if (showFeedback) setDiag(d);
    onDone(d, Date.now() - t0);
  };
  const edit = (s: AnySheet) => { setSheet(s); setDiag(null); };
  return (
    <>
      <p className="study-step">{step}</p>
      <section className="work">
        <div className="problem">
          <h2>{p.title}</h2>
          <p className="task">{taskText(p)}</p>
          <Visual p={p} sheet={sheet} focus={focus} diag={diag} onNode={(v) => { const n = nodeClick(p, sheet, focus, v); if (n) edit(n); }} />
        </div>
        <div className="trace">
          <SheetView p={p} sheet={sheet} setSheet={edit} focus={focus} setFocus={setFocus} diag={diag} error={error} />
          {error && <p className="error" role="alert">{error.msg}</p>}
          <div className="check-row"><button className="primary big" onClick={submit}>{submitLabel}</button></div>
        </div>
      </section>
      {diag && <DiagnosisPanel d={diag} p={p} onProbe={() => {}} probeFor={p.probeFor} />}
      {after}
    </>
  );
}
