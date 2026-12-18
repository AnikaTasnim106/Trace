// Instructor view: combine students' exported files into one picture of the class.
import { useState } from 'react';
import { entry, CATALOG, ruleAlgo } from '../engine/catalog';
import { rng } from '../engine/graph';
import { mapRows, type MapState } from '../state/store';

type Student = { name: string; seen: Set<string>; resolved: Set<string> };

function fromFile(name: string, data: unknown): Student | null {
  const d = data as Record<string, unknown>;
  if (d && Array.isArray(d.events)) {
    const rows = mapRows(d as unknown as MapState);
    return { name, seen: new Set(rows.map((r) => r.code)), resolved: new Set(rows.filter((r) => r.status === 'resolved').map((r) => r.code)) };
  }
  if (d && d.app === 'TRACE study') {
    const pre = (d.pre as { misconceptions?: string[] } | null)?.misconceptions ?? [];
    const post = (d.post as { misconceptions?: string[] } | null)?.misconceptions ?? [];
    return { name: String(d.participant || name), seen: new Set([...pre, ...post]), resolved: new Set(pre.filter((m) => !post.includes(m))) };
  }
  return null;
}

/** A made-up class, clearly labelled, so the view can be explored without files. */
function sampleClass(): Student[] {
  const r = rng(42);
  const weights: [string, number][] = [
    ['D_REL_EDGE_ONLY', 0.34], ['F_RES_NO_BACK', 0.3], ['F_STOP_IGNORES_BACK', 0.26], ['D_SEL_FIFO', 0.18],
    ['D_REL_FIRST_ONLY', 0.14], ['F_BN_ORIGINAL', 0.12], ['D_SEL_NEAREST', 0.08], ['D_REL_OVERWRITE', 0.06], ['D_REL_IGNORES_DIRECTION', 0.05],
    ['H_QUAD_CUMULATIVE', 0.22], ['BH_FORWARD', 0.2], ['SORT_AS_BUBBLE', 0.16], ['K_SKIPS_TOUCHED', 0.15], ['DFS_WIDE', 0.12], ['P_REL_SUM', 0.18], ['EM_SHIFT', 0.1],
  ];
  return Array.from({ length: 28 }, (_, i) => {
    const seen = new Set(weights.filter(([, p]) => r.next() < p).map(([c]) => c));
    const resolved = new Set([...seen].filter(() => r.next() < 0.45));
    return { name: `Student ${i + 1}`, seen, resolved };
  });
}

export function ClassPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [sample, setSample] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const out: Student[] = [], bad: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const s = fromFile(f.name.replace(/\.json$/, ''), JSON.parse(await f.text()));
        if (s) out.push(s); else bad.push(f.name);
      } catch { bad.push(f.name); }
    }
    setStudents(out); setSkipped(bad); setSample(false);
  };

  const n = students.length;
  const rows = Object.keys(CATALOG)
    .filter((c) => CATALOG[c].kind === 'concept')
    .map((code) => ({ code, count: students.filter((s) => s.seen.has(code)).length, resolved: students.filter((s) => s.resolved.has(code)).length }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
  const top = rows.slice(0, 3);

  return (
    <section className="page classview">
      <h1>Class view</h1>
      <p className="lede">
        Students download their misconception map (or a study-mode session file) and send it to you. Load the files here to see which wrong rules are
        common in your class, so the next lecture can target them. Files are read in this browser and never uploaded.
      </p>
      <div className="class-load">
        <label className="filebtn">
          Load student files
          <input type="file" accept=".json,application/json" multiple onChange={(e) => onFiles(e.target.files)} />
        </label>
        <button className="quiet" onClick={() => { setStudents(sampleClass()); setSample(true); setSkipped([]); }}>Show a sample class</button>
      </div>
      {skipped.length > 0 && <p className="error">Skipped files that are not TRACE exports: {skipped.join(', ')}</p>}
      {n > 0 && (
        <>
          {sample && <p className="sample-note">Sample data: 28 made-up students, for exploring this view.</p>}
          <h2>Teach these first</h2>
          <ol className="teach">
            {top.map((r) => (
              <li key={r.code}>
                <strong>{entry(r.code).title}</strong> — {r.count} of {n} students ({Math.round((100 * r.count) / n)}%).
                {entry(r.code).belief && <span className="belief-inline"> {entry(r.code).belief}</span>}
                <span className="teach-concept">{entry(r.code).concept}</span>
              </li>
            ))}
          </ol>
          <h2>Every wrong rule seen</h2>
          <div className="classbars">
            {rows.map((r) => (
              <div key={r.code} className="cb-row">
                <span className="cb-name">{entry(r.code).title} <span className="minor">({ruleAlgo(r.code)})</span></span>
                <span className="cb-bar" aria-hidden="true">
                  <span className="cb-fill" style={{ width: `${(100 * r.count) / n}%` }} />
                  <span className="cb-res" style={{ width: `${(100 * r.resolved) / n}%` }} />
                </span>
                <span className="cb-num">{r.count} students, {r.resolved} resolved</span>
              </div>
            ))}
          </div>
          <p className="minor">Bar: students showing the rule. Green part: students who later passed a practice problem for it.</p>
        </>
      )}
    </section>
  );
}
