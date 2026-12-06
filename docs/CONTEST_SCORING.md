# Contest scoring

This checkpoint preserves the repository's existing points-based system.

For a solved problem with base points B, counted wrong attempts W and per-attempt deduction D, awarded points are max(0.3B, B-WD), rounded to two decimals. A participant receives each problem's score once, using the first verified Accepted submission.

Rank order is total score descending, finish time ascending, earliest last acceptance and username. Finish time uses the latest solved-problem elapsed time plus configured wrong-attempt penalty seconds. This is the original points formula and is not ICPC scoring.

Only verified contest submissions enter the calculation. Infrastructure failures never create contest score records. Server-recorded admission time determines contest eligibility, even when judging finishes later. Start is inclusive and end is exclusive.

Upcoming contest contents are withheld from student contest details and the general problem feed. Ranked submissions require registration and problem membership. Contest-linked problems cannot be edited. Contests cannot be edited or deleted after starting.

Persisted final standings, frozen scoreboards, eligibility by department/batch and comprehensive scoring regression tests remain pending.
