import { useEffect, useMemo, useState } from "react";
import Dropdown from "./Dropdown";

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
  onContestsOpen,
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
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Problem Set
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Choose a problem to open the coding IDE and submit your solution.
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <div className="px-3.5 py-1.5 rounded-full bg-[#13161c] border border-white/[0.08]">
              <span className="text-emerald-400 font-semibold">
                {solvedIds.size}
              </span>
              <span className="text-zinc-500"> / {problems.length} Solved</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px]">
              <span className="px-2.5 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                Easy {easyCount}
              </span>
              <span className="px-2.5 py-1 rounded-full border border-amber-500/20 bg-amber-500/10 text-amber-400">
                Medium {medCount}
              </span>
              <span className="px-2.5 py-1 rounded-full border border-rose-500/20 bg-rose-500/10 text-rose-400">
                Hard {hardCount}
              </span>
            </div>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problems by title, topic, or description..."
            className="w-full sm:flex-1 sm:min-w-[240px] px-4 py-2 text-xs rounded-full border border-white/10 bg-[#13161c] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/40"
          />

          <div className="flex items-center gap-2 overflow-x-auto flex-nowrap w-full sm:w-auto max-w-full pb-1 sm:pb-0">
            <div className="flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs flex-shrink-0">
              {["ALL", "Easy", "Medium", "Hard"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`px-3 py-1 rounded-full whitespace-nowrap transition-all ${
                    difficultyFilter === d
                      ? "bg-white/[0.1] text-zinc-100 font-medium"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {d === "ALL" ? "All" : d}
                </button>
              ))}
            </div>

            <Dropdown
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categories.map((c) => ({
                value: c,
                label: c === "ALL" ? "All Categories" : c,
              }))}
            />

            <Dropdown
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "ALL", label: "All Status" },
                { value: "SOLVED", label: "Solved" },
                { value: "UNSOLVED", label: "Unsolved" },
              ]}
            />

            <Dropdown
              value={sortBy}
              onChange={setSortBy}
              align="right"
              options={[
                { value: "default", label: "Sort: Default" },
                { value: "title-asc", label: "Title (A → Z)" },
                { value: "title-desc", label: "Title (Z → A)" },
                { value: "diff-asc", label: "Difficulty (Easy → Hard)" },
                { value: "diff-desc", label: "Difficulty (Hard → Easy)" },
                { value: "category", label: "Category (A → Z)" },
              ]}
            />
          </div>
        </div>

        {/* Problems Table (desktop grid / mobile card rows) */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
          <div className="hidden md:grid grid-cols-12 gap-3 px-6 py-3.5 border-b border-white/[0.07] bg-[#0f1217] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            <div className="col-span-1">Status</div>
            <div className="col-span-5">Problem</div>
            <div className="col-span-3">Category</div>
            <div className="col-span-2">Difficulty</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {paginatedProblems.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              No problems match your filters.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {paginatedProblems.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectProblem(p)}
                  className="flex flex-col gap-2.5 md:grid md:grid-cols-12 md:gap-3 md:items-center px-4 sm:px-6 py-3.5 text-xs hover:bg-white/[0.025] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 md:contents">
                    <div className="md:col-span-1 flex items-center flex-shrink-0">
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

                    <div className="flex-1 md:col-span-5 min-w-0">
                      <div className="text-sm font-medium text-zinc-100 truncate hover:text-emerald-400 transition-colors">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {p.description}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 md:contents pl-7 md:pl-0">
                    <div className="flex items-center gap-2 md:contents">
                      <div className="md:col-span-3">
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#0b0d11] border border-white/[0.08] text-zinc-300">
                          {p.category}
                        </span>
                      </div>

                      <div className="md:col-span-2">
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                            DIFFICULTY_STYLES[p.difficulty] ||
                            "bg-white/[0.05] text-zinc-300 border-white/10"
                          }`}
                        >
                          {p.difficulty}
                        </span>
                      </div>
                    </div>

                    <div className="md:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProblem(p);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
                      >
                        Solve
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {filteredProblems.length > 0 && (
            <div className="px-6 py-3.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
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

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex-shrink-0 px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.06] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`flex-shrink-0 w-8 h-8 rounded-full border text-xs transition-colors ${
                      num === currentPage
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400 font-medium"
                        : "border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]"
                    }`}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex-shrink-0 px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.06] disabled:opacity-40 disabled:pointer-events-none transition-colors"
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
