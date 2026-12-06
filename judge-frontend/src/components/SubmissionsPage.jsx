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
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-6 sm:px-8 lg:px-10 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              My Submissions
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Showing <span className="text-zinc-100 font-medium">{filtered.length}</span> of{" "}
              <span className="text-zinc-100 font-medium">{submissions.length}</span> submissions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <select
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
              className="px-3.5 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-200 focus:outline-none focus:border-emerald-500/40"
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
              className="px-3.5 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-200 focus:outline-none focus:border-emerald-500/40"
            >
              <option value="ALL">All Languages</option>
              <option value="cpp">C++</option>
              <option value="c">C</option>
              <option value="python">Python</option>
            </select>

            <button
              type="button"
              onClick={onBack}
              className="text-xs px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.05] transition-colors"
            >
              ← Back to Problems
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              No submissions found.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filtered.map((sub) => (
                <div key={sub.id} className="px-6 py-4 space-y-3 hover:bg-white/[0.02] transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                            VERDICT_BADGE[sub.verdict] ||
                            "bg-white/[0.05] text-zinc-300 border-white/10"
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
                        className="px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.06] transition-colors"
                      >
                        {expandedId === sub.id ? "Hide Code" : "View Code"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSubmission(sub)}
                        className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
                      >
                        Open in IDE
                      </button>
                    </div>
                  </div>

                  {expandedId === sub.id && (
                    <pre className="p-4 rounded-xl border border-white/[0.07] bg-[#0b0d11] text-xs font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap">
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
