// Summarise pilot-study session files: npx tsx scripts/aggregate_study.ts path/to/folder
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'study-results';
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
type B = { processCorrect: boolean; finalCorrect: boolean; misconceptions: string[]; slips: number; ms: number } | null;
const S = files.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { participant: string; algo: string; pre: B; post: B; probe: { target: string; result: B } | null; likert: number[] });
const pct = (a: number, n: number) => (n ? `${Math.round((100 * a) / n)}%` : '—');
const n = S.length;
const preProc = S.filter((s) => s.pre?.processCorrect).length;
const postProc = S.filter((s) => s.post?.processCorrect).length;
const preFinal = S.filter((s) => s.pre?.finalCorrect).length;
const rightWrong = S.filter((s) => s.pre?.finalCorrect && !s.pre?.processCorrect).length;
const withMisc = S.filter((s) => s.pre?.misconceptions.length);
const gone = withMisc.filter((s) => s.pre!.misconceptions.every((m) => !s.post?.misconceptions.includes(m))).length;
const probes = S.filter((s) => s.probe?.result);
const probeClear = probes.filter((s) => !s.probe!.result!.misconceptions.includes(s.probe!.target)).length;
const mean = (i: number) => (n ? (S.reduce((a, s) => a + (s.likert[i] ?? 0), 0) / n).toFixed(2) : '—');
console.log(`Participants: ${n}`);
console.log(`Pre-test: correct method ${pct(preProc, n)}, correct final answer ${pct(preFinal, n)}, right answer with wrong method ${rightWrong}`);
console.log(`Post-test: correct method ${pct(postProc, n)}`);
console.log(`Students with a misconception in the pre-test: ${withMisc.length}; misconception absent in post-test: ${gone} (${pct(gone, withMisc.length)})`);
console.log(`Check problems passed first time: ${probeClear}/${probes.length}`);
console.log(`Likert means (1-5): located my error ${mean(0)}, understood why ${mean(1)}, would use to practise ${mean(2)}`);
const counts: Record<string, number> = {};
for (const s of S) for (const m of s.pre?.misconceptions ?? []) counts[m] = (counts[m] ?? 0) + 1;
console.log('Misconceptions seen in pre-tests:', counts);
