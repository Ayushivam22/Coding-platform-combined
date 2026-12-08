import { useCallback, useEffect, useState } from "react";
import {
  fetchContestDetail,
  fetchContestLeaderboard,
  registerContest,
} from "../lib/api";
import ContestLeaderboardTable, { formatHms } from "./ContestLeaderboardTable";
import { SkeletonBlock, Spinner, TableSkeleton } from "./Loaders";

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-white/[0.06] text-zinc-400 border-white/10",
};

const VERDICT_STYLE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

function formatDateTime(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function ContestDetailPage({
  contestId,
  user,
  onBackToContests,
  onSolveProblem,
  onPracticeProblem,
}) {
  const isAdmin = user?.role === "admin";
  const [tab, setTab] = useState("problems");
  const [tabInitialized, setTabInitialized] = useState(false);
  const [contest, setContest] = useState(null);
  const [problems, setProblems] = useState([]);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingLb, setRefreshingLb] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState("");
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());

  const loadContest = useCallback(async () => {
    try {
      const data = await fetchContestDetail(contestId);
      if (data.now) {
        setServerOffsetMs(new Date(data.now).getTime() - Date.now());
      }
      setContest(data.contest);
      setProblems(data.problems || []);
      setMySubmissions(data.mySubmissions || []);
      setTab((prev) => {
        if (tabInitialized) return prev;
        return data.contest?.status === "ENDED" ? "leaderboard" : "problems";
      });
      setTabInitialized(true);
    } catch (err) {
      setError(err.message || "Failed to load contest");
    } finally {
      setLoading(false);
    }
  }, [contestId, tabInitialized]);

  const loadLeaderboard = useCallback(async () => {
    setRefreshingLb(true);
    try {
      const data = await fetchContestLeaderboard(contestId);
      setLeaderboardData(data);
    } catch {
      // Ignore polling failure
    } finally {
      setRefreshingLb(false);
    }
  }, [contestId]);

  useEffect(() => {
    setTabInitialized(false);
    setLoading(true);
  }, [contestId]);

  useEffect(() => {
    loadContest();
    loadLeaderboard();
  }, [loadContest, loadLeaderboard]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now() + serverOffsetMs), 1000);
    return () => clearInterval(t);
  }, [serverOffsetMs]);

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
    return "Contest Ended · Final Standings";
  };

  const totalMaxPoints = problems.reduce((sum, p) => sum + (p.points || 0), 0);
  const myEarnedPoints = problems.reduce((sum, p) => sum + (p.earnedPoints || 0), 0);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToContests}
            className="text-xs px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.05] transition-colors"
          >
            ← Back to Contests
          </button>
          {contest && (
            <span
              className={`text-xs font-mono px-4 py-1.5 rounded-full border bg-[#13161c] ${
                contest.status === "LIVE"
                  ? "border-emerald-500/30 text-emerald-400"
                  : contest.status === "UPCOMING"
                  ? "border-amber-500/30 text-amber-300"
                  : "border-white/10 text-zinc-400"
              }`}
            >
              {renderTimer()}
            </span>
          )}
        </div>

        {error && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <div className="pb-6 border-b border-white/[0.06] space-y-3">
              <SkeletonBlock className="h-7 w-56 rounded-full" />
              <SkeletonBlock className="h-3.5 w-96 rounded-full opacity-70" />
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
              <TableSkeleton rows={4} cols={4} />
            </div>
          </div>
        ) : contest ? (
          <>
            {/* Editorial Contest Header */}
            <div className="pb-6 border-b border-white/[0.06] flex flex-wrap items-end justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
                    {contest.title}
                  </h1>
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      STATUS_BADGE[contest.status] || STATUS_BADGE.ENDED
                    }`}
                  >
                    {contest.status === "LIVE" ? "ONGOING" : contest.status}
                  </span>
                  {contest.creatorUsername && (
                    <span className="text-xs text-zinc-500">
                      by @{contest.creatorUsername}
                    </span>
                  )}
                </div>
                {contest.description && (
                  <p className="text-xs text-zinc-400 max-w-2xl">{contest.description}</p>
                )}
                <div className="text-[11px] text-zinc-500 flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
                  <span>{formatDateTime(contest.startTime)} — {formatDateTime(contest.endTime)}</span>
                  <span>{contest.participantCount} registered</span>
                  <span>Total: {totalMaxPoints} pts</span>
                  <span>
                    Penalty: -{contest.wrongPointDeduction} pts &amp; +{contest.wrongPenaltyMinutes}m / WA
                  </span>
                </div>
              </div>

              {!isAdmin && (
                <div className="flex items-center gap-3">
                  {contest.isRegistered && (
                    <div className="px-4 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-xs">
                      <span className="text-zinc-500 mr-1.5">Your Score</span>
                      <span className="font-semibold text-emerald-400">
                        {myEarnedPoints} / {totalMaxPoints}
                      </span>
                    </div>
                  )}
                  {!contest.isRegistered && contest.status !== "ENDED" ? (
                    <button
                      type="button"
                      disabled={registering}
                      onClick={handleRegister}
                      className="inline-flex items-center gap-2 text-xs px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50 transition-colors"
                    >
                      {registering && <Spinner size="sm" />}
                      <span>{registering ? "Registering..." : "Register for Contest"}</span>
                    </button>
                  ) : contest.isRegistered ? (
                    <span className="text-xs px-4 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-medium">
                      Registered
                    </span>
                  ) : (
                    <span className="text-xs px-4 py-1.5 rounded-full border border-white/10 bg-[#13161c] text-zinc-400">
                      Practice Mode
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Pill Tabs */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs">
                <button
                  type="button"
                  onClick={() => setTab("problems")}
                  className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                    tab === "problems"
                      ? "bg-white/[0.1] text-zinc-100"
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
                  className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                    tab === "leaderboard"
                      ? "bg-white/[0.1] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Leaderboard ({leaderboardData?.leaderboard?.length ?? 0})
                </button>
                {!isAdmin && mySubmissions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("submissions")}
                    className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                      tab === "submissions"
                        ? "bg-white/[0.1] text-zinc-100"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    My Submissions ({mySubmissions.length})
                  </button>
                )}
              </div>
            </div>

            {tab === "problems" && (
              <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] divide-y divide-white/[0.06] overflow-hidden">
                {contest.status === "UPCOMING" && !isAdmin ? (
                  <div className="p-12 text-center text-xs text-zinc-400">
                    Contest hasn&apos;t started yet. Problems unlock when the countdown reaches 00:00:00.
                  </div>
                ) : problems.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-500">
                    No problems assigned to this contest.
                  </div>
                ) : (
                  problems.map((p) => (
                    <div
                      key={p.id}
                      className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.02] text-xs transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[#0b0d11] border border-white/[0.08] flex items-center justify-center font-mono font-semibold text-zinc-300 flex-shrink-0">
                          Q{p.orderIndex}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-sm font-medium text-zinc-100 truncate">
                              {p.title}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                                DIFFICULTY_STYLES[p.difficulty] ||
                                "bg-white/[0.05] text-zinc-300 border-white/10"
                              }`}
                            >
                              {p.difficulty}
                            </span>
                            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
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
                          <div className="text-[11px] text-zinc-500">
                            {p.solvedCount ?? 0} solved · {p.attemptedCount ?? 0} attempted
                          </div>
                        </div>
                      </div>

                      {!isAdmin && (
                        contest.status === "ENDED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              onPracticeProblem
                                ? onPracticeProblem(p)
                                : onSolveProblem(p, contest)
                            }
                            className="px-4 py-1.5 rounded-full border border-white/10 bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 font-medium flex-shrink-0 transition-colors"
                          >
                            Practice Solve
                          </button>
                        ) : contest.status === "LIVE" && !contest.isRegistered ? (
                          <button
                            type="button"
                            disabled={registering}
                            onClick={handleRegister}
                            className="px-4 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 font-medium flex-shrink-0 transition-colors"
                          >
                            Register to Solve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSolveProblem(p, contest)}
                            className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex-shrink-0 transition-colors"
                          >
                            {p.solved ? "View / Resubmit" : "Solve"}
                          </button>
                        )
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "leaderboard" && (
              <ContestLeaderboardTable
                leaderboardData={leaderboardData}
                currentUserId={user?.id}
                onRefresh={loadLeaderboard}
                refreshing={refreshingLb}
              />
            )}

            {tab === "submissions" && !isAdmin && (
              <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-zinc-500">
                      <th className="py-3.5 px-5">Problem</th>
                      <th className="py-3.5 px-5">Verdict</th>
                      <th className="py-3.5 px-5">Language</th>
                      <th className="py-3.5 px-5">Tests</th>
                      <th className="py-3.5 px-5">Time</th>
                      <th className="py-3.5 px-5">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {mySubmissions.map((s) => {
                      const prob = problems.find((p) => p.id === s.problemId);
                      return (
                        <tr key={s.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-5 font-medium text-zinc-200">
                            {prob ? `Q${prob.orderIndex}. ${prob.title}` : s.problemId}
                          </td>
                          <td className="py-3.5 px-5">
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                                VERDICT_STYLE[s.verdict] ||
                                "bg-white/[0.05] text-zinc-300 border-white/10"
                              }`}
                            >
                              {s.verdict}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-zinc-400 uppercase">{s.language}</td>
                          <td className="py-3.5 px-5 text-zinc-400">
                            {s.testsPassed}/{s.totalTests}
                          </td>
                          <td className="py-3.5 px-5 font-mono text-zinc-400">
                            {s.executionTime} ms
                          </td>
                          <td className="py-3.5 px-5 text-zinc-500">
                            {formatDateTime(s.submittedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
