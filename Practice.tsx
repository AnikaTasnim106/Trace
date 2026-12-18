import { useEffect, useMemo, useState } from 'react';
import { DiagnosisPanel } from './DiagnosisPanel';
import { SheetView, Visual, nodeClick, taskText } from './Workspace';
import { firstStep, howTo } from './Guide';
import { entry } from '../engine/catalog';
import { ALGOS, diagnose, makeProbe, solve, type Problem } from '../engine/registry';
import type { Diagnosis } from '../engine/types';
import { DIJ_1, MENU, examples, randomProblem, type Example } from '../state/problems';
import { newSheet, sheetFromTrace, traceFromSheet, type AnySheet, type SheetError } from '../state/sheet';
import type { MapState } from '../state/store';

export function Practice({ map, updateMap }: { map: MapState; updateMap: (m: MapState) => void }) {
  const exs = useMemo(examples, []);
  const [problem, setProblem] = useState<Problem>(DIJ_1);
  const [sheet, setSheet] = useState<AnySheet>(() => newSheet(DIJ_1));
  const [focus, setFocus] = useState(0);
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [error, setError] = useState<SheetError | null>(null);
  const [example, setExample] = useState<Example | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [demo, setDemo] = useState<string | null>(null);

  useEffect(() => {
    // test hook, only with ?debug in the URL
    if (!location.search.includes('debug')) return;
    (window as unknown as Record<string, unknown>).__trace = {
      problem,
      solve: () => sheetFromTrace(problem, solve(problem)),
      fill: () => { setSheet(sheetFromTrace(problem, solve(problem))); setDiag(null); },
    };
  }, [problem]);

  const runCheck = (p: Problem, ex: Example | null, sh: AnySheet) => {
    const r = traceFromSheet(p, sh);
    if ('error' in r) { setError(r.error); setDiag(null); if (r.error.row !== undefined) setFocus(r.error.row); return; }
    const d = diagnose(p, r.trace);
    setError(null);
    setDiag(d);
    if (d.first) {
      const n = sh.kind === 'pick' ? sh.s.rows.length : sh.kind === 'flow' ? sh.s.cols.length : sh.kind === 'kruskal' ? sh.s.rows.length : sh.kind === 'order' ? sh.s.order.length : sh.kind === 'array' ? sh.s.rows.length : sh.s.slots.length;
      setFocus(Math.max(0, Math.min(d.first.step - 1, n - 1)));
    }
    if (!ex) {
      const now = Date.now();
      const events = [...map.events];
      for (const m of d.misconceptions) if (m.code !== p.probeFor) events.push({ code: m.code, at: now, problem: p.id, kind: 'seen' });
      if (p.probeFor) events.push({ code: p.probeFor, at: now, problem: p.id, kind: d.misconceptions.some((m) => m.code === p.probeFor) ? 'checked-still' : 'checked-clear' });
      updateMap({ events, checks: map.checks + 1 });
    }
    requestAnimationFrame(() => document.getElementById(ex ? 'work' : 'report')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const load = (p: Problem, ex: Example | null = null) => {
    const sh = ex ? sheetFromTrace(p, ex.trace) : newSheet(p);
    setProblem(p); setExample(ex); setSheet(sh);
    setDiag(null); setError(null); setFocus(0); setNotice(null); setDemo(null);
    if (ex) setTimeout(() => runCheck(p, ex, sh), 0);
  };

  const startProbe = (code: string) => {
    const pr = makeProbe(problem.algo, code, Math.floor(Math.random() * 1e6) + 1, problem.hash?.method);
    if (!pr) { setNotice('Could not build a practice problem this time. Try again.'); return; }
    load(pr);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const edit = (s: AnySheet) => { setSheet(s); if (diag) setDiag(null); setError(null); };
  const onNode = (v: string) => {
    const next = nodeClick(problem, sheet, focus, v);
    if (!next) return;
    edit(next);
    if (next.kind === 'order' && focus < next.s.order.length - 1) setFocus(focus + 1);
  };
  const fresh = map.events.length === 0 && !example && !problem.probeFor;
  const isCurrent = (algo: string, method?: string) => !example && problem.algo === algo && (!method || problem.hash?.method === method);

  return (
    <>
      {fresh && (
        <section className="hero">
          <h1>Find the first wrong idea, not just the wrong answer.</h1>
          <ol className="howsteps">
            <li><strong>Pick an algorithm</strong> below, or open an example student to see TRACE at work without typing.</li>
            <li><strong>Fill in the table</strong> the way you would in an exam. Not sure how? Press “Fill in step 1 for me”.</li>
            <li><strong>Press Check my trace.</strong> TRACE circles the first step that went wrong and tells you which wrong idea caused it.</li>
          </ol>
        </section>
      )}

      <section className="picker" aria-label="Choose an algorithm">
        <div className="picker-group">
          <h2 className="small">Pick an algorithm</h2>
          <div className="menu">
            {MENU.map((grp) => (
              <div key={grp.family} className="menu-row">
                <span className="menu-fam">{grp.family}</span>
                <div className="chips">
                  {grp.items.map((it) => (
                    <button key={it.label} className={isCurrent(it.algo, it.method) ? 'chip on' : 'chip'}
                      onClick={() => load(it.algo === 'dijkstra' && !isCurrent('dijkstra') ? DIJ_1 : randomProblem(it.algo, it.method))}>
                      {it.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="picker-group">
          <h2 className="small">Or open an example student (already filled in)</h2>
          <div className="students">
            {exs.map((ex) => (
              <button key={ex.id} className={example?.id === ex.id ? 'student on' : 'student'} onClick={() => load(ex.problem, ex)}>
                <span className="who">{ex.who}</span>
                <span className="blurb">{ex.blurb}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {problem.probeFor && (
        <p className="probe-banner">
          Practice problem for <strong>{entry(problem.probeFor).title}</strong>. It was built so that this mistake changes the answer
          within the first few steps. Trace it from the start and see if the mistake is gone.
        </p>
      )}
      {example && <p className="example-banner">{example.who}’s trace, already filled in.</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="work" id="work">
        <div className="problem">
          <div className="problem-head">
            <h2>{problem.title}</h2>
            {!example && !problem.probeFor && <button className="quiet" onClick={() => load(randomProblem(problem.algo, problem.hash?.method))}>New {ALGOS[problem.algo].name} problem</button>}
          </div>
          <p className="task">{taskText(problem)}</p>
          <Visual p={problem} sheet={sheet} focus={focus} diag={diag} onNode={onNode} />
        </div>
        <div className="trace">
          {!example && (
            <details className="guide" open={!diag}>
              <summary>How to fill in this table</summary>
              <ul>{howTo(problem).map((t, i) => <li key={i}>{t}</li>)}</ul>
              {demo ? <p className="demo">{demo}</p> : (
                <button type="button" className="secondary" onClick={() => { const f = firstStep(problem); edit(f.sheet); setFocus(1); setDemo(f.text); }}>
                  Fill in step 1 for me
                </button>
              )}
            </details>
          )}
          <SheetView p={problem} sheet={sheet} setSheet={edit} focus={focus} setFocus={setFocus} diag={diag} error={error} />
          {error && <p className="error" role="alert">{error.msg}</p>}
          <div className="check-row">
            <button type="button" className="primary big" onClick={() => runCheck(problem, example, sheet)}>Check my trace</button>
          </div>
        </div>
      </section>

      <div id="report">
        {diag && <DiagnosisPanel d={diag} p={problem} onProbe={startProbe} probeFor={problem.probeFor} isExample={!!example}
          onJump={(step) => { setFocus(Math.max(0, step - 1)); document.getElementById('work')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />}
      </div>
    </>
  );
}
