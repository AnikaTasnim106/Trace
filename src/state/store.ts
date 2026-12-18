// The learner's misconception map, kept in this browser only.

export type MapEvent = { code: string; at: number; problem: string; kind: 'seen' | 'checked-clear' | 'checked-still' };
export type MapState = { events: MapEvent[]; checks: number };

const KEY = 'trace.map.v1';

export function loadMap(): MapState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as MapState;
  } catch { /* storage unavailable */ }
  return { events: [], checks: 0 };
}

export function saveMap(m: MapState) {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

export type Status = 'resolved' | 'open' | 'still';
export type MapRow = { code: string; seen: number; last: number; status: Status; checks: number };

export function mapRows(m: MapState): MapRow[] {
  const by = new Map<string, MapRow>();
  for (const e of m.events.slice().sort((a, b) => a.at - b.at)) {
    const r = by.get(e.code) ?? { code: e.code, seen: 0, last: 0, status: 'open' as Status, checks: 0 };
    r.last = e.at;
    if (e.kind === 'seen') { r.seen++; r.status = 'open'; }
    if (e.kind === 'checked-clear') { r.checks++; r.status = 'resolved'; }
    if (e.kind === 'checked-still') { r.checks++; r.seen++; r.status = 'still'; }
    by.set(e.code, r);
  }
  return [...by.values()].sort((a, b) => (a.status === 'resolved' ? 1 : 0) - (b.status === 'resolved' ? 1 : 0) || b.last - a.last);
}
