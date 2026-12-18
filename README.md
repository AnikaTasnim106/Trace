# TRACE

**Find the first wrong idea in an algorithm trace, not just the wrong answer.**

TRACE is a web app for students learning data structures and algorithms. You trace an algorithm the way you would in an exam: a Dijkstra table, a residual graph, the array after each sorting pass, a heap after each sift-down, a hash table after each insert. TRACE then:

1. **Marks every step from your own previous step** (error carried forward), so one early mistake is counted once.
2. **Names the wrong rule you seem to be following.** Examples are "distance = edge weight" (Prim's rule inside Dijkstra), "never add back edges", "a bubble-sort pass inside insertion sort" and "add i² to the previous probe". It does this by comparing your step with 61 executable wrong versions of the algorithms.
3. **Tells slips from misconceptions**, so an arithmetic slip is not reported as a misunderstanding.
4. **Builds a check problem**: a small input on which your specific wrong rule and the correct algorithm disagree early. Trace it correctly and the misconception is marked as resolved in your misconception map.

**12 algorithms:**
- Graphs: Dijkstra, Prim, Kruskal, BFS, DFS, Edmonds-Karp max flow
- Sorting: insertion, selection, bubble
- Heaps: build-heap, extract-min
- Hashing: linear, quadratic and double probing

All marking is deterministic and runs in the browser. There is no server, no account and no language model deciding whether a step is right.

## Try it

- Open the app and click an example student (Maya, Tomás, Sam, Priya, Leo, Noor) to see a marked trace in one click.
- Or pick an algorithm, fill in the table and press **Check my trace**.
- **For teachers** (`#class`) combines students' exported misconception maps into a class picture, with a "teach these first" list.
- **How it works** (`#about`) explains the method, lists every rule, and shows the benchmark.
- **Study mode** (`#study`) runs a 15-minute pre-test / feedback / post-test session and exports a JSON file per participant.

## Run locally

```bash
npm install
npm run dev        # development server
npm test           # 135 unit tests for the marking engine
npm run build      # static site in dist/
npm run bench      # regenerate the benchmark (src/state/bench_all.json)
npm run study -- path/to/session-files   # summarise study-mode files
```

## Deploy

The repository includes a GitHub Actions workflow (`.github/workflows/deploy.yml`). Push to `main`, then in the repository settings set **Pages → Source** to **GitHub Actions**. The site is static and uses relative paths, so it also works on any static host.

## How it is built

```
src/engine/registry.ts   one interface for all 12 algorithms: make a problem, solve, run a wrong rule,
                         mark a trace, find a check problem
src/engine/dijkstra.ts   pick-and-update tables (Dijkstra, Prim, BFS) with their wrong rules
src/engine/flow.ts       Edmonds-Karp residual graphs
src/engine/kruskal.ts, dfs.ts, sorting.ts, heap.ts, hashing.ts
src/engine/catalog.ts    every rule: name, the belief it reflects, an explanation built from the student's numbers
src/ui/                  graph, array, heap-tree and hash-table views, the trace tables, report, map, class, about, study pages
scripts/                 benchmark, study aggregation, chatbot-baseline case builder
docs/                    write-up, study protocol, demo script, chatbot baseline results
```

Adding an algorithm means writing its step function and its list of wrong rules. Marking, check problems, the misconception map and the class view then work for it unchanged.

## Benchmark (synthetic)

11,465 traces from simulated students on random problems:
- On all 12 algorithms, TRACE found the first wrong step in 100% of wrong-rule traces and marked 0% of correct traces wrong.
- The right rule was named in 100% of wrong-rule traces (95% for DFS), counting ties where two rules write identical numbers.
- Single slips were kept as slips in 75–100% of cases, depending on the algorithm.
- 28.1% of wrong-rule traces still ended with the correct final answer (100% for selection sort), so answer-only checking would have passed them.

These numbers measure the marking engine against the mistakes it models. They do not measure coverage of real students' mistakes; see `docs/STUDY_PROTOCOL.md` for the planned study with real students. Full table: the app's *How it works* page.

## Related work and references

Automatic assessment of algorithm simulation exercises goes back to TRAKLA2 (Malmi et al., 2004), and Aalto University has explored modelling misconceptions as alternative algorithms (Tilanterä, 2020). TRACE adds error-carried-forward marking, slip/misconception separation, generated check problems, a class view, and exam-style tables across twelve algorithms in one free tool.

- Brown, J. S., & Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. *Cognitive Science, 2*(2), 155–192.
- Brown, J. S., & VanLehn, K. (1980). Repair theory: A generative theory of bugs in procedural skills. *Cognitive Science, 4*(4), 379–426.
- Malmi, L., Karavirta, V., Korhonen, A., et al. (2004). Visual algorithm simulation exercise system with automatic assessment: TRAKLA2. *Informatics in Education, 3*(2), 267–288.
- Seppälä, O., Malmi, L., & Korhonen, A. (2006). Observations on student misconceptions: A case study of the Build-Heap algorithm. *Computer Science Education, 16*(3), 241–255.
- Danielsiek, H., Paul, W., & Vahrenhold, J. (2012). Detecting and understanding students' misconceptions related to algorithms and data structures. *Proc. SIGCSE 2012*, 21–26.
- Tilanterä, A. (2020). *Towards Automatic Advice in Visual Algorithm Simulation*. Master's thesis, Aalto University.

## License

MIT
