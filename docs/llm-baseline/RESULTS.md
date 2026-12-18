# Chatbot baseline (15 December 2026)

The same 8 traces (`llm_prompt.txt`, answer key in `llm_truth.json`) were pasted, unchanged, into two general chatbots. Each got one attempt in a new chat.

| Case | Truth | ChatGPT (free tier) | Gemini (paid, "high" mode) | TRACE |
|---|---|---|---|---|
| 1 Dijkstra, label/queue order, right final answer | round 2, selection not by minimum | round 2 ✓, "selected B instead of minimum" ✓ | round 2 ✓, alphabetical instead of minimum ✓ | round 2 ✓, named ✓ |
| 2 Dijkstra, distance = edge weight (Prim) | round 2, Prim confusion | round 2 ✓, "E should be 2, not 1" (symptom, no rule named) | round 2 ✓, edge weight instead of cumulative ✓ | round 2 ✓, named ✓ |
| 3 Dijkstra, correct | correct | correct ✓ | correct ✓ | correct ✓ |
| 4 Dijkstra, keeps first distance | round 4 | round 4 ✓, "failed to relax F" | round 4 ✓, "failed to relax F" | round 4 ✓, named ✓ |
| 5 Dijkstra, slip: changed non-neighbour | round 3, slip | **"correct"** ✗ | round 3 ✓, non-adjacent update ✓ | round 3 ✓, slip ✓ |
| 6 Flow, no back edges | round 1 | round 1 ✓ ✓ | round 1 ✓ ✓ | round 1 ✓ ✓ |
| 7 Flow, stopped with back-edge path left | stop | stop ✓ ✓ | stop ✓ ✓ (gave the path) | stop ✓ ✓ (draws the path) |
| 8 Flow, bottleneck from original capacity | round 2 | round 2 ✓ ✓ | round 2 ✓ ✓ | round 2 ✓ ✓ |

**Summary.** A strong paid model located and explained all 8. The free model located 7 of 8, called a wrong trace "correct" once, and named the symptom rather than the misconception once.

**What this means for TRACE.** A careful prompt to a top model can mark small traces well, so TRACE's case is not "chatbots can't do this". It's this:
- the same trace always gets the same marking, and it never calls a wrong trace correct;
- marking is free, instant and offline, with no account, API key or data leaving the device;
- feedback uses the student's own numbers and a fixed, reviewed explanation for each rule;
- diagnosis feeds a learning loop: check problems built to expose the specific rule, a misconception map, and a class view for teachers.

This is one attempt per model on 8 cases. It isn't a statistical comparison.
