import { useMemo, useState } from "react";
import { Trophy, Search, RefreshCw, Bug, CheckCircle2 } from "lucide-react";

const PAGE_SIZE = 25;

export function formatHms(totalSeconds) {
  if (totalSeconds == null || totalSeconds < 0) return "—";
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 font-semibold text-xs">
        <Trophy className="w-3 h-3" /> 1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-400/15 border border-zinc-300/30 text-zinc-200 font-semibold text-xs">
        <Trophy className="w-3 h-3" /> 2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-400/30 text-orange-300 font-semibold text-xs">
        <Trophy className="w-3 h-3" /> 3
      </span>
    );
  }
  return <span className="font-mono text-zinc-300 font-semibold">#{rank}</span>;
}

export default function ContestLeaderboardTable({
  leaderboardData,
  currentUserId,
  onRefresh,
  refreshing = false,
  onSelectUser,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const problems = leaderboardData?.problems || [];
  const rows = leaderboardData?.leaderboard || [];
  const penaltyMins = leaderboardData?.contest?.wrongPenaltyMinutes ?? 5;

  const myRow = useMemo(
    () => (currentUserId ? rows.find((r) => r.userId === currentUserId) : null),
    [rows, currentUserId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.username.toLowerCase().includes(q) ||
        (r.displayName || "").toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Toolbar & Current User Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search participant..."
              className="pl-9 pr-4 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/40 w-60"
            />
          </div>
          <span className="text-[11px] text-zinc-500">
            {filtered.length} {filtered.length === 1 ? "participant" : "participants"}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {myRow && (
            <div className="text-[11px] px-3.5 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 flex items-center gap-2">
              <span>Your Rank: <strong>#{myRow.rank}</strong></span>
              <span className="text-emerald-500/60">·</span>
              <span>Score: <strong>{myRow.totalScore}</strong></span>
              <span className="text-emerald-500/60">·</span>
              <span className="font-mono">{formatHms(myRow.finishTimeSeconds)}</span>
            </div>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Ranking Table */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-x-auto">
        {!leaderboardData || rows.length === 0 ? (
          <div className="p-12 text-center text-xs text-zinc-500">
            No registered participants in this contest yet.
          </div>
        ) : pageRows.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            No participants match &quot;{search}&quot;.
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#0f1217] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-5 w-20">Rank</th>
                <th className="py-3.5 px-5 min-w-[180px]">Name</th>
                <th className="py-3.5 px-5 w-24">Score</th>
                <th className="py-3.5 px-5 w-32">Finish Time</th>
                {problems.map((p) => (
                  <th key={p.id} className="py-3.5 px-5 min-w-[135px]">
                    <div className="flex items-center gap-1.5 text-zinc-200">
                      <span>Q{p.orderIndex}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 font-normal">
                        {p.points} pts
                      </span>
                    </div>
                    {typeof p.solvedCount === "number" && (
                      <div className="text-[10px] font-normal text-zinc-500 normal-case mt-0.5">
                        {p.solvedCount} solved
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {pageRows.map((row) => {
                const isMe = currentUserId && row.userId === currentUserId;
                return (
                  <tr
                    key={row.userId}
                    className={
                      isMe
                        ? "bg-emerald-500/10 hover:bg-emerald-500/15"
                        : "hover:bg-white/[0.02]"
                    }
                  >
                    <td className="py-3.5 px-5">
                      <RankBadge rank={row.rank} />
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[11px] font-semibold text-zinc-300 uppercase flex-shrink-0">
                          {row.username?.[0] || "U"}
                        </div>
                        <div className="min-w-0">
                          {onSelectUser ? (
                            <button
                              type="button"
                              onClick={() => onSelectUser(row.userId)}
                              className="font-medium text-zinc-100 hover:text-emerald-400 transition-colors truncate block text-left"
                            >
                              {row.displayName || row.username}
                            </button>
                          ) : (
                            <div className="font-medium text-zinc-100 truncate">
                              {row.displayName || row.username}
                              {isMe && (
                                <span className="ml-1.5 text-[10px] text-emerald-400 font-semibold">
                                  (You)
                                </span>
                              )}
                            </div>
                          )}
                          <div className="text-[11px] text-zinc-500">@{row.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-emerald-400 text-sm">
                        {row.totalScore}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {row.problemsSolved}/{problems.length} AC
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono">
                      <div className="text-zinc-200">{formatHms(row.finishTimeSeconds)}</div>
                      {row.totalWrongAttempts > 0 && row.problemsSolved > 0 && (
                        <div className="text-[10px] text-rose-400">
                          +{row.totalWrongAttempts * penaltyMins}m ({row.totalWrongAttempts} WA)
                        </div>
                      )}
                    </td>
                    {row.problemResults.map((pr) => (
                      <td key={pr.problemId} className="py-3.5 px-5 font-mono align-top">
                        {pr.solved ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                              <span>{formatHms(pr.solveSeconds)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                              <span>{pr.earnedPoints} pts</span>
                              {pr.wrongAttempts > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-400"
                                  title={`${pr.wrongAttempts} wrong attempt(s) (+${pr.wrongAttempts * penaltyMins}m penalty)`}
                                >
                                  <Bug className="w-2.5 h-2.5" />
                                  {pr.wrongAttempts}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : pr.wrongAttempts > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px]">
                            <Bug className="w-3 h-3" />
                            {pr.wrongAttempts} WA
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-full border border-white/10 hover:bg-white/[0.06] disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-full border border-white/10 hover:bg-white/[0.06] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
