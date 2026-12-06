import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search, ChevronUp, ChevronDown, Trophy, Eye } from "lucide-react";
import {
  fetchContests,
  fetchContestDetail,
  fetchContestLeaderboard,
  fetchContestSubmissions,
  createContest,
  updateContest,
  deleteContest,
} from "../lib/api";
import ContestLeaderboardTable, { formatHms } from "./ContestLeaderboardTable";
import { SkeletonBlock, Spinner, TableSkeleton } from "./Loaders";

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-zinc-800 text-zinc-400 border-white/10",
};

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

const VERDICT_BADGE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

function toLocalInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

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

function formatDuration(start, end) {
  const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function AdminContestManager({
  problems = [],
  initialContestId = null,
  autoCreate = false,
  onClearInitialContest,
  onInspectUser,
}) {
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | LIVE | UPCOMING | ENDED
  const [onlyMine, setOnlyMine] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [wrongPenaltyMinutes, setWrongPenaltyMinutes] = useState(5);
  const [wrongPointDeduction, setWrongPointDeduction] = useState(0.5);
  const [selectedProblems, setSelectedProblems] = useState([]); // [{ problemId, points }]
  const [problemSearch, setProblemSearch] = useState("");

  // Contest Inspector state (LeetCode-style leaderboard + problems + submissions)
  const [inspectContestId, setInspectContestId] = useState(initialContestId);
  const [inspectTab, setInspectTab] = useState("leaderboard"); // leaderboard | problems | submissions
  const [inspectDetail, setInspectDetail] = useState(null);
  const [inspectLeaderboard, setInspectLeaderboard] = useState(null);
  const [inspectSubmissions, setInspectSubmissions] = useState([]);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [refreshingLb, setRefreshingLb] = useState(false);
  const [expandedCodeId, setExpandedCodeId] = useState(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchContests();
      if (data.now) {
        setServerOffsetMs(new Date(data.now).getTime() - Date.now());
      }
      setContests(data.contests || []);
    } catch (err) {
      setError(err.message || "Failed to load contests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (initialContestId) {
      setInspectContestId(initialContestId);
      setInspectTab("leaderboard");
    }
  }, [initialContestId]);

  const startNew = useCallback(() => {
    const now = new Date();
    const in90Min = new Date(now.getTime() + 90 * 60000);
    setInspectContestId(null);
    setEditingId(null);
    setTitle("");
    setDescription("");
    setStartTime(toLocalInputValue(now.toISOString()));
    setEndTime(toLocalInputValue(in90Min.toISOString()));
    setWrongPenaltyMinutes(5);
    setWrongPointDeduction(0.5);
    setSelectedProblems(
      problems.slice(0, 4).map((p, idx) => ({
        problemId: p.id,
        points: 3 + idx,
      }))
    );
    setProblemSearch("");
    setFormOpen(true);
    setError("");
    setStatusMsg("");
  }, [problems]);

  useEffect(() => {
    if (autoCreate) {
      startNew();
    }
  }, [autoCreate, startNew]);

  const loadInspector = useCallback(async (id) => {
    setInspectLoading(true);
    setError("");
    try {
      const [detailData, lbData, subsData] = await Promise.all([
        fetchContestDetail(id),
        fetchContestLeaderboard(id),
        fetchContestSubmissions(id),
      ]);
      if (detailData.now) {
        setServerOffsetMs(new Date(detailData.now).getTime() - Date.now());
      }
      setInspectDetail(detailData);
      setInspectLeaderboard(lbData);
      setInspectSubmissions(subsData.submissions || []);
    } catch (err) {
      setError(err.message || "Failed to load contest details");
    } finally {
      setInspectLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!inspectContestId) {
      setInspectDetail(null);
      setInspectLeaderboard(null);
      setInspectSubmissions([]);
      return;
    }
    loadInspector(inspectContestId);
  }, [inspectContestId, loadInspector]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now() + serverOffsetMs), 1000);
    return () => clearInterval(t);
  }, [serverOffsetMs]);

  useEffect(() => {
    if (!inspectContestId || inspectDetail?.contest?.status !== "LIVE") return;
    const id = setInterval(() => {
      fetchContestLeaderboard(inspectContestId)
        .then(setInspectLeaderboard)
        .catch(() => {});
      fetchContestSubmissions(inspectContestId)
        .then((d) => setInspectSubmissions(d.submissions || []))
        .catch(() => {});
    }, 12000);
    return () => clearInterval(id);
  }, [inspectContestId, inspectDetail?.contest?.status]);

  const refreshInspectLb = async () => {
    if (!inspectContestId) return;
    setRefreshingLb(true);
    try {
      const [lbData, subsData] = await Promise.all([
        fetchContestLeaderboard(inspectContestId),
        fetchContestSubmissions(inspectContestId),
      ]);
      setInspectLeaderboard(lbData);
      setInspectSubmissions(subsData.submissions || []);
    } finally {
      setRefreshingLb(false);
    }
  };

  const startEdit = async (c) => {
    setError("");
    setStatusMsg("");
    setInspectContestId(null);
    try {
      const detail = await fetchContestDetail(c.id);
      setEditingId(c.id);
      setTitle(detail.contest.title);
      setDescription(detail.contest.description || "");
      setStartTime(toLocalInputValue(detail.contest.startTime));
      setEndTime(toLocalInputValue(detail.contest.endTime));
      setWrongPenaltyMinutes(detail.contest.wrongPenaltyMinutes ?? 5);
      setWrongPointDeduction(detail.contest.wrongPointDeduction ?? 0.5);
      setSelectedProblems(
        (detail.problems || []).map((p) => ({
          problemId: p.id,
          points: p.points,
        }))
      );
      setProblemSearch("");
      setFormOpen(true);
    } catch (err) {
      setError(err.message || "Failed to load contest details");
    }
  };

  const toggleProblem = (probId) => {
    setSelectedProblems((prev) => {
      if (prev.some((item) => item.problemId === probId)) {
        return prev.filter((item) => item.problemId !== probId);
      }
      return [...prev, { problemId: probId, points: 4 }];
    });
  };

  const moveProblem = (idx, dir) => {
    setSelectedProblems((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const updateProblemPoints = (probId, pts) => {
    setSelectedProblems((prev) =>
      prev.map((item) =>
        item.problemId === probId ? { ...item, points: Number(pts) || 1 } : item
      )
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setStatusMsg("");
    try {
      const payload = {
        title,
        description,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        wrongPenaltyMinutes: Number(wrongPenaltyMinutes),
        wrongPointDeduction: Number(wrongPointDeduction),
        problems: selectedProblems,
      };
      if (editingId) {
        await updateContest(editingId, payload);
        setStatusMsg(`Updated contest "${title}".`);
      } else {
        await createContest(payload);
        setStatusMsg(`Created contest "${title}".`);
      }
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err.message || "Failed to save contest");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    setError("");
    setStatusMsg("");
    try {
      await deleteContest(c.id);
      setContests((prev) => prev.filter((item) => item.id !== c.id));
      if (editingId === c.id) setFormOpen(false);
      if (inspectContestId === c.id) setInspectContestId(null);
      setStatusMsg(`Deleted contest "${c.title}".`);
    } catch (err) {
      setError(err.message || "Failed to delete contest");
    }
  };

  const visibleContests = useMemo(() => {
    return contests.filter((c) => {
      if (onlyMine && !c.isCreatedByMe) return false;
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      return true;
    });
  }, [contests, onlyMine, statusFilter]);

  const counts = useMemo(() => {
    const base = onlyMine ? contests.filter((c) => c.isCreatedByMe) : contests;
    return {
      ALL: base.length,
      LIVE: base.filter((c) => c.status === "LIVE").length,
      UPCOMING: base.filter((c) => c.status === "UPCOMING").length,
      ENDED: base.filter((c) => c.status === "ENDED").length,
    };
  }, [contests, onlyMine]);

  const filteredBank = useMemo(() => {
    const q = problemSearch.trim().toLowerCase();
    if (!q) return problems;
    return problems.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.difficulty || "").toLowerCase().includes(q)
    );
  }, [problems, problemSearch]);

  // ── Contest Inspector View (Ongoing or Past Contest Leaderboard & Submissions) ──
  if (inspectContestId) {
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
            onClick={() => {
              setInspectContestId(null);
              onClearInitialContest?.();
            }}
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
                onClick={() => startEdit(c)}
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
              <button
                type="button"
                onClick={() => setInspectTab("leaderboard")}
                className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                  inspectTab === "leaderboard"
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Leaderboard ({inspectLeaderboard?.leaderboard?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab("problems")}
                className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                  inspectTab === "problems"
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Problems ({probs.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab("submissions")}
                className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                  inspectTab === "submissions"
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                All Submissions ({inspectSubmissions.length})
              </button>
            </div>

            {inspectTab === "leaderboard" && (
              <ContestLeaderboardTable
                leaderboardData={inspectLeaderboard}
                onRefresh={refreshInspectLb}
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

  return (
    <div className="space-y-5">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs">
            {[
              { id: "ALL", label: `All (${counts.ALL})` },
              { id: "LIVE", label: `Ongoing (${counts.LIVE})` },
              { id: "UPCOMING", label: `Upcoming (${counts.UPCOMING})` },
              { id: "ENDED", label: `Past (${counts.ENDED})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`px-3.5 py-1.5 rounded-full font-medium transition-all ${
                  statusFilter === item.id
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 px-3.5 py-2 rounded-full border border-white/[0.08] bg-[#13161c] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
            />
            Created by me
          </label>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="text-xs font-medium px-4 py-2 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 transition-colors"
        >
          + New Contest
        </button>
      </div>

      {statusMsg && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl px-4 py-3">
          {statusMsg}
        </div>
      )}
      {error && !formOpen && (
        <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Create / Edit Contest Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-white/[0.08] bg-[#13161c] p-6 space-y-5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
            <h2 className="text-sm font-semibold text-zinc-100">
              {editingId ? "Edit Contest" : "Create New Contest"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">Contest Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Contest 1"
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="4 algorithmic challenges in 90 minutes"
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">Start Time</label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">End Time</label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">Time Penalty per Wrong Submission (min)</label>
              <input
                type="number"
                min={0}
                value={wrongPenaltyMinutes}
                onChange={(e) => setWrongPenaltyMinutes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">Point Deduction per Wrong Submission</label>
              <input
                type="number"
                min={0}
                step="0.25"
                value={wrongPointDeduction}
                onChange={(e) => setWrongPointDeduction(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
          </div>

          {/* Selected Problems Order (Q1..Qn) */}
          {selectedProblems.length > 0 && (
            <div className="space-y-2">
              <label className="text-zinc-400 block">
                Contest Lineup ({selectedProblems.length} selected)
              </label>
              <div className="rounded-xl border border-white/[0.08] bg-[#0b0d11] divide-y divide-white/[0.06]">
                {selectedProblems.map((item, idx) => {
                  const prob = problems.find((p) => p.id === item.problemId);
                  return (
                    <div
                      key={item.problemId}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-white/[0.08] text-zinc-200">
                          Q{idx + 1}
                        </span>
                        <span className="text-zinc-100 truncate">
                          {prob?.title || item.problemId}
                        </span>
                        {prob?.difficulty && (
                          <span className="text-[11px] text-zinc-500">({prob.difficulty})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[11px] text-zinc-500">Pts:</span>
                        <input
                          type="number"
                          min={1}
                          value={item.points}
                          onChange={(e) => updateProblemPoints(item.problemId, e.target.value)}
                          className="w-16 px-2.5 py-1 rounded-full border border-white/10 bg-[#13161c] text-zinc-100 text-center"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveProblem(idx, -1)}
                          className="p-1.5 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                          title="Move up"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedProblems.length - 1}
                          onClick={() => moveProblem(idx, 1)}
                          className="p-1.5 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                          title="Move down"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProblem(item.problemId)}
                          className="px-2.5 py-1 rounded-full text-rose-400 hover:bg-rose-500/10"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Problem Bank Search & Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-zinc-400">Add Problems from Problem Bank</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={problemSearch}
                  onChange={(e) => setProblemSearch(e.target.value)}
                  placeholder="Search problems..."
                  className="pl-9 pr-4 py-1.5 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-200 w-60 focus:outline-none focus:border-emerald-500/40"
                />
              </div>
            </div>
            <div className="max-h-52 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#0b0d11] divide-y divide-white/[0.06]">
              {filteredBank.map((p) => {
                const picked = selectedProblems.some((s) => s.problemId === p.id);
                return (
                  <label
                    key={p.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={() => toggleProblem(p.id)}
                      />
                      <span className="text-zinc-200 truncate">{p.title}</span>
                      <span className="text-[11px] text-zinc-500">({p.difficulty})</span>
                    </div>
                    {picked && (
                      <span className="text-[10px] text-emerald-400">Selected</span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 font-medium disabled:opacity-60"
            >
              {saving && <Spinner size="sm" />}
              <span>{saving ? "Saving..." : editingId ? "Update Contest" : "Create Contest"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Contests List */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <span>
            {statusFilter === "ALL"
              ? "All Contests"
              : statusFilter === "LIVE"
              ? "Ongoing Contests"
              : statusFilter === "UPCOMING"
              ? "Upcoming Contests"
              : "Past Contests"}{" "}
            ({visibleContests.length})
          </span>
        </div>
        {loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : visibleContests.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            No contests found in this view. Click &quot;+ New Contest&quot; to create one.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {visibleContests.map((c) => (
              <div
                key={c.id}
                className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] text-xs transition-colors"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      {c.title}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        STATUS_BADGE[c.status] || STATUS_BADGE.ENDED
                      }`}
                    >
                      {c.status === "LIVE" ? "ONGOING" : c.status}
                    </span>
                    {c.isCreatedByMe && (
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                        Created by you
                      </span>
                    )}
                    {!c.isCreatedByMe && c.creatorUsername && (
                      <span className="text-[11px] text-zinc-500">by @{c.creatorUsername}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      {formatDateTime(c.startTime)} — {formatDateTime(c.endTime)} (
                      {formatDuration(c.startTime, c.endTime)})
                    </span>
                    <span>{c.problemCount} problems</span>
                    <span>{c.participantCount} participants</span>
                    <span>{c.submissionCount ?? 0} submissions</span>
                    <span>
                      -{c.wrongPointDeduction} pts / +{c.wrongPenaltyMinutes}m penalty
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setInspectContestId(c.id);
                      setInspectTab("leaderboard");
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-zinc-100 font-medium transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Leaderboard &amp; Details
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-200 hover:bg-white/[0.06] transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    className="px-3.5 py-1.5 rounded-full border border-rose-500/20 text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
