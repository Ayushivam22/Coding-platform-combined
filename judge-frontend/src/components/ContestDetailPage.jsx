import { useCallback, useEffect, useState } from "react";
import {
  fetchContestDetail,
  fetchContestLeaderboard,
  registerContest,
} from "../lib/api";

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

function formatHms(totalSeconds) {
  if (totalSeconds == null || totalSeconds < 0) return "—";
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export default function ContestDetailPage({
  contestId,
  user,
  onBackToContests,
  onSolveProblem,
  onLogout,
}) {
  const [tab, setTab] = useState("problems");
  const [contest, setContest] = useState(null);
  const [problems, setProblems] = useState([]);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState("");
  const [nowMs, setNowMs] = useState(Date.now());

  const loadContest = useCallback(async () => {
    try {
      const data = await fetchContestDetail(contestId);
      setContest(data.contest);
      setProblems(data.problems || []);
    } catch (err) {
      setError(err.message || "Failed to load contest");
    } finally {
      setLoading(false);
    }
  }, [contestId]);

  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await fetchContestLeaderboard(contestId);
      setLeaderboardData(data);
    } catch {
      // Ignore polling failure
    }
  }, [contestId]);

  useEffect(() => {
    setLoading(true);
    loadContest();
    loadLeaderboard();
  }, [loadContest, loadLeaderboard]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (contest?.status !== "LIVE") return;
    const id = setInterval(() => {
      loadLeaderboard();
      loadContest();
    }, 12000);
    return () => clearInterval(id);
  }, [contest?.status, loadLeaderboard, loadContest]);

  const handleRegister = async () => {
    setRegistering(true);
    setError("");
    try {
      await registerContest(contestId);
      await Promise.all([loadContest(), loadLeaderboard()]);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setRegistering(false);
    }
  };

  const renderTimer = () => {
    if (!contest) return null;
    const start = new Date(contest.startTime).getTime();
    const end = new Date(contest.endTime).getTime();
    if (nowMs < start) {
      return `Starts in ${formatHms(Math.floor((start - nowMs) / 1000))}`;
    }
    if (nowMs <= end) {
      return `Time Left: ${formatHms(Math.floor((end - nowMs) / 1000))}`;
    }
    return "Contest Ended";
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0f1115] text-zinc-200">
      <main className="p-6 max-w-6xl w-full mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToContests}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            ← Back to Contests
          </button>
          {contest && (
            <span className="text-xs font-mono px-2.5 py-1 rounded-md border border-white/10 bg-[#16181d] text-emerald-400">
              {renderTimer()}
            </span>
          )}
        </div>
        {error && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3.5 py-2">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-xs text-zinc-500 py-10 text-center">Loading contest...</div>
        ) : contest ? (
          <>
            {/* Banner */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-base font-semibold text-zinc-100">{contest.title}</h1>
                  <span className="text-[11px] px-2 py-0.5 rounded-full border border-white/10 bg-[#0f1115] text-zinc-300">
                    {contest.status}
                  </span>
                </div>
                {contest.description && (
                  <p className="text-xs text-zinc-400">{contest.description}</p>
                )}
                <p className="text-[11px] text-zinc-500">
                  {contest.participantCount} participants · Wrong attempt penalty: -{contest.wrongPointDeduction} pts & +{contest.wrongPenaltyMinutes}m
                </p>
              </div>

              {!contest.isRegistered && contest.status !== "ENDED" ? (
                <button
                  type="button"
                  disabled={registering}
                  onClick={handleRegister}
                  className="text-xs px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50"
                >
                  {registering ? "Registering..." : "Register for Contest"}
                </button>
              ) : contest.isRegistered ? (
                <span className="text-xs px-3 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  Registered
                </span>
              ) : null}
            </div>

            {/* Tabs */}
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTab("problems")}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    tab === "problems"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Problems ({problems.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("leaderboard");
                    loadLeaderboard();
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    tab === "leaderboard"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Leaderboard ({leaderboardData?.leaderboard?.length ?? 0})
                </button>
              </div>

              {tab === "leaderboard" && (
                <button
                  type="button"
                  onClick={loadLeaderboard}
                  className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800"
                >
                  Refresh
                </button>
              )}
            </div>

            {tab === "problems" ? (
              <div className="rounded-lg border border-white/10 bg-[#16181d] divide-y divide-white/10">
                {contest.status === "UPCOMING" ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    Contest hasn&apos;t started yet. Problems unlock when the countdown reaches 00:00:00.
                  </div>
                ) : problems.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500">
                    No problems assigned to this contest.
                  </div>
                ) : (
                  problems.map((p) => (
                    <div
                      key={p.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-md bg-[#0f1115] border border-white/10 flex items-center justify-center font-mono text-zinc-300 flex-shrink-0">
                          Q{p.orderIndex}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-zinc-100 truncate">
                              {p.title}
                            </span>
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
                            {p.solved && (
                              <span className="text-[11px] text-emerald-400 font-medium">
                                ✓ Solved ({p.earnedPoints} pts)
                              </span>
                            )}
                            {p.wrongAttempts > 0 && (
                              <span className="text-[11px] text-rose-400">
                                {p.wrongAttempts} WA
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSolveProblem(p, contest)}
                        className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex-shrink-0"
                      >
                        Solve
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-x-auto">
                {!leaderboardData || leaderboardData.leaderboard.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500">
                    No registered participants yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Rank</th>
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Score</th>
                        <th className="py-3 px-4">Finish Time</th>
                        {leaderboardData.problems.map((p) => (
                          <th key={p.id} className="py-3 px-4">
                            Q{p.orderIndex} ({p.points}p)
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {leaderboardData.leaderboard.map((row) => {
                        const isMe = row.userId === user?.id;
                        return (
                          <tr
                            key={row.userId}
                            className={isMe ? "bg-emerald-500/10" : "hover:bg-white/[0.02]"}
                          >
                            <td className="py-3 px-4 font-semibold text-zinc-100">
                              #{row.rank}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-zinc-100">
                                {row.displayName || row.username}
                                {isMe && (
                                  <span className="ml-1.5 text-[10px] text-emerald-400">
                                    (You)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-500">@{row.username}</div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-emerald-400">
                              {row.totalScore}
                            </td>
                            <td className="py-3 px-4 font-mono text-zinc-300">
                              {formatHms(row.finishTimeSeconds)}
                            </td>
                            {row.problemResults.map((pr) => (
                              <td key={pr.problemId} className="py-3 px-4 font-mono">
                                {pr.solved ? (
                                  <div>
                                    <span className="text-emerald-400">
                                      {formatHms(pr.solveSeconds)}
                                    </span>
                                    <div className="text-[10px] text-zinc-400">
                                      {pr.earnedPoints} pts
                                      {pr.wrongAttempts > 0 && (
                                        <span className="text-rose-400 ml-1">
                                          ({pr.wrongAttempts} WA)
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ) : pr.wrongAttempts > 0 ? (
                                  <span className="text-rose-400">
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
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
