import { useMemo, useState } from "react";
import { Search, ChevronUp, ChevronDown } from "lucide-react";
import { Spinner } from "../Loaders";

export default function ContestForm({
  editingId,
  title,
  setTitle,
  description,
  setDescription,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  wrongPenaltyMinutes,
  setWrongPenaltyMinutes,
  wrongPointDeduction,
  setWrongPointDeduction,
  selectedProblems,
  setSelectedProblems,
  problems = [],
  saving,
  error,
  onSave,
  onCancel,
}) {
  const [problemSearch, setProblemSearch] = useState("");

  const filteredBank = useMemo(() => {
    const q = problemSearch.trim().toLowerCase();
    if (!q) return problems;
    return problems.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.difficulty || "").toLowerCase().includes(q)
    );
  }, [problems, problemSearch]);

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

  return (
    <form
      onSubmit={onSave}
      className="rounded-2xl border border-white/[0.08] bg-[#13161c] p-6 space-y-5 text-xs"
    >
      <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
        <h2 className="text-sm font-semibold text-zinc-100">
          {editingId ? "Edit Contest" : "Create New Contest"}
        </h2>
        <button
          type="button"
          onClick={onCancel}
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
            placeholder="Enter contest title"
            className="w-full px-3.5 py-2 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-zinc-400 block">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter contest description"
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
                  className="px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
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

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-zinc-400">Add Problems from Problem Bank</label>
          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={problemSearch}
              onChange={(e) => setProblemSearch(e.target.value)}
              placeholder="Search problems..."
              className="pl-9 pr-4 py-1.5 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-200 w-full sm:w-60 focus:outline-none focus:border-emerald-500/40"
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
                {picked && <span className="text-[10px] text-emerald-400">Selected</span>}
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
          onClick={onCancel}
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
  );
}
