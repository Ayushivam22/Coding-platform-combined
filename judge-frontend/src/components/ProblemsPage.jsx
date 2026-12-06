import { useEffect, useMemo, useState } from "react";

const PAGE_SIZE = 10;
const DIFFICULTY_ORDER = { Easy: 1, Medium: 2, Hard: 3 };

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

function inferCategory(problem) {
  if (problem.category) return problem.category;
  const text = `${problem.title || ""} ${problem.description || ""}`.toLowerCase();
  if (/tree|bst|trie|graph|island|bfs|dfs|topological|dijkstra|course/.test(text))
    return "Trees & Graphs";
  if (/dp|subsequence|knapsack|coin|climb|house robber|edit distance|jump game/.test(text))
    return "Dynamic Programming";
  if (/linked list|list node|cycle/.test(text)) return "Linked List";
  if (/stack|queue|parenthes|bracket|histogram|polish/.test(text))
    return "Stack & Queue";
  if (/binary search|rotated|koko|peak|median/.test(text)) return "Binary Search";
  if (/interval|meeting|merge|greedy|gas station/.test(text))
    return "Greedy & Intervals";
  if (/string|anagram|palindrome|substring|word|prefix/.test(text)) return "Strings";
  if (/bit|xor|hamming|power of|gcd|prime|factorial|fibonacci|sqrt/.test(text))
    return "Math & Bits";
  if (/array|subarray|matrix|stock|sum|duplicate|rotate|product/.test(text))
    return "Arrays";
  return "General";
}

