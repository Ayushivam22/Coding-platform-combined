import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye } from "lucide-react";
import {
  fetchContests,
  fetchContestDetail,
  fetchContestLeaderboard,
  fetchContestSubmissions,
  createContest,
  updateContest,
  deleteContest,
} from "../lib/api";
import { TableSkeleton } from "./Loaders";
import { formatDateTime, formatDuration } from "../lib/formatters";
import ContestForm from "./admin/ContestForm";
import ContestInspector from "./admin/ContestInspector";

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-zinc-800 text-zinc-400 border-white/10",
};

function toLocalInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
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
  const [statusFilter, setStatusFilter] = useState("ALL");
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
  const [selectedProblems, setSelectedProblems] = useState([]);

  const [inspectContestId, setInspectContestId] = useState(initialContestId);
  const [inspectTab, setInspectTab] = useState("leaderboard");
  const [inspectDetail, setInspectDetail] = useState(null);
  const [inspectLeaderboard, setInspectLeaderboard] = useState(null);
  const [inspectSubmissions, setInspectSubmissions] = useState([]);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [refreshingLb, setRefreshingLb] = useState(false);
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
    setFormOpen(true);
    setError("");
    setStatusMsg("");
  }, [problems]);

  useEffect(() => {
    if (autoCreate) startNew();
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
      fetchContestLeaderboard(inspectContestId).then(setInspectLeaderboard).catch(() => {});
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
      setFormOpen(true);
    } catch (err) {
      setError(err.message || "Failed to load contest details");
    }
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

  const visibleContests = useMemo(
    () =>
      contests.filter((c) => {
        if (onlyMine && !c.isCreatedByMe) return false;
        if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
        return true;
      }),
    [contests, onlyMine, statusFilter]
  );

  const counts = useMemo(() => {
    const base = onlyMine ? contests.filter((c) => c.isCreatedByMe) : contests;
    return {
      ALL: base.length,
      LIVE: base.filter((c) => c.status === "LIVE").length,
      UPCOMING: base.filter((c) => c.status === "UPCOMING").length,
      ENDED: base.filter((c) => c.status === "ENDED").length,
    };
  }, [contests, onlyMine]);

  if (inspectContestId) {
    return (
      <ContestInspector
        inspectDetail={inspectDetail}
        inspectLeaderboard={inspectLeaderboard}
        inspectSubmissions={inspectSubmissions}
        inspectLoading={inspectLoading}
        inspectTab={inspectTab}
        setInspectTab={setInspectTab}
        refreshingLb={refreshingLb}
        nowMs={nowMs}
        error={error}
        onBack={() => {
          setInspectContestId(null);
          onClearInitialContest?.();
        }}
        onEdit={startEdit}
        onRefreshLb={refreshInspectLb}
        onInspectUser={onInspectUser}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs overflow-x-auto max-w-full">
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

      {formOpen && (
        <ContestForm
          editingId={editingId}
          title={title}
          setTitle={setTitle}
          description={description}
          setDescription={setDescription}
          startTime={startTime}
          setStartTime={setStartTime}
          endTime={endTime}
          setEndTime={setEndTime}
          wrongPenaltyMinutes={wrongPenaltyMinutes}
          setWrongPenaltyMinutes={setWrongPenaltyMinutes}
          wrongPointDeduction={wrongPointDeduction}
          setWrongPointDeduction={setWrongPointDeduction}
          selectedProblems={selectedProblems}
          setSelectedProblems={setSelectedProblems}
          problems={problems}
          saving={saving}
          error={error}
          onSave={handleSave}
          onCancel={() => setFormOpen(false)}
        />
      )}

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
