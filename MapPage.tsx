import { CATALOG, entry, ruleAlgo, ruleHasProbe } from '../engine/catalog';
import { mapRows, type MapState } from '../state/store';

const STATUS: Record<string, string> = {
  open: 'Seen, not checked yet',
  still: 'Still showing up',
  resolved: 'Passed a practice problem',
};

export function MapPage({ map, updateMap, onPractice }: { map: MapState; updateMap: (m: MapState) => void; onPractice: () => void }) {
  const rows = mapRows(map);
  const total = Object.values(CATALOG).filter((e) => e.kind === 'concept').length;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ app: 'TRACE', exported: new Date().toISOString(), ...map }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'trace-misconceptions.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="page map">
      <h1>My misconceptions</h1>
      <p className="lede">
        Every wrong rule TRACE has spotted in your traces on this device. A wrong idea counts as gone only after you trace a practice problem built to catch it,
        without repeating it. TRACE knows {total} wrong rules across 12 algorithms.
      </p>
      {!rows.length ? (
        <div className="empty">
          <p>Nothing here yet. Check a trace and any wrong rule TRACE finds will be listed here.</p>
          <button className="primary" onClick={onPractice}>Start a trace</button>
        </div>
      ) : (
        <table className="maptable">
          <thead>
            <tr><th scope="col">Wrong rule</th><th scope="col">Algorithm</th><th scope="col">Times seen</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const e = entry(r.code);
              return (
                <tr key={r.code} className={`st-${r.status}`}>
                  <th scope="row">
                    <span className="rule">{e.title}</span>
                    {e.belief && <span className="belief-small">{e.belief}</span>}
                  </th>
                  <td>{ruleAlgo(r.code)}</td>
                  <td>{r.seen || '—'}</td>
                  <td><span className={`status ${r.status}`}>{STATUS[r.status]}</span>{r.status !== 'resolved' && !ruleHasProbe(r.code) && <span className="minor"> (no practice problem for this one yet)</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="map-actions">
        <button className="quiet" onClick={exportJson} disabled={!map.events.length}>Download as JSON</button>
        <button className="quiet" onClick={() => { if (window.confirm('Clear your misconception map on this device?')) updateMap({ events: [], checks: 0 }); }} disabled={!map.events.length}>Clear map</button>
      </div>
    </section>
  );
}
