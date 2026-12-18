import bench from '../state/bench_all.json';
import { CATALOG, ruleAlgo } from '../engine/catalog';

type Row = (typeof bench.rows)[number];

export function AboutPage() {
  const rules = Object.entries(CATALOG).filter(([, e]) => e.kind === 'concept');
  const groups = new Map<string, [string, (typeof CATALOG)[string]][]>();
  for (const [code, e] of rules) {
    const k = ruleAlgo(code);
    groups.set(k, [...(groups.get(k) ?? []), [code, e]]);
  }
  const sel = bench.rows.find((r: Row) => r.name === 'Selection sort');
  return (
    <section className="page about">
      <h1>How TRACE works</h1>
      <p className="lede">
        Most automatic checking looks at the final answer. But a student can reach the right answer with the wrong method, and a wrong answer says nothing
        about where the thinking went off course. TRACE marks the process, the way a careful teaching assistant would.
      </p>

      <h2>The problem it addresses</h2>
      <p>
        Tracing an algorithm by hand is a standard exam task in data structures and algorithms courses worldwide: a Dijkstra table, a residual graph, the array
        after each sorting pass, a heap after each sift, a hash table after each insert. Students get back a mark, rarely a reason. Teaching assistants cannot
        write a personal diagnosis on hundreds of traces, and answer-only autograders cannot see method at all. In our benchmark, <strong>{bench.rightAnswerWrongMethod}%</strong> of
        traces made with a consistently wrong rule still ended with the correct final answer. For selection sort it was {sel?.rightAnswerWrongMethod}%:
        every wrong method we modelled still sorts the array.
      </p>

      <h2>Four ideas behind the marking</h2>
      <ol className="ideas">
        <li>
          <strong>A library of wrong rules.</strong> Each known misconception is written as a working, slightly wrong version of the algorithm. Examples are
          “distance = edge weight” (Prim’s rule inside Dijkstra), “add i² to the previous probe”, and “a selection-sort pass inside insertion sort”. A
          student’s step is compared with what every wrong version would have written. This follows the BUGGY tradition of modelling systematic errors as
          executable variants of a procedure (Brown &amp; Burton, 1978), later used to study misconceptions in algorithm simulation exercises
          (Seppälä, Malmi &amp; Korhonen, 2006; Tilanterä, 2020).
        </li>
        <li>
          <strong>Error carried forward.</strong> Every step is judged from the student’s own previous step, not from the answer key. One early mistake is
          marked once, and the steps that follow it correctly are shown as correct.
        </li>
        <li>
          <strong>Slips are not misconceptions.</strong> A wrong number that no wrong rule explains is reported as a slip, such as a mis-added distance or a
          miscopied cell. When a step fits several wrong rules, the other steps are used as evidence to decide between them.
        </li>
        <li>
          <strong>Check problems that discriminate.</strong> After a diagnosis, TRACE searches for a small problem on which that specific wrong rule and the
          correct algorithm disagree within the first steps. Tracing it correctly is what marks the misconception as resolved.
        </li>
      </ol>
      <p>
        All marking is deterministic and runs in the browser. No language model decides whether a step is right, so TRACE never marks a correct step wrong
        and needs no account or internet connection once loaded. Adding an algorithm means writing its step function and its list of wrong rules. The
        marking, check problems, misconception map and class view then work for it unchanged.
      </p>

      <h2>What it recognises</h2>
      <p>{rules.length} wrong rules across 12 algorithms:</p>
      <div className="rulegroups">
        {[...groups.entries()].map(([algo, list]) => (
          <div key={algo} className="rulegroup">
            <h3>{algo}</h3>
            <ul className="rulelist">
              {list.map(([code, e]) => (
                <li key={code}><strong>{e.title}</strong>{e.belief ? <> — <span className="belief-inline">{e.belief}</span></> : null}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h2>Benchmark</h2>
      <p>
        We generated {bench.totalTraces.toLocaleString()} traces from simulated students on random problems: correct students, students who follow one wrong
        rule throughout, and students who make one slip and then carry on correctly from their own numbers. Because each simulated student follows a known
        rule, we know exactly which step goes wrong and why.
      </p>
      <div className="sheet-wrap">
        <table className="maptable bench">
          <thead>
            <tr>
              <th scope="col">Algorithm</th>
              <th scope="col">Wrong-rule traces</th>
              <th scope="col">First wrong step found</th>
              <th scope="col">Rule named</th>
              <th scope="col">Correct traces marked wrong</th>
              <th scope="col">Slips kept as slips</th>
              <th scope="col">Right answer, wrong method</th>
            </tr>
          </thead>
          <tbody>
            {bench.rows.map((r: Row) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.bugTraces}</td>
                <td>{r.located}%</td>
                <td>{r.named}%</td>
                <td>{r.cleanFalse}%</td>
                <td>{r.slipAsSlip === null ? '—' : `${r.slipAsSlip}%`}</td>
                <td>{r.rightAnswerWrongMethod}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="minor">
        “Rule named” counts the right rule among the rules that fit that step. Some rules write identical numbers on some inputs, for example queue order
        and label order in Dijkstra. TRACE then reports both, and its check problem tells them apart. “Slips kept as slips”: a single random slip sometimes
        happens to match a wrong rule, most often in double hashing where a wrong slot can equal what a wrong formula gives. Those are reported as seen once,
        and a check problem settles them.
      </p>
      <p className="minor">
        Limits: simulated students make only the mistakes we modelled, so these numbers show the marking engine is correct; they do not measure how many
        real students’ mistakes the library covers. A mistake outside the library is reported as a slip, never forced into a misconception.
      </p>

      <h2>Compared with asking a chatbot</h2>
      <p>
        The same eight traces were pasted into two general chatbots, once each. A strong paid model marked all eight correctly. A free model missed a slip
        and called that trace correct, and described one Dijkstra–Prim mix-up by its symptom instead of the idea behind it. A good prompt to a strong
        model can mark small traces. TRACE does it the same way every time, for free and offline, and never passes a wrong trace. It also turns each
        diagnosis into practice: a check problem, a misconception map, and a class view for teachers.
      </p>

      <h2>Related work</h2>
      <p>
        Visual algorithm simulation systems such as TRAKLA2 and OpenDSA have graded students’ simulation steps automatically for years, and research at
        Aalto University has explored modelling misconceptions as alternative algorithms to give automatic advice in those exercises (Tilanterä, 2020; 2023).
        TRACE builds on that idea. Its additions are marking from the student’s own previous step, keeping slips apart from misconceptions, check problems
        generated for the specific wrong rule, a teacher’s class view, and exam-style tables across twelve algorithms in one free tool.
      </p>

      <h2>References</h2>
      <ul className="refs">
        <li>Brown, J. S., &amp; Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. <em>Cognitive Science, 2</em>(2), 155–192.</li>
        <li>Brown, J. S., &amp; VanLehn, K. (1980). Repair theory: A generative theory of bugs in procedural skills. <em>Cognitive Science, 4</em>(4), 379–426.</li>
        <li>Malmi, L., Karavirta, V., Korhonen, A., et al. (2004). Visual algorithm simulation exercise system with automatic assessment: TRAKLA2. <em>Informatics in Education, 3</em>(2), 267–288.</li>
        <li>Seppälä, O., Malmi, L., &amp; Korhonen, A. (2006). Observations on student misconceptions: A case study of the Build-Heap algorithm. <em>Computer Science Education, 16</em>(3), 241–255.</li>
        <li>Danielsiek, H., Paul, W., &amp; Vahrenhold, J. (2012). Detecting and understanding students’ misconceptions related to algorithms and data structures. <em>Proc. SIGCSE 2012</em>, 21–26.</li>
        <li>Tilanterä, A. (2020). <em>Towards Automatic Advice in Visual Algorithm Simulation</em>. Master’s thesis, Aalto University.</li>
        <li>Tilanterä, A. (2023). Automatic, suggestive feedback in algorithm visualisation exercises. <em>PPIG 2023 Doctoral Consortium</em>.</li>
      </ul>
    </section>
  );
}
