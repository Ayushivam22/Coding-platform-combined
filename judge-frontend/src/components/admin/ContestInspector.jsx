import { Fragment, useState } from "react";
import { ArrowLeft, Trophy } from "lucide-react";
import ContestLeaderboardTable, { formatHms } from "../ContestLeaderboardTable";
import { SkeletonBlock, TableSkeleton } from "../Loaders";
import { DIFFICULTY_STYLES, VERDICT_BADGE, formatDateTime } from "../../lib/formatters";

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-zinc-800 text-zinc-400 border-white/10",
};

export default function ContestInspector({
  inspectDetail,
  inspectLeaderboard,
  inspectSubmissions,
  inspectLoading,
  inspectTab,
  setInspectTab,
  refreshingLb,
  nowMs,
  error,
  onBack,
  onEdit,
  onRefreshLb,
  onInspectUser,
}) {
  const [expandedCodeId, setExpandedCodeId] = useState(null);
  const c = inspectDetail?.contest;
  const probs = inspectDetail?.problems || [];

  const renderTimer = () => {
    if (!c) return "";
    const start = new Date(c.startTime).getTime();
    const end = new Date(c.endTime).getTime();
    if (nowMs < start) return `Starts in ${formatHms(Math.floor((start - nowMs) / 1000))}`;
    if (nowMs <= end) return `Time Left: ${formatHms(Math.floor((end - nowMs) / 1000))}`;
    return "Ended · Final Standings";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-300 hover:bg-white/[0.06] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Contests
        </button>

        {c && (
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-mono px-4 py-1.5 rounded-full border bg-[#13161c] ${
                c.status === "LIVE"
                  ? "border-emerald-500/30 text-emerald-400"
                  : c.status === "UPCOMING"
                  ? "border-amber-500/30 text-amber-300"
                  : "border-white/10 text-zinc-400"
              }`}
            >
              {renderTimer()}
            </span>
            <button
              type="button"
              onClick={() => onEdit(c)}
              className="text-xs px-4 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-200 hover:bg-white/[0.06] transition-colors"
            >
              Edit Contest
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
          {error}
        </div>
      )}

      {inspectLoading ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] p-6 space-y-3">
            <SkeletonBlock className="h-5 w-48 rounded-full" />
            <SkeletonBlock className="h-3 w-80 rounded-full opacity-70" />
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
            <TableSkeleton rows={5} cols={5} />
          </div>
        </div>
      ) : c ? (
        <>
          <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] p-6 space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Trophy className="w-4 h-4 text-zinc-400" />
              <h2 className="text-lg font-semibold text-zinc-100">{c.title}</h2>
              <span
                className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  STATUS_BADGE[c.status] || STATUS_BADGE.ENDED
                }`}
              >
                {c.status === "LIVE" ? "ONGOING" : c.status}
              </span>
              {c.creatorUsername && (
                <span className="text-[11px] text-zinc-500">
                  Created by @{c.creatorUsername}
                </span>
              )}
            </div>
            {c.description && <p className="text-xs text-zinc-400">{c.description}</p>}
            <div className="text-[11px] text-zinc-500 flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
              <span>{formatDateTime(c.startTime)} — {formatDateTime(c.endTime)}</span>
              <span>{c.participantCount} participants</span>
              <span>{c.submissionCount ?? inspectSubmissions.length} submissions</span>
              <span>
                Penalty: -{c.wrongPointDeduction} pts &amp; +{c.wrongPenaltyMinutes}m / WA
              </span>
            </div>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs">
            {[
              { id: "leaderboard", label: `Leaderboard (${inspectLeaderboard?.leaderboard?.length ?? 0})` },
              { id: "problems", label: `Problems (${probs.length})` },
              { id: "submissions", label: `All Submissions (${inspectSubmissions.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setInspectTab(item.id)}
                className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                  inspectTab === item.id
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {inspectTab === "leaderboard" && (
            <ContestLeaderboardTable
              leaderboardData={inspectLeaderboard}
              onRefresh={onRefreshLb}
              refreshing={refreshingLb}
              onSelectUser={onInspectUser}
            />
          )}

          {inspectTab === "problems" && (
            <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] divide-y divide-white/[0.06] overflow-hidden">
              {probs.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-md bg-[#0f1115] border border-white/10 flex items-center justify-center font-mono font-semibold text-zinc-300 flex-shrink-0">
                      Q{p.orderIndex}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-zinc-100">{p.title}</span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                            DIFFICULTY_STYLES[p.difficulty] ||
                            "bg-zinc-800 text-zinc-300 border-white/10"
                          }`}
                        >
                          {p.difficulty}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {p.points} pts
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {p.solvedCount ?? 0} solved · {p.attemptedCount ?? 0} attempted
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspectTab === "submissions" && (
            <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-x-auto">
              {inspectSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  No submissions recorded in this contest yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-[#121418] text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Problem</th>
                      <th className="py-3 px-4">Verdict</th>
                      <th className="py-3 px-4">Language</th>
                      <th className="py-3 px-4">Tests</th>
                      <th className="py-3 px-4">Submitted</th>
                      <th className="py-3 px-4 text-right">Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {inspectSubmissions.map((s) => (
                      <Fragment key={s.id}>
                        <tr className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onInspectUser?.(s.userId)}
                              className="font-medium text-zinc-100 hover:text-emerald-400 text-left"
                            >
                              {s.displayName || s.username}
                            </button>
                            <div className="text-[11px] text-zinc-500">@{s.username}</div>
                          </td>
                          <td className="py-3 px-4 text-zinc-200">
                            {s.orderIndex ? `Q${s.orderIndex}. ` : ""}
                            {s.problemTitle}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full border ${
                                VERDICT_BADGE[s.verdict] ||
                                "bg-zinc-800 text-zinc-300 border-white/10"
                              }`}
                            >
                              {s.verdict}
                            </span>
                          </td>
                          <td className="py-3 px-4 uppercase text-zinc-400">{s.language}</td>
                          <td className="py-3 px-4 text-zinc-400">
                            {s.testsPassed}/{s.totalTests}
                          </td>
                          <td className="py-3 px-4 text-zinc-500">
                            {formatDateTime(s.submittedAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCodeId(expandedCodeId === s.id ? null : s.id)
                              }
                              className="px-2.5 py-1 rounded border border-white/10 text-zinc-300 hover:bg-zinc-800"
                            >
                              {expandedCodeId === s.id ? "Hide" : "View Code"}
                            </button>
                          </td>
                        </tr>
                        {expandedCodeId === s.id && (
                          <tr key={`${s.id}-code`} className="bg-[#0f1115]">
                            <td colSpan={7} className="p-4">
                              <pre className="text-[11px] font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap max-h-64">
                                {s.code}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
