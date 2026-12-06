# Rating status

A rating algorithm is not implemented in this checkpoint. No synthetic rating updates or rating history are generated.

The next milestone must define a deterministic formula, tied-rank behavior, initial rating and contest ordering. Finalization must lock a contest, reject unfinished jobs, store participant results and apply ratings once in a single transaction with uniqueness constraints. Unrated contests must preserve ratings.

The current points-based leaderboard is documented separately in CONTEST_SCORING.md.
