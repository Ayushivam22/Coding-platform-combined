import { useState } from "react";

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export default function ProblemPane({ problem, submissions = [], onRestoreCode }) {
  const [tab, setTab] = useState("description");

  if (!problem) {
    return (
      <div className="h-full flex items-center justify-center bg-[#121418] text-zinc-500 border-r border-white/10 p-6 text-xs text-center">
        No problems found in database.
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#121418] text-zinc-200 border-r border-white/10">
      <div className="h-9 px-2 flex items-center gap-1 border-b border-white/10 bg-[#16181d] text-xs">
        <button
          type="button"
          onClick={() => setTab("description")}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            tab === "description"
              ? "bg-zinc-800 text-zinc-100"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Description
        </button>
        <button
          type="button"
          onClick={() => setTab("submissions")}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            tab === "submissions"
              ? "bg-zinc-800 text-zinc-100"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Submissions ({submissions.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
        {tab === "description" ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-base font-semibold text-zinc-100 tracking-tight">
                {problem.title}
              </h1>
              {problem.difficulty && (
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                    DIFFICULTY_STYLES[problem.difficulty] ||
                    "bg-zinc-800 text-zinc-300 border-white/10"
                  }`}
                >
                  {problem.difficulty}
                </span>
              )}
            </div>

            <p className="whitespace-pre-wrap text-zinc-300 text-[13px] leading-relaxed">
              {problem.description}
            </p>

            {problem.testcases?.length > 0 && (
              <div className="space-y-3 pt-1">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Examples
                </h2>
                {problem.testcases.slice(0, 2).map((tc, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-md border border-white/10 bg-[#16181d] space-y-1.5 text-xs font-mono"
                  >
                    <div>
                      <div className="text-zinc-500 mb-0.5">Input:</div>
                      <pre className="text-zinc-200 whitespace-pre-wrap">{tc.input}</pre>
                    </div>
                    <div>
                      <div className="text-zinc-500 mb-0.5">Output:</div>
                      <pre className="text-zinc-200 whitespace-pre-wrap">{tc.expectedOutput}</pre>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            {submissions.length === 0 ? (
              <p className="text-xs text-zinc-500">No submissions yet.</p>
            ) : (
              submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-md border border-white/10 bg-[#16181d] flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5">
                    <div
                      className={`font-medium ${
                        sub.verdict === "ACCEPTED" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {sub.verdict}
                    </div>
                    <div className="text-zinc-500">
                      {sub.language} · {sub.testsPassed}/{sub.totalTests} passed · {sub.executionTime}ms
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreCode(sub.code)}
                    className="px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
