# Demo video script (about 2.5 minutes)

**0:00 – Problem (20 s).** Show the algorithm menu.
"In every algorithms course, we trace algorithms by hand: graphs, sorts, heaps, hash tables. When a trace is wrong, we get a mark, not a reason. And when the final answer is right, nobody checks the method."

**0:20 – Leo (25 s).** Click *Leo*.
"Leo's insertion sort ends perfectly sorted. TRACE says: right answer, wrong method. Every pass he wrote is a bubble-sort pass. He's mixing up two algorithms, and an answer key would never notice."

**0:45 – Tomás (30 s).** Click *Tomás*.
"Tomás wrote 1 for E in Dijkstra. TRACE recognises the rule behind it: he's using the edge weight, which is Prim's rule. It quotes the belief, explains it with his own numbers, and keeps his round-4 arithmetic slip separate."
Click *Test it on a check problem*.
"TRACE builds a new graph where Prim's rule and Dijkstra disagree in the first rounds. If he traces it correctly, the misconception is marked resolved."

**1:15 – Sam and Noor (25 s).** Click *Sam*, then *Noor*.
"Sam's max-flow rounds are all correct, but he stopped early. TRACE draws the augmenting path still left, which uses a back edge. Noor's quadratic probing is fine until a collision. Then she adds i² to the previous probe instead of to the home slot."

**1:40 – Teachers (15 s).** Open *For teachers*, click *Show a sample class*.
"Students export their misconception map. A teacher loads the files and sees which wrong rules to teach first."

**1:55 – How and how well (25 s).** Open *How it works*.
"61 wrong rules across 12 algorithms, each an executable wrong version of the algorithm, an idea from the BUGGY research tradition. Every step is judged from the student's own previous step. On 11,465 simulated traces, TRACE found the first wrong step every time, with zero false alarms on correct traces. [Pilot: …]"

**2:20 – Close (10 s).**
"TRACE: find the first wrong idea, not just the wrong answer."

Recording tips: browser at 100% zoom, move the mouse slowly, narrate in your own words.
