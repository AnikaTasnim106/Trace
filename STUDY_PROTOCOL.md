# Pilot study protocol (about 15 minutes per participant)

**Who:** 8–12 students who have studied the algorithm you pick (for example, classmates after the DSA course). Get their verbal consent and tell them that only anonymous session files are collected.

**Setup:** open the deployed app, add `#study` to the URL (or use the footer link "Open study mode"). Give each person a code such as P01, P02… Don't help during parts 1 and 3.

**Session (the app guides each step):**
1. **Part 1, pre-test.** Trace a fixed graph without feedback.
2. **Part 2, feedback.** Read TRACE's diagnosis. If it names a misconception, do the check problem it builds (the same seed is used for everyone).
3. **Part 3, post-test.** Trace a different fixed graph without feedback.
4. **Survey.** Three 1–5 questions and an optional comment.
5. **Download** the session file and collect it (by email or shared folder).

Choose the algorithm on the start screen. Dijkstra, max flow, insertion sort and quadratic hashing work well for a pilot. Use the same algorithm for everyone in one group so the results can be compared.

**Analysis:** put all files in one folder, then run

```bash
npm run study -- path/to/folder
```

It prints: the correct-method rate before and after, how many had the right answer with the wrong method, how many pre-test misconceptions were gone in the post-test, check problems passed, survey means, and which misconceptions appeared.

**Report honestly:** a small pilot with classmates is not a controlled experiment. Say N, say that the post-test graph is different from the pre-test graph, and quote one or two comments, including critical ones.
