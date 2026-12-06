import { useEffect, useState } from "react";
import {
  fetchContests,
  fetchContestDetail,
  createContest,
  updateContest,
  deleteContest,
} from "../lib/api";

function toLocalInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminContestManager({ problems = [] }) {
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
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

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchContests();
      setContests(data.contests || []);
    } catch (err) {
      setError(err.message || "Failed to load contests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const startNew = () => {
    const now = new Date();
    const in90Min = new Date(now.getTime() + 90 * 60000);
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
  };

  const startEdit = async (c) => {
    setError("");
    setStatusMsg("");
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

  const toggleProblem = (probId) => {
    setSelectedProblems((prev) => {
      if (prev.some((item) => item.problemId === probId)) {
        return prev.filter((item) => item.problemId !== probId);
      }
      return [...prev, { problemId: probId, points: 4 }];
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
      setStatusMsg(`Deleted contest "${c.title}".`);
    } catch (err) {
      setError(err.message || "Failed to delete contest");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-xs text-zinc-400">
          Create timed contests, assign problems with point weights, and configure wrong-submission penalties.
        </div>
        <button
          type="button"
          onClick={startNew}
          className="text-xs font-medium px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white"
        >
          + New Contest
        </button>
      </div>

      {statusMsg && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-md px-3.5 py-2">
          {statusMsg}
        </div>
      )}
      {error && !formOpen && (
        <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3.5 py-2">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-white/10 bg-[#16181d] p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-sm font-semibold text-zinc-100">
              {editingId ? "Edit Contest" : "Create New Contest"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-2.5 py-1 rounded border border-white/10 text-zinc-400 hover:text-zinc-200"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-zinc-400 block">Contest Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Contest 1"
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-zinc-400 block">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="4 algorithmic challenges in 90 minutes"
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-zinc-400 block">Start Time</label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-zinc-400 block">End Time</label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-zinc-400 block">Time Penalty per Wrong Submission (min)</label>
              <input
                type="number"
                min={0}
                value={wrongPenaltyMinutes}
                onChange={(e) => setWrongPenaltyMinutes(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-zinc-400 block">Point Deduction per Wrong Submission</label>
              <input
                type="number"
                min={0}
                step="0.25"
                value={wrongPointDeduction}
                onChange={(e) => setWrongPointDeduction(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-zinc-400 block">
              Select Problems & Points ({selectedProblems.length} selected)
            </label>
            <div className="max-h-56 overflow-y-auto rounded-md border border-white/10 bg-[#0f1115] divide-y divide-white/10">
              {problems.map((p) => {
                const picked = selectedProblems.find((s) => s.problemId === p.id);
                return (
                  <div
                    key={p.id}
                    className="px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={Boolean(picked)}
                        onChange={() => toggleProblem(p.id)}
                      />
                      <span className="text-zinc-200 truncate">{p.title}</span>
                      <span className="text-[11px] text-zinc-500">({p.difficulty})</span>
                    </label>
                    {picked && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-zinc-500">Pts:</span>
                        <input
                          type="number"
                          min={1}
                          value={picked.points}
                          onChange={(e) => updateProblemPoints(p.id, e.target.value)}
                          className="w-16 px-2 py-0.5 rounded border border-white/10 bg-[#16181d] text-zinc-100"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50"
            >
              {saving ? "Saving..." : editingId ? "Update Contest" : "Create Contest"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          All Contests
        </div>
        {loading ? (
          <div className="p-6 text-center text-xs text-zinc-500">Loading contests...</div>
        ) : contests.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No contests created yet. Click &quot;+ New Contest&quot; to create one.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {contests.map((c) => (
              <div
                key={c.id}
                className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      {c.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full border border-white/10 bg-[#0f1115] text-zinc-300">
                      {c.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {c.problemCount} problems · {c.participantCount} participants · -{c.wrongPointDeduction} pts / +{c.wrongPenaltyMinutes}m penalty
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="px-3 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c)}
                    className="px-3 py-1 rounded-md border border-rose-500/20 text-rose-400 hover:bg-rose-500/10"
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
