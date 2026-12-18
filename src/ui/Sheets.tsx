import type { Graph } from '../engine/graph';
import { residualKeys, isForward } from '../engine/flow';
import type { Diagnosis, Finding } from '../engine/types';
import { entry } from '../engine/catalog';
import { dInitialCells, edgeLabel, fInitialCells, type ASheet, type DSheet, type FSheet, type HSheet, type KSheet, type OSheet, type SheetError } from '../state/sheet';
import { ekey } from '../engine/kruskal';


/** Enter / arrow keys move between cells like a spreadsheet. */
function gridKeys(table: string, r: number, c: number) {
  return (e: React.KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, [number, number]> = { Enter: [e.shiftKey ? -1 : 1, 0], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    if (e.target instanceof HTMLInputElement) {
      const el = e.target;
      if (e.key === 'ArrowRight' && el.selectionStart === el.value.length) moves.ArrowRight = [0, 1];
      if (e.key === 'ArrowLeft' && el.selectionStart === 0) moves.ArrowLeft = [0, -1];
    }
    const m = moves[e.key];
    if (!m) return;
    const next = document.querySelector<HTMLElement>(`[data-g="${table}:${r + m[0]}:${c + m[1]}"]`);
    if (next) { e.preventDefault(); next.focus(); if (next instanceof HTMLInputElement) next.select(); }
  };
}

function stepFindings(diag: Diagnosis | null, step: number): Finding[] {
  return diag ? diag.findings.filter((f) => f.step === step) : [];
}

function cellClass(fs: Finding[], cell: string, part?: string): string {
  const hit = fs.filter((f) => f.cells.includes(cell) && (!part || f.part === part));
  if (!hit.length) return '';
  if (hit.some((f) => f.kind === 'concept')) return ' mark-concept';
  if (hit.some((f) => f.kind === 'slip')) return ' mark-slip';
  return ' mark-variant';
}

function Margin({ diag, step, firstStep }: { diag: Diagnosis | null; step: number; firstStep: number | null }) {
  if (!diag) return null;
  const fs = stepFindings(diag, step);
  if (!fs.length) {
    if (firstStep !== null && step > firstStep) return <span className="note n-ok">✓ follows from the one before</span>;
    return <span className="note n-ok">✓</span>;
  }
  const seen = new Set<string>();
  return (
    <>
      {fs.filter((f) => (seen.has(f.code) ? false : (seen.add(f.code), true))).map((f) => (
        <span key={f.code} className={`note n-${f.kind}`}>{entry(f.code).title}</span>
      ))}
    </>
  );
}

// ---------------- Dijkstra table ----------------

export function DijkstraSheet({ g, sheet, setSheet, focus, setFocus, diag, error, readOnly, pickLabel = 'Finalised' }: {
  g: Graph; sheet: DSheet; setSheet: (s: DSheet) => void; focus: number; setFocus: (i: number) => void;
  diag: Diagnosis | null; error: SheetError | null; readOnly?: boolean; pickLabel?: string;
}) {
  const init = dInitialCells(g);
  const firstStep = diag?.first?.step ?? null;
  const upd = (i: number, f: (r: DSheet['rows'][number]) => DSheet['rows'][number]) =>
    setSheet({ rows: sheet.rows.map((r, j) => (j === i ? f(r) : r)) });
  const addRow = () => {
    const last = sheet.rows[sheet.rows.length - 1];
    setSheet({ rows: [...sheet.rows, { pick: '', cells: { ...(last?.cells ?? init) } }] });
    setFocus(sheet.rows.length);
  };
  const removeRow = () => {
    if (sheet.rows.length <= 1) return;
    setSheet({ rows: sheet.rows.slice(0, -1) });
    setFocus(Math.min(focus, sheet.rows.length - 2));
  };

  return (
    <div className="sheet-wrap">
      <table className="sheet dij">
        <caption className="sr-only">Dijkstra trace table: one row per round</caption>
        <thead>
          <tr>
            <th scope="col" className="c-round">Round</th>
            <th scope="col" className="c-pick">{pickLabel}</th>
            {g.nodes.map((v) => <th scope="col" key={v}>{v}</th>)}
            <th scope="col" className="c-margin"><span className="sr-only">Marking</span></th>
          </tr>
        </thead>
        <tbody>
          <tr className="start">
            <th scope="row" className="c-round">start</th>
            <td className="c-pick">—</td>
            {g.nodes.map((v) => <td key={v} className="given">{init[v]}</td>)}
            <td className="c-margin" />
          </tr>
          {sheet.rows.map((r, i) => {
            const step = i + 1;
            const fs = stepFindings(diag, step);
            const doneBefore = sheet.rows.slice(0, i).map((x) => x.pick);
            const isFirst = firstStep === step;
            return (
              <tr key={i} className={`${focus === i ? 'focus' : ''}${isFirst ? ' first' : ''}`} onFocus={() => setFocus(i)} onClick={() => setFocus(i)}>
                <th scope="row" className="c-round">{step}</th>
                <td className={`c-pick${cellClass(fs, r.pick, 'select')}${error?.row === i && error.cell === 'pick' ? ' err' : ''}`}>
                  <select value={r.pick} disabled={readOnly} aria-label={`Round ${step}: ${pickLabel.toLowerCase()}`} data-g={`d:${i}:0`} onKeyDown={(e) => { if (e.key === 'Enter') gridKeys('d', i, 0)(e); }}
                    onChange={(e) => upd(i, (x) => ({ ...x, pick: e.target.value }))}>
                    <option value="">?</option>
                    {g.nodes.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </td>
                {g.nodes.map((v, ci) => (
                  <td key={v} className={`${doneBefore.includes(v) ? 'was-done' : ''}${cellClass(fs, v, 'relax')}${error?.row === i && error.cell === v ? ' err' : ''}`}>
                    <input value={r.cells[v] ?? ''} readOnly={readOnly} inputMode="numeric" aria-label={`Round ${step}, distance to ${v}`} data-g={`d:${i}:${ci + 1}`} onKeyDown={gridKeys('d', i, ci + 1)}
                      onChange={(e) => upd(i, (x) => ({ ...x, cells: { ...x.cells, [v]: e.target.value } }))} />
                  </td>
                ))}
                <td className="c-margin"><Margin diag={diag} step={step} firstStep={firstStep} /></td>
              </tr>
            );
          })}
          {diag && stepFindings(diag, sheet.rows.length + 1).length > 0 && (
            <tr className="stoprow">
              <th scope="row" className="c-round">end</th>
              <td colSpan={g.nodes.length + 1} />
              <td className="c-margin"><Margin diag={diag} step={sheet.rows.length + 1} firstStep={firstStep} /></td>
            </tr>
          )}
        </tbody>
      </table>
      {!readOnly && (
        <div className="sheet-actions">
          <button type="button" className="secondary" onClick={addRow}>+ Add round</button>
          <button type="button" className="quiet" onClick={removeRow} disabled={sheet.rows.length <= 1}>Remove last round</button>
          <span className="hint">New rounds copy the row above, so you only change what this round changes. Click a vertex in the graph to set “{pickLabel}”. Enter moves down a column.</span>
        </div>
      )}
    </div>
  );
}

// ---------------- Max-flow residual table (rounds as columns) ----------------

export function FlowSheet({ g, sheet, setSheet, focus, setFocus, diag, error, readOnly }: {
  g: Graph; sheet: FSheet; setSheet: (s: FSheet) => void; focus: number; setFocus: (i: number) => void;
  diag: Diagnosis | null; error: SheetError | null; readOnly?: boolean;
}) {
  const keys = residualKeys(g);
  const init = fInitialCells(g);
  const firstStep = diag?.first?.step ?? null;
  const stopStep = sheet.cols.length + 1;
  const upd = (i: number, f: (c: FSheet['cols'][number]) => FSheet['cols'][number]) =>
    setSheet({ ...sheet, cols: sheet.cols.map((c, j) => (j === i ? f(c) : c)) });
  const addCol = () => {
    const last = sheet.cols[sheet.cols.length - 1];
    setSheet({ ...sheet, cols: [...sheet.cols, { path: '', bn: '', cells: { ...(last?.cells ?? init) } }] });
    setFocus(sheet.cols.length);
  };
  const removeCol = () => {
    setSheet({ ...sheet, cols: sheet.cols.slice(0, -1) });
    setFocus(Math.max(0, Math.min(focus, sheet.cols.length - 2)));
  };
  const errAt = (i: number, cell: string) => (error?.row === i && error.cell === cell ? ' err' : '');
  const stopFs = stepFindings(diag, stopStep);

  return (
    <div className="sheet-wrap">
      <table className="sheet flow">
        <caption className="sr-only">Residual capacities after each augmenting round</caption>
        <thead>
          <tr>
            <th scope="col" className="c-key">Round</th>
            <th scope="col">start</th>
            {sheet.cols.map((_, i) => (
              <th scope="col" key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}`} onClick={() => setFocus(i)}>{i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="pathrow">
            <th scope="row" className="c-key">Augmenting path</th>
            <td className="given">—</td>
            {sheet.cols.map((c, i) => (
              <td key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}${diag && stepFindings(diag, i + 1).some((f) => f.part === 'path') ? (stepFindings(diag, i + 1).some((f) => f.part === 'path' && f.kind === 'concept') ? ' mark-concept' : stepFindings(diag, i + 1).some((f) => f.part === 'path' && f.kind === 'slip') ? ' mark-slip' : ' mark-variant') : ''}${errAt(i, 'path')}`}>
                <input className="pathin" value={c.path} readOnly={readOnly} placeholder="s … t" aria-label={`Round ${i + 1}: augmenting path`} data-g={`f:0:${i}`} onKeyDown={gridKeys('f', 0, i)}
                  onFocus={() => setFocus(i)} onChange={(e) => upd(i, (x) => ({ ...x, path: e.target.value }))} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="c-key">Bottleneck</th>
            <td className="given">—</td>
            {sheet.cols.map((c, i) => (
              <td key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}${diag && stepFindings(diag, i + 1).some((f) => f.part === 'bottleneck') ? (stepFindings(diag, i + 1).some((f) => f.part === 'bottleneck' && f.kind === 'concept') ? ' mark-concept' : ' mark-slip') : ''}${errAt(i, 'bn')}`}>
                <input value={c.bn} readOnly={readOnly} inputMode="numeric" aria-label={`Round ${i + 1}: bottleneck`} data-g={`f:1:${i}`} onKeyDown={gridKeys('f', 1, i)}
                  onFocus={() => setFocus(i)} onChange={(e) => upd(i, (x) => ({ ...x, bn: e.target.value }))} />
              </td>
            ))}
          </tr>
          {keys.map((k, ki) => {
            const fwd = isForward(g, k);
            return (
              <tr key={k} className={fwd ? 'fwd' : 'bk'}>
                <th scope="row" className="c-key">{k.replace('>', ' → ')}{!fwd && <span className="bk-tag"> back</span>}</th>
                <td className="given">{init[k]}</td>
                {sheet.cols.map((c, i) => (
                  <td key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}${cellClass(stepFindings(diag, i + 1), k, 'residual')}${errAt(i, k)}`}>
                    <input value={c.cells[k] ?? ''} readOnly={readOnly} inputMode="numeric" aria-label={`Round ${i + 1}: residual ${k.replace('>', ' to ')}`} data-g={`f:${ki + 2}:${i}`} onKeyDown={gridKeys('f', ki + 2, i)}
                      onFocus={() => setFocus(i)} onChange={(e) => upd(i, (x) => ({ ...x, cells: { ...x.cells, [k]: e.target.value } }))} />
                  </td>
                ))}
              </tr>
            );
          })}
          {diag && (
            <tr className="marginrow">
              <th scope="row" className="c-key"><span className="sr-only">Marking</span></th>
              <td />
              {sheet.cols.map((_, i) => (
                <td key={i} className="c-margin"><Margin diag={diag} step={i + 1} firstStep={firstStep} /></td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      <div className={`stopline${stopFs.length ? ' marked' : ''}`}>
        <span>No augmenting path left. Maximum flow =</span>
        <input value={sheet.maxflow} readOnly={readOnly} inputMode="numeric" aria-label="Maximum flow value"
          className={`${errorCls(error)}${stopFs.some((f) => f.part === 'answer') ? ' mark-slip' : ''}`}
          onChange={(e) => setSheet({ ...sheet, maxflow: e.target.value })} />
        {diag && stopFs.length > 0 && <Margin diag={diag} step={stopStep} firstStep={firstStep} />}
      </div>
      {!readOnly && (
        <div className="sheet-actions">
          <button type="button" className="secondary" onClick={addCol}>+ Add round</button>
          <button type="button" className="quiet" onClick={removeCol} disabled={sheet.cols.length < 1}>Remove last round</button>
          <span className="hint">Type a path like “s a c t”, or click vertices in the graph. New rounds copy the column before. Back edges start at 0. Enter moves down a column.</span>
        </div>
      )}
    </div>
  );
}

function errorCls(e: SheetError | null) {
  return e?.cell === 'maxflow' ? 'err' : '';
}

// ---------------- Kruskal: edges in the order considered ----------------
export function KruskalSheet({ g, sheet, setSheet, focus, setFocus, diag, error }: {
  g: Graph; sheet: KSheet; setSheet: (s: KSheet) => void; focus: number; setFocus: (i: number) => void; diag: Diagnosis | null; error: SheetError | null;
}) {
  const firstStep = diag?.first?.step ?? null;
  const edges = g.edges.map((e) => ekey(e)).sort((a, b) => a.localeCompare(b));
  const upd = (i: number, f: Partial<KSheet['rows'][number]>) => setSheet({ rows: sheet.rows.map((r, j) => (j === i ? { ...r, ...f } : r)) });
  return (
    <div className="sheet-wrap">
      <table className="sheet kr">
        <caption className="sr-only">Kruskal: edges in the order you consider them</caption>
        <thead><tr><th scope="col" className="c-round">Step</th><th scope="col">Edge (weight)</th><th scope="col">Decision</th><th scope="col" className="c-margin"><span className="sr-only">Marking</span></th></tr></thead>
        <tbody>
          {sheet.rows.map((r, i) => {
            const step = i + 1;
            const fs = stepFindings(diag, step);
            return (
              <tr key={i} className={`${focus === i ? 'focus' : ''}${firstStep === step ? ' first' : ''}`} onClick={() => setFocus(i)} onFocus={() => setFocus(i)}>
                <th scope="row" className="c-round">{step}</th>
                <td className={`wide${cellClass(fs, r.edge, 'select')}${error?.row === i && error.cell === 'edge' ? ' err' : ''}`}>
                  <select value={r.edge} aria-label={`Step ${step}: edge`} onChange={(e) => upd(i, { edge: e.target.value })}>
                    <option value="">?</option>
                    {edges.map((k) => <option key={k} value={k}>{edgeLabel(k, g)}</option>)}
                  </select>
                </td>
                <td className={`${cellClass(fs, r.edge, 'relax')}${error?.row === i && error.cell === 'take' ? ' err' : ''}`}>
                  <select value={r.take} aria-label={`Step ${step}: add or skip`} onChange={(e) => upd(i, { take: e.target.value })}>
                    <option value="">?</option><option value="add">add</option><option value="skip">skip</option>
                  </select>
                </td>
                <td className="c-margin"><Margin diag={diag} step={step} firstStep={firstStep} /></td>
              </tr>
            );
          })}
          {diag && stepFindings(diag, sheet.rows.length + 1).length > 0 && (
            <tr className="stoprow"><th scope="row" className="c-round">end</th><td colSpan={2} /><td className="c-margin"><Margin diag={diag} step={sheet.rows.length + 1} firstStep={firstStep} /></td></tr>
          )}
        </tbody>
      </table>
      <div className="sheet-actions">
        <button type="button" className="secondary" onClick={() => { setSheet({ rows: [...sheet.rows, { edge: '', take: '' }] }); setFocus(sheet.rows.length); }}>+ Add step</button>
        <button type="button" className="quiet" disabled={sheet.rows.length <= 1} onClick={() => { setSheet({ rows: sheet.rows.slice(0, -1) }); setFocus(Math.min(focus, sheet.rows.length - 2)); }}>Remove last step</button>
        <span className="hint">List the edges in the order Kruskal considers them and say whether each is added. Stop when the tree has V − 1 edges.</span>
      </div>
    </div>
  );
}

// ---------------- DFS: discovery order ----------------
export function OrderSheet({ g, sheet, setSheet, focus, setFocus, diag, error }: {
  g: Graph; sheet: OSheet; setSheet: (s: OSheet) => void; focus: number; setFocus: (i: number) => void; diag: Diagnosis | null; error: SheetError | null;
}) {
  const firstStep = diag?.first?.step ?? null;
  const stopFs = stepFindings(diag, sheet.order.filter(Boolean).length + 1);
  return (
    <div className="sheet-wrap">
      <table className="sheet order">
        <caption className="sr-only">Depth-first search: discovery order</caption>
        <thead>
          <tr>
            <th scope="col" className="c-key">Order</th>
            <th scope="col">1</th>
            {sheet.order.map((_, i) => <th scope="col" key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}`}>{i + 2}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="c-key">Vertex</th>
            <td className="given">{g.source}</td>
            {sheet.order.map((v, i) => (
              <td key={i} className={`${focus === i ? 'focus' : ''}${firstStep === i + 1 ? ' first' : ''}${cellClass(stepFindings(diag, i + 1), v)}${error?.row === i ? ' err' : ''}`}>
                <select value={v} aria-label={`Position ${i + 2}`} data-g={`o:0:${i}`} onFocus={() => setFocus(i)}
                  onChange={(e) => setSheet({ order: sheet.order.map((x, j) => (j === i ? e.target.value : x)) })}>
                  <option value="">?</option>
                  {g.nodes.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </td>
            ))}
          </tr>
          {diag && (
            <tr className="marginrow">
              <th scope="row" className="c-key"><span className="sr-only">Marking</span></th><td />
              {sheet.order.map((_, i) => <td key={i} className="c-margin"><Margin diag={diag} step={i + 1} firstStep={firstStep} /></td>)}
            </tr>
          )}
        </tbody>
      </table>
      {diag && stopFs.length > 0 && <div className="stopline marked"><Margin diag={diag} step={sheet.order.filter(Boolean).length + 1} firstStep={firstStep} /></div>}
      <div className="sheet-actions">
        <span className="hint">Write the order in which DFS first visits each vertex. Take neighbours in alphabetical order. Click a vertex in the graph to fill the selected position.</span>
      </div>
    </div>
  );
}

// ---------------- arrays: sorting passes and heap steps ----------------
export function ArraySheet({ sheet, setSheet, focus, setFocus, diag, error, lens, initial, rowLabel }: {
  sheet: ASheet; setSheet: (s: ASheet) => void; focus: number; setFocus: (i: number) => void; diag: Diagnosis | null; error: SheetError | null;
  lens: number[]; initial: number[]; rowLabel: (i: number) => string;
}) {
  const firstStep = diag?.first?.step ?? null;
  const width = initial.length;
  const upd = (i: number, j: number, v: string) => setSheet({ rows: sheet.rows.map((r, k) => (k === i ? r.map((x, m) => (m === j ? v : x)) : r)) });
  const canAdd = sheet.rows.length < lens.length;
  const add = () => {
    const prev = sheet.rows[sheet.rows.length - 1] ?? initial.map(String);
    const len = lens[sheet.rows.length];
    setSheet({ rows: [...sheet.rows, prev.slice(0, len).concat(Array(Math.max(0, len - prev.length)).fill(''))] });
    setFocus(sheet.rows.length);
  };
  return (
    <div className="sheet-wrap">
      <table className="sheet arr">
        <caption className="sr-only">The array after each step</caption>
        <thead><tr><th scope="col" className="c-round">Step</th>{Array.from({ length: width }, (_, j) => <th scope="col" key={j}>[{j}]</th>)}<th scope="col" className="c-margin"><span className="sr-only">Marking</span></th></tr></thead>
        <tbody>
          <tr className="start"><th scope="row" className="c-round">start</th>{initial.map((x, j) => <td key={j} className="given">{x}</td>)}<td className="c-margin" /></tr>
          {sheet.rows.map((r, i) => {
            const step = i + 1;
            const fs = stepFindings(diag, step);
            return (
              <tr key={i} className={`${focus === i ? 'focus' : ''}${firstStep === step ? ' first' : ''}`} onClick={() => setFocus(i)}>
                <th scope="row" className="c-round" title={rowLabel(i)}>{rowLabel(i)}</th>
                {Array.from({ length: width }, (_, j) => (
                  <td key={j} className={`${j >= lens[i] ? 'gone' : ''}${cellClass(fs, String(j))}${error?.row === i && error.cell === String(j) ? ' err' : ''}`}>
                    {j < lens[i] ? (
                      <input value={r[j] ?? ''} inputMode="numeric" aria-label={`${rowLabel(i)}, position ${j}`} data-g={`a:${i}:${j}`}
                        onKeyDown={gridKeys('a', i, j)} onFocus={() => setFocus(i)} onChange={(e) => upd(i, j, e.target.value)} />
                    ) : '—'}
                  </td>
                ))}
                <td className="c-margin"><Margin diag={diag} step={step} firstStep={firstStep} /></td>
              </tr>
            );
          })}
          {diag && stepFindings(diag, sheet.rows.length + 1).length > 0 && (
            <tr className="stoprow"><th scope="row" className="c-round">end</th><td colSpan={width} /><td className="c-margin"><Margin diag={diag} step={sheet.rows.length + 1} firstStep={firstStep} /></td></tr>
          )}
        </tbody>
      </table>
      <div className="sheet-actions">
        <button type="button" className="secondary" onClick={add} disabled={!canAdd}>+ Add step</button>
        <button type="button" className="quiet" disabled={sheet.rows.length <= 1} onClick={() => { setSheet({ rows: sheet.rows.slice(0, -1) }); setFocus(Math.min(focus, sheet.rows.length - 2)); }}>Remove last step</button>
        <span className="hint">Each new step copies the row above; change what this step changes. Enter moves down, arrow keys move across.</span>
      </div>
    </div>
  );
}

// ---------------- hashing: slot per key ----------------
export function HashSheet({ keys, sheet, setSheet, focus, setFocus, diag, error }: {
  keys: number[]; sheet: HSheet; setSheet: (s: HSheet) => void; focus: number; setFocus: (i: number) => void; diag: Diagnosis | null; error: SheetError | null;
}) {
  const firstStep = diag?.first?.step ?? null;
  return (
    <div className="sheet-wrap">
      <table className="sheet hashs">
        <caption className="sr-only">Slot where each key is stored</caption>
        <thead><tr><th scope="col" className="c-round">Insert</th><th scope="col">Key</th><th scope="col">Slot</th><th scope="col" className="c-margin"><span className="sr-only">Marking</span></th></tr></thead>
        <tbody>
          {keys.map((k, i) => {
            const step = i + 1;
            const fs = stepFindings(diag, step);
            const v = sheet.slots[i];
            return (
              <tr key={i} className={`${focus === i ? 'focus' : ''}${firstStep === step ? ' first' : ''}`} onClick={() => setFocus(i)}>
                <th scope="row" className="c-round">{step}</th>
                <td className="given">{k}</td>
                <td className={`${cellClass(fs, v)}${error?.row === i ? ' err' : ''}`}>
                  <input value={v} inputMode="numeric" aria-label={`Slot for key ${k}`} data-g={`h:${i}:0`} onKeyDown={gridKeys('h', i, 0)} onFocus={() => setFocus(i)}
                    onChange={(e) => setSheet({ slots: sheet.slots.map((x, j) => (j === i ? e.target.value : x)) })} />
                </td>
                <td className="c-margin"><Margin diag={diag} step={step} firstStep={firstStep} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="sheet-actions"><span className="hint">Insert the keys in order and write the slot where each one ends up.</span></div>
    </div>
  );
}
