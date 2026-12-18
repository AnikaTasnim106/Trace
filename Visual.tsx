// Pictures for the non-graph algorithms: an array strip, a heap tree, a hash table.
import type { HashSpec } from '../engine/hashing';

export function ArrayStrip({ values, prev, flagged = [], label }: { values: (number | string)[]; prev?: (number | string)[]; flagged?: string[]; label: string }) {
  return (
    <div className="strip" role="img" aria-label={label}>
      {values.map((v, i) => {
        const changed = prev && prev[i] !== undefined && String(prev[i]) !== String(v);
        return (
          <div key={i} className={`cell${changed ? ' changed' : ''}${flagged.includes(String(i)) ? ' flag' : ''}`}>
            <span className="v">{v === '' ? '·' : v}</span>
            <span className="i">{i}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Binary heap drawn as a tree from its array. */
export function HeapTree({ values, flagged = [], label }: { values: (number | string)[]; flagged?: string[]; label: string }) {
  const n = values.length;
  const depth = Math.max(1, Math.floor(Math.log2(Math.max(1, n))) + 1);
  const W = 520, H = 60 + depth * 64, R = 18;
  const pos = (i: number) => {
    const d = Math.floor(Math.log2(i + 1));
    const first = 2 ** d - 1;
    const k = i - first;
    const slots = 2 ** d;
    return { x: ((k + 0.5) / slots) * W, y: 34 + d * 64 };
  };
  return (
    <svg className="heaptree" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {values.map((_, i) => {
        if (i === 0) return null;
        const a = pos(Math.floor((i - 1) / 2)), b = pos(i);
        return <line key={`l${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="tl" />;
      })}
      {values.map((v, i) => {
        const p = pos(i);
        return (
          <g key={i} className={`tn${flagged.includes(String(i)) ? ' flag' : ''}`}>
            <circle cx={p.x} cy={p.y} r={R} />
            <text x={p.x} y={p.y + 1} textAnchor="middle" dominantBaseline="middle">{v}</text>
            <text x={p.x + R + 4} y={p.y - R + 4} className="ti">{i}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Hash table after the keys the student has placed before the selected one (no hints about the next key). */
export function HashTable({ spec, slots, upto, flagged = [] }: { spec: HashSpec; slots: string[]; upto: number; flagged?: string[] }) {
  const table: (number | null)[] = Array(spec.m).fill(null);
  for (let i = 0; i < upto; i++) {
    const s = parseInt(slots[i], 10);
    if (!Number.isNaN(s) && s >= 0 && s < spec.m) table[s] = spec.keys[i];
  }
  return (
    <div className="strip hash" role="img" aria-label={`Hash table with ${spec.m} slots`} style={{ gridTemplateColumns: `repeat(${spec.m}, minmax(0, 1fr))` }}>
      {table.map((v, i) => (
        <div key={i} className={`cell${v !== null ? ' full' : ''}${flagged.includes(String(i)) ? ' flag' : ''}`}>
          <span className="v">{v ?? '·'}</span>
          <span className="i">{i}</span>
        </div>
      ))}
    </div>
  );
}
