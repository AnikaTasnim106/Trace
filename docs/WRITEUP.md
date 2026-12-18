# TRACE — find the first wrong idea, not just the wrong answer

*Write-up for ConstructEd 2026.*

## Inspiration

In my data structures and algorithms courses, a big part of every exam is tracing an algorithm by hand: Dijkstra's distance table, the residual graph after each augmenting path, the array after each sorting pass, a heap after each sift-down, a hash table after each insert. When I got a trace wrong, I got a lower mark back, but rarely a reason. Asking a teaching assistant to diagnose every student's table is unrealistic, and the online checkers I tried only compare the final answer.

That misses the point of a trace. The trace *is* the method. A student can reach the right final answer with the wrong method, and a wrong answer on its own says nothing about which idea was wrong. ConstructEd asks us to "build beyond the right answer", and that's exactly the gap I wanted to close.

## The educational problem

- **Answer-only checking can't see method.** In my benchmark, 28.1% of traces made with a consistently wrong rule still ended with the correct final answer. For selection sort it was 100%: every wrong method I modelled still sorts the array. An answer key would have marked all of these right.
- **One early slip looks like total failure.** If step 2 is wrong, every later row differs from the answer key, even when the student applies the algorithm perfectly from step 3 on.
- **Students can't tell a slip from a misconception.** "I added wrong" and "I believe distance is the edge weight" need very different fixes, and a red cross treats them the same.
- **Feedback rarely checks that learning happened.** Even good explanations are usually followed by another random exercise, not one designed to expose the same mistake again.

Hand-tracing is taught in essentially every computer science degree worldwide, so this is an international problem. Research on algorithm misconceptions (Danielsiek, Paul & Vahrenhold, 2012; Seppälä, Malmi & Korhonen, 2006) shows these errors are systematic, not random. That's what makes automatic diagnosis possible.

## What TRACE does

TRACE covers the 12 algorithms students most often trace by hand:
- **Graphs:** Dijkstra, Prim, Kruskal, BFS, DFS, Edmonds-Karp max flow
- **Sorting:** insertion, selection, bubble
- **Heaps:** build-heap, extract-min
- **Hashing:** linear, quadratic and double probing

For any of them:

1. **Exam-style input.** Students fill the same tables they write in exams, with a picture beside them: a graph, an array, a heap drawn as a tree, a hash table. Clicking vertices fills in picks and paths.
2. **Error-carried-forward marking.** Every step is judged from the student's own previous step, not from the answer key. One early mistake is marked once, and later steps that follow from it correctly get a green ✓.
3. **Misconception diagnosis from a library of wrong rules.** Each known misconception is a working but slightly wrong version of the algorithm, 61 rules in total. Some examples:
   - "distance = edge weight", which is Prim's rule inside Dijkstra (and the mirror mistake inside Prim)
   - "never add back edges" in max flow
   - "skip an edge if both ends are already in the tree" in Kruskal
   - "at a dead end, jump to the next letter" in DFS
   - "doing a bubble-sort pass inside insertion sort", which is algorithm confusion
   - "build the heap from the root down"
   - "add i² to the previous probe" in quadratic probing

   TRACE names the rule that reproduces the student's step. It quotes the belief behind it ("The distance to a vertex is the weight of the edge that reaches it") and explains with the student's own numbers.
4. **Slips vs misconceptions.** A wrong number that no rule explains is reported as a slip, never forced into a misconception. When a step fits several rules, the other steps are used as evidence to decide between them.
5. **Discriminating check problems.** After a diagnosis, TRACE searches for a small input on which that specific wrong rule and the correct algorithm disagree within the first steps. Tracing it correctly marks the misconception "resolved" in the student's misconception map. Repeating it marks it "still showing up".
6. **A class view for teachers.** Students export their misconception map. A teacher loads the files and sees which wrong rules are most common, with a "teach these first" list.
7. **"Right answer, wrong method."** TRACE explicitly calls out traces whose final answer is correct but whose method is not.

Everything runs in the browser and is deterministic. No language model decides whether a step is right, so a correct step is never marked wrong and the tool works without an account or API key.

**Tracks:**
- primarily *Understand and Diagnose* (misconception classifier, misconception map, class view)
- *Explain and Explore* (a picture of every step, the missed augmenting path drawn on the graph)
- *Support and Empower* (check problems that confirm progress)

## How I built it

- **One engine, many algorithms (TypeScript).** A registry gives every algorithm the same interface: make a problem, solve it, run a wrong rule, mark a trace, find a check problem. Each algorithm only supplies its step function and its wrong rules. Marking, check problems, the misconception map and the class view then work for it unchanged.
- **Diagnosis.** The diagnoser rebuilds the student's state step by step, compares the correct step with every wrong rule applied to the same state, and classifies the differences.
- **Check-problem search.** Random small inputs are simulated under both the correct algorithm and the target rule. An input is accepted only if the rule changes the trace within three steps and is diagnosed back as that same rule.
- **Interface (React + Vite).** A graph-paper "exam script" look. Mistakes are circled in red pen, slips get a wavy underline, and margin notes are in handwriting so the feedback reads like a marked script.
- **Study mode** runs a study session (pre-test, feedback and a check problem, post-test, survey) and exports one JSON file per participant, plus a script that aggregates the files.
- **Tests.** 135 unit tests (`npm test`). They check that correct traces are never marked wrong for all 12 algorithms, that every rule is recognised, that check problems exist for every rule, and error carried forward.

## Evaluation

