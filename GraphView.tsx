import type { Graph } from '../engine/graph';

export type GraphMarks = {
  done?: string[];
  pick?: string | null;
  tags?: Record<string, string>; // small label under a node (tentative distance)
  pathKeys?: string[]; // "u>v" keys to draw as the augmenting path
  edgeText?: Record<string, string>; // override edge label, keyed by "u>v" of the original edge
  flaggedNodes?: string[];
  flaggedKeys?: string[];
};

const W = 560, H = 340, PADX = 50, PADY = 54, R = 19;

export function GraphView({ g, marks = {}, onNode, label }: { g: Graph; marks?: GraphMarks; onNode?: (v: string) => void; label: string }) {
  const xs = g.nodes.map((v) => g.pos[v].x), ys = g.nodes.map((v) => g.pos[v].y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const P = (v: string) => ({
    x: PADX + ((g.pos[v].x - minX) / (maxX - minX || 1)) * (W - 2 * PADX),
    y: PADY + ((g.pos[v].y - minY) / (maxY - minY || 1)) * (H - 2 * PADY),
  });
  // put each node's tag in the direction with the most room between its edges
  const tagPos = (v: string) => {
    const p = P(v);
    const angs = g.edges.filter((e) => e.u === v || e.v === v).map((e) => {
      const q = P(e.u === v ? e.v : e.u);
      return Math.atan2(q.y - p.y, q.x - p.x);
    });
    const cands = [90, 135, 45, 180, 0, -135, -45, -90].map((d) => (d * Math.PI) / 180);
    let best = cands[0], bestGap = -1;
    for (const c of cands) {
      const gap = Math.min(...angs.map((a) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)))), Math.PI);
      if (gap > bestGap + 0.2) { best = c; bestGap = gap; }
    }
    const r = R + 13;
    return { x: p.x + Math.cos(best) * r, y: p.y + Math.sin(best) * r + 5 };
  };
  const done = new Set(marks.done ?? []);
  const path = new Set(marks.pathKeys ?? []);
  const flaggedN = new Set(marks.flaggedNodes ?? []);
  const flaggedK = new Set(marks.flaggedKeys ?? []);

  return (
    <svg className="graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead" />
        </marker>
        <marker id="arr-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead hot" />
        </marker>
        <marker id="arr-flag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead flag" />
        </marker>
      </defs>
      {g.edges.map((e) => {
        const a = P(e.u), b = P(e.v);
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        const ux = dx / len, uy = dy / len;
        const x1 = a.x + ux * R, y1 = a.y + uy * R, x2 = b.x - ux * (R + (g.directed ? 3 : 0)), y2 = b.y - uy * (R + (g.directed ? 3 : 0));
        const k = `${e.u}>${e.v}`, kr = `${e.v}>${e.u}`;
        const hot = path.has(k) || path.has(kr) || (!g.directed && path.has(kr));
        const backHot = path.has(kr) && g.directed;
        const flag = flaggedK.has(k) || flaggedK.has(kr);
        let nx = -uy, ny = ux;
        if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; } // label above the line
        const mx = (a.x + b.x) / 2 + nx * 13, my = (a.y + b.y) / 2 + ny * 13;
        const txt = marks.edgeText?.[k] ?? (g.unweighted ? '' : String(e.w));
        const cls = `edge${hot ? ' hot' : ''}${backHot ? ' back' : ''}${flag ? ' flag' : ''}`;
        return (
          <g key={k} className={cls}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={g.directed ? `url(#${flag ? 'arr-flag' : hot ? 'arr-hot' : 'arr'})` : undefined} />
            <text x={mx} y={my} className="w" textAnchor="middle" dominantBaseline="middle">{txt}</text>
          </g>
        );
      })}
      {g.nodes.map((v) => {
        const p = P(v);
        const cls = `node${done.has(v) ? ' done' : ''}${marks.pick === v ? ' pick' : ''}${flaggedN.has(v) ? ' flag' : ''}${onNode ? ' clickable' : ''}`;
        return (
          <g key={v} className={cls} onClick={onNode ? () => onNode(v) : undefined}
            role={onNode ? 'button' : undefined} tabIndex={onNode ? 0 : undefined}
            aria-label={onNode ? `Vertex ${v}` : undefined}
            onKeyDown={onNode ? (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onNode(v); } } : undefined}>
            <circle cx={p.x} cy={p.y} r={R} />
            <text x={p.x} y={p.y + 1} textAnchor="middle" dominantBaseline="middle" className="lbl">{v}</text>
            {marks.tags?.[v] !== undefined && (
              <text {...tagPos(v)} textAnchor="middle" className="tag">{marks.tags[v]}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
