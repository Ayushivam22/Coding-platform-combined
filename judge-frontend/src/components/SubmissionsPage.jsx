import { useState } from "react";

const VERDICT_BADGE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

const LANG_LABEL = {
  cpp: "C++",
  python: "Python",
  javascript: "JavaScript",
  java: "Java",
};

function formatDateTime(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function SubmissionsPage({
  user,
  submissions = [],
  onBack,
  onDashboardOpen,
  onAdminOpen,
  onLogout,
  onOpenSubmission,
}) {
  const [verdictFilter, setVerdictFilter] = useState("ALL");
  const [languageFilter, setLanguageFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState(null);

  const filtered = submissions.filter((sub) => {
    if (verdictFilter !== "ALL" && sub.verdict !== verdictFilter) return false;
    if (languageFilter !== "ALL" && sub.language !== languageFilter) return false;
    return true;
  });

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0f1115] text-zinc-200 overflow-hidden">
      <header className="h-11 px-4 flex items-center justify-between border-b border-white/10 bg-[#16181d] flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            ← Problems
          </button>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-[13px] font-semibold text-zinc-100">
            My Submissions
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDashboardOpen}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            Dashboard
          </button>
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

      <main className="flex-1 overflow-y-auto p-6 max-w-6xl w-full mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-400">
            Showing <span className="text-zinc-100 font-medium">{filtered.length}</span> of{" "}
            <span className="text-zinc-100 font-medium">{submissions.length}</span> submissions
          </div>

          <div className="flex items-center gap-2 text-xs">
            <select
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
              className="px-2.5 py-1 rounded-md border border-white/10 bg-[#16181d] text-zinc-200"
            >
              <option value="ALL">All Verdicts</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="WRONG_ANSWER">Wrong Answer</option>
              <option value="COMPILE_ERROR">Compile Error</option>
              <option value="RUNTIME_ERROR">Runtime Error</option>
              <option value="TIME_LIMIT_EXCEEDED">Time Limit Exceeded</option>
            </select>

            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="px-2.5 py-1 rounded-md border border-white/10 bg-[#16181d] text-zinc-200"
            >
              <option value="ALL">All Languages</option>
              <option value="cpp">C++</option>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="java">Java</option>
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No submissions found.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {filtered.map((sub) => (
                <div key={sub.id} className="p-4 space-y-3 hover:bg-white/[0.02]">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                            VERDICT_BADGE[sub.verdict] ||
                            "bg-zinc-800 text-zinc-300 border-white/10"
                          }`}
                        >
                          {sub.verdict}
                        </span>
                        <span className="text-sm font-medium text-zinc-100 truncate">
                          {sub.problemTitle || sub.problemId}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-2">
                        <span>{LANG_LABEL[sub.language] || sub.language}</span>
                        <span>·</span>
                        <span>
                          {sub.testsPassed}/{sub.totalTests} testcases
                        </span>
                        <span>·</span>
                        <span>{sub.executionTime ?? 0}ms</span>
                        <span>·</span>
                        <span>{formatDateTime(sub.timestamp)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((id) => (id === sub.id ? null : sub.id))
                        }
                        className="px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
                      >
                        {expandedId === sub.id ? "Hide Code" : "View Code"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSubmission(sub)}
                        className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
                      >
                        Open in IDE
                      </button>
                    </div>
                  </div>

                  {expandedId === sub.id && (
                    <pre className="p-3 rounded-md border border-white/10 bg-[#0f1115] text-xs font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap">
                      {sub.code}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