export default function ProblemsPage({
  user,
  problems = [],
  submissions = [],
  onSelectProblem,
  onPlaygroundOpen,
  onSubmissionsOpen,
  onDashboardOpen,
  onAdminOpen,
  onLogout,
}) {
  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("default");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, difficultyFilter, categoryFilter, statusFilter, sortBy]);

  const solvedIds = useMemo(
    () =>
      new Set(
        submissions
          .filter((s) => s.verdict === "ACCEPTED")
          .map((s) => s.problemId)
      ),
    [submissions]
  );

  const enrichedProblems = useMemo(
    () =>
      problems.map((p, idx) => ({
        ...p,
        index: idx + 1,
        category: inferCategory(p),
        solved: solvedIds.has(p.id),
      })),
    [problems, solvedIds]
  );

  const categories = useMemo(() => {
    const set = new Set(enrichedProblems.map((p) => p.category));
    return ["ALL", ...Array.from(set).sort()];
  }, [enrichedProblems]);

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedProblems.filter((p) => {
      if (difficultyFilter !== "ALL" && p.difficulty !== difficultyFilter)
        return false;
      if (categoryFilter !== "ALL" && p.category !== categoryFilter)
        return false;
      if (statusFilter === "SOLVED" && !p.solved) return false;
      if (statusFilter === "UNSOLVED" && p.solved) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "title-asc") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === "title-desc") {
      return [...list].sort((a, b) => b.title.localeCompare(a.title));
    }
    if (sortBy === "diff-asc") {
      return [...list].sort(
        (a, b) =>
          (DIFFICULTY_ORDER[a.difficulty] || 99) -
          (DIFFICULTY_ORDER[b.difficulty] || 99)
      );
    }
    if (sortBy === "diff-desc") {
      return [...list].sort(
        (a, b) =>
          (DIFFICULTY_ORDER[b.difficulty] || 0) -
          (DIFFICULTY_ORDER[a.difficulty] || 0)
      );
    }
    if (sortBy === "category") {
      return [...list].sort((a, b) => a.category.localeCompare(b.category));
    }
    return list;
  }, [
    enrichedProblems,
    search,
    difficultyFilter,
    categoryFilter,
    statusFilter,
    sortBy,
  ]);

  const easyCount = problems.filter((p) => p.difficulty === "Easy").length;
  const medCount = problems.filter((p) => p.difficulty === "Medium").length;
  const hardCount = problems.filter((p) => p.difficulty === "Hard").length;

  const totalPages = Math.max(1, Math.ceil(filteredProblems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const paginatedProblems = filteredProblems.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0f1115] text-zinc-200 overflow-hidden">
      {/* Top Navbar */}
      <header className="h-11 px-4 flex items-center justify-between border-b border-white/10 bg-[#16181d] flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-sm bg-emerald-400" />
            <span className="font-semibold text-[13px] tracking-tight text-zinc-100">
              ProjectX Judge
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <nav className="flex items-center gap-1 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-100 font-medium">
              Problems
            </span>
            <button
              type="button"
              onClick={onPlaygroundOpen}
              className="px-2.5 py-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
            >
              Playground
            </button>
            <button
              type="button"
              onClick={onSubmissionsOpen}
              className="px-2.5 py-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
            >
              Submissions
            </button>
            <button
              type="button"
              onClick={onDashboardOpen}
              className="px-2.5 py-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
            >
              Dashboard
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === "admin" && (
            <button
              type="button"
              onClick={onAdminOpen}
              className="text-xs px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              Admin
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-rose-300 hover:bg-zinc-800 transition-colors"
          >
            Logout ({user?.username})
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 max-w-6xl w-full mx-auto space-y-5">
        {/* Overview Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#16181d] px-5 py-4">
          <div>
            <h1 className="text-base font-semibold text-zinc-100">
              Problem Set
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Choose a problem to open the coding IDE and submit your solution.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-md bg-[#0f1115] border border-white/10">
              <span className="text-emerald-400 font-semibold">
                {solvedIds.size}
              </span>
              <span className="text-zinc-500"> / {problems.length} Solved</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[11px]">
              <span className="px-2 py-1 rounded border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                Easy {easyCount}
              </span>
              <span className="px-2 py-1 rounded border border-amber-500/20 bg-amber-500/10 text-amber-400">
                Medium {medCount}
              </span>
              <span className="px-2 py-1 rounded border border-rose-500/20 bg-rose-500/10 text-rose-400">
                Hard {hardCount}
              </span>
            </div>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problems by title, topic, or description..."
            className="flex-1 min-w-[220px] px-3 py-1.5 text-xs rounded-md border border-white/10 bg-[#16181d] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
          />

          <div className="flex items-center p-0.5 rounded-md bg-[#16181d] border border-white/10 text-xs">
            {["ALL", "Easy", "Medium", "Hard"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficultyFilter(d)}
                className={`px-2.5 py-1 rounded-[5px] transition-colors ${difficultyFilter === d
                    ? "bg-zinc-800 text-zinc-100 font-medium"
                    : "text-zinc-400 hover:text-zinc-200"
                  }`}
              >
                {d === "ALL" ? "All" : d}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-md border border-white/10 bg-[#16181d] text-zinc-200 focus:outline-none focus:border-zinc-500"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "ALL" ? "All Categories" : c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-md border border-white/10 bg-[#16181d] text-zinc-200 focus:outline-none focus:border-zinc-500"
          >
            <option value="ALL">All Status</option>
            <option value="SOLVED">Solved</option>
            <option value="UNSOLVED">Unsolved</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-md border border-white/10 bg-[#16181d] text-zinc-200 focus:outline-none focus:border-zinc-500"
          >
            <option value="default">Sort: Default</option>
            <option value="title-asc">Title (A → Z)</option>
            <option value="title-desc">Title (Z → A)</option>
            <option value="diff-asc">Difficulty (Easy → Hard)</option>
            <option value="diff-desc">Difficulty (Hard → Easy)</option>
            <option value="category">Category (A → Z)</option>
          </select>
        </div>

        {/* Problems Table */}
        <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
          <div className="grid grid-cols-12 gap-3 px-4 py-2.5 border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            <div className="col-span-1">Status</div>
            <div className="col-span-5">Problem</div>
            <div className="col-span-3">Category</div>
            <div className="col-span-2">Difficulty</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {paginatedProblems.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No problems match your filters.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {paginatedProblems.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectProblem(p)}
                  className="grid grid-cols-12 gap-3 items-center px-4 py-3 text-xs hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <div className="col-span-1 flex items-center">
                    {p.solved ? (
                      <span
                        className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-[11px]"
                        title="Solved"
                      >
                        ✓
                      </span>
                    ) : (
                      <span className="text-zinc-600 font-mono">
                        {p.index}
                      </span>
                    )}
                  </div>

                  <div className="col-span-5 min-w-0">
                    <div className="text-sm font-medium text-zinc-100 truncate hover:text-emerald-400 transition-colors">
                      {p.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                      {p.description}
                    </div>
                  </div>

                  <div className="col-span-3">
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#0f1115] border border-white/10 text-zinc-300">
                      {p.category}
                    </span>
                  </div>

                  <div className="col-span-2">
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${DIFFICULTY_STYLES[p.difficulty] ||
                        "bg-zinc-800 text-zinc-300 border-white/10"
                        }`}
                    >
                      {p.difficulty}
                    </span>
                  </div>

                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProblem(p);
                      }}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
                    >
                      Solve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {filteredProblems.length > 0 && (
            <div className="px-4 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
              <div>
                Showing{" "}
                <span className="text-zinc-100 font-medium">{startIdx + 1}</span>
                –
                <span className="text-zinc-100 font-medium">
                  {Math.min(startIdx + PAGE_SIZE, filteredProblems.length)}
                </span>{" "}
                of{" "}
                <span className="text-zinc-100 font-medium">
                  {filteredProblems.length}
                </span>{" "}
                problems
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`px-2.5 py-1 rounded-md border transition-colors ${num === currentPage
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400 font-medium"
                        : "border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                      }`}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