**1. Synthetic benchmark: does the marking engine find the right step and the right rule?**
I generated 11,465 traces from simulated students on random problems: correct students, students who follow one wrong rule throughout, and students who make one slip and then carry on correctly from their own numbers.

| | First wrong step found | Rule named (incl. ties) | Correct traces marked wrong | Slips kept as slips | Right answer, wrong method |
|---|---|---|---|---|---|
| Dijkstra | 100% | 100% | 0% | 97% | 39% |
| Prim | 100% | 100% | 0% | 84% | 13% |
| Kruskal | 100% | 100% | 0% | — | 45% |
| BFS | 100% | 100% | 0% | 100% | 47% |
| DFS | 100% | 95% | 0% | — | 0% |
| Max flow | 100% | 100% | 0% | 100% | 28% |
| Insertion / selection / bubble sort | 100% | 100% | 0% | 87–91% | 52% / 100% / 54% |
| Build-heap / extract-min | 100% | 100% | 0% | 100% | 5% / 0% |
| Hashing (linear / quadratic / double) | 100% | 100% | 0% | 97% / 91% / 75% | 0% |

- Some rules write identical numbers on some inputs. For example, queue order and label order coincide in Dijkstra, so TRACE reports both and its check problem separates them. Counting only a single unambiguous answer, the right rule is named in 55–100% of cases.
- A single random slip sometimes happens to match a wrong rule, most often in double hashing, where a wrong slot can equal what a wrong formula gives. Those are reported as "seen once", and a check problem settles them.
- *Limitation:* simulated students only make the mistakes I modelled. These numbers show the engine is correct; they don't show how many real student mistakes the library covers. That's what the planned study is for.

**2. Comparison with general chatbots.**
- I pasted the same 8 traces (Dijkstra and max flow), with known answers, into two chatbots, one attempt each.
- A paid Gemini model located and explained all 8.
- The free ChatGPT located 7 of 8. On the eighth it called a trace with a slip "correct". On one Dijkstra–Prim confusion it named the symptom ("E should be 2") instead of the misconception.
- TRACE got all 8, and it gives the same answer every time.
- So a careful prompt to a strong model *can* mark small traces. TRACE's value is that it does this for free, instantly, offline and consistently, never passes a wrong trace, and turns the diagnosis into a learning loop (check problems, misconception map, class view).
- Details: `docs/llm-baseline/RESULTS.md`.

**3. Planned study with students (not yet run).** Study mode is built and tested end to end, so a class can run it without extra setup. Each student does a 15-minute session: a pre-test trace, TRACE's feedback and a practice problem, a post-test on a new problem, then three survey questions. The app exports one JSON file per student and `npm run study` aggregates them. What it would measure:
- how many students reach the right answer with a wrong method on the pre-test;
- how many misconceptions seen in the pre-test are gone in the post-test;
- whether students say the feedback showed them where and why they went wrong.

I have not run this yet, so I make no claims about learning gains. The full protocol is in `docs/STUDY_PROTOCOL.md`.

## Related work

- Automatic assessment of algorithm simulation exercises goes back to TRAKLA2 (Malmi et al., 2004) and OpenDSA.
- Research at Aalto University has explored modelling misconceptions as alternative algorithms to give automatic advice in those exercises (Tilanterä, 2020).
- TRACE builds on that idea and adds:
  - marking from the student's own previous step
  - keeping slips apart from misconceptions
  - check problems generated for the specific wrong rule
  - a class view for teachers
  - exam-style tables across twelve algorithms in one free tool that runs anywhere

## Challenges

- **Fair marking after an error.** Comparing with the answer key punishes every later row. Re-deriving each step from the student's own previous step fixed that, but it meant every wrong rule had to work from arbitrary, even wrong, states.
- **Ambiguity.** Some wrong rules produce identical rows on some inputs. Rather than guess, TRACE accumulates evidence across steps, reports genuine ties honestly, and uses check problems to break them.
- **Making check problems actually discriminate.** A random practice problem often doesn't expose the mistake. The search only accepts inputs where the rule changes the trace early and is recognised back.
- **Scaling to many algorithms without losing quality.** A shared registry, plus tests that run every rule of every algorithm, made it possible to go from 2 to 12 algorithms while keeping 0 false alarms on correct traces.

## What's next

- More algorithms: Bellman-Ford, topological sort, AVL rotations, quicksort partitioning.
- Connecting the class view to an LMS (Moodle, Canvas) so maps arrive without manual export.
- Growing the rule library from real student traces collected in classroom studies.
- Photo input for paper traces, with a confirmation step so recognition errors never become marking errors.

## References

- Brown, J. S., & Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. *Cognitive Science, 2*(2), 155–192.
- Brown, J. S., & VanLehn, K. (1980). Repair theory: A generative theory of bugs in procedural skills. *Cognitive Science, 4*(4), 379–426.
- Malmi, L., Karavirta, V., Korhonen, A., et al. (2004). Visual algorithm simulation exercise system with automatic assessment: TRAKLA2. *Informatics in Education, 3*(2), 267–288.
- Seppälä, O., Malmi, L., & Korhonen, A. (2006). Observations on student misconceptions: A case study of the Build-Heap algorithm. *Computer Science Education, 16*(3), 241–255.
- Danielsiek, H., Paul, W., & Vahrenhold, J. (2012). Detecting and understanding students' misconceptions related to algorithms and data structures. *Proc. SIGCSE 2012*, 21–26.
- Tilanterä, A. (2020). *Towards Automatic Advice in Visual Algorithm Simulation*. Master's thesis, Aalto University.

*AI disclosure: I used AI coding assistants to help write code and drafts. The design, the misconception library and the evaluation were reviewed by me.*
