import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { createProblem, updateProblem, deleteProblem, fetchProblems } from "../lib/api";
import Dropdown from "./Dropdown";
import { Spinner, TableSkeleton } from "./Loaders";

const DEFAULT_STARTER_CODE = {
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n`,
  c: `#include <stdio.h>\n\nint main() {\n    return 0;\n}\n`,
  python: `import sys\n`,
};

const EMPTY_FORM = {
  title: "",
  difficulty: "Easy",
  description: "",
  starterCode: { ...DEFAULT_STARTER_CODE },
  testcases: [{ input: "", expectedOutput: "" }],
};

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export default function AdminQuestionsPage({ problems = [], onProblemsChange }) {
  const [problemSearch, setProblemSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [starterLang, setStarterLang] = useState("cpp");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) {
        setFormOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, saving]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError("");
    try {
      const list = await fetchProblems();
      onProblemsChange(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to refresh problems");
    } finally {
      setRefreshing(false);
    }
  };

  const startNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      starterCode: { ...DEFAULT_STARTER_CODE },
      testcases: [{ input: "", expectedOutput: "" }],
    });
    setFormOpen(true);
    setError("");
    setStatusMsg("");
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({
      title: p.title || "",
      difficulty: p.difficulty || "Easy",
      description: p.description || "",
      starterCode: {
        ...DEFAULT_STARTER_CODE,
        ...(p.starterCode || {}),
      },
      testcases: p.testcases?.length
        ? p.testcases.map((tc) => ({ ...tc }))
        : [{ input: "", expectedOutput: "" }],
    });
    setFormOpen(true);
    setError("");
    setStatusMsg("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setStatusMsg("");
    try {
      if (editingId) {
        const updated = await updateProblem(editingId, {
          title: form.title,
          difficulty: form.difficulty,
          description: form.description,
          starterCode: form.starterCode,
          testcases: form.testcases,
        });
        onProblemsChange(problems.map((p) => (p.id === editingId ? updated : p)));
        setStatusMsg(`Updated "${updated.title}".`);
      } else {
        const created = await createProblem({
          title: form.title,
          difficulty: form.difficulty,
          description: form.description,
          starterCode: form.starterCode,
          testcases: form.testcases,
        });
        onProblemsChange([...problems, created]);
        setStatusMsg(`Created "${created.title}".`);
      }
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setError(err.message || "Failed to save problem");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    setError("");
    setStatusMsg("");
    setDeletingId(p.id);
    try {
      await deleteProblem(p.id);
      onProblemsChange(problems.filter((item) => item.id !== p.id));
      if (editingId === p.id) {
        setFormOpen(false);
        setEditingId(null);
      }
      setStatusMsg(`Deleted "${p.title}".`);
    } catch (err) {
      setError(err.message || "Failed to delete problem");
    } finally {
      setDeletingId(null);
    }
  };

  const updateTestcase = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      testcases: prev.testcases.map((tc, i) =>
        i === idx ? { ...tc, [field]: val } : tc
      ),
    }));
  };

  const filteredProblems = useMemo(() => {
    const q = problemSearch.trim().toLowerCase();
    return problems.filter((p) => {
      if (difficultyFilter !== "ALL" && p.difficulty !== difficultyFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !(p.description || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [problems, problemSearch, difficultyFilter]);

  const totalTestcases = problems.reduce(
    (sum, p) => sum + (p.testcases?.length || 0),
    0
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-6 sm:space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Question Setter
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Create, edit, and manage coding problems, starter templates, and testcases.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full border border-white/10 bg-[#13161c] text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Sync Bank
            </button>
            <button
              type="button"
              onClick={startNew}
              className="text-xs font-medium px-4 py-2 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 transition-colors"
            >
              + New Problem
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl border border-white/[0.07] bg-[#13161c]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Total Problems
            </div>
            <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
              {problems.length}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-white/[0.07] bg-[#13161c]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Easy
            </div>
            <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
              {problems.filter((p) => p.difficulty === "Easy").length}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-white/[0.07] bg-[#13161c]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Medium / Hard
            </div>
            <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
              {problems.filter((p) => p.difficulty !== "Easy").length}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-white/[0.07] bg-[#13161c]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Total Testcases
            </div>
            <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
              {totalTestcases}
            </div>
          </div>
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

        {/* Create / Edit Problem Modal */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !saving) {
                setFormOpen(false);
              }
            }}
          >
            <form
              onSubmit={handleSave}
              className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border border-white/10 bg-[#13161c] shadow-2xl overflow-hidden text-xs"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 flex items-center justify-between border-b border-white/[0.07] flex-shrink-0">
                <div>
                  <h2 className="text-base font-semibold text-zinc-100">
                    {editingId ? "Edit Problem" : "Create New Problem"}
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Configure statement, starter code, and testcases.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="p-2 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-zinc-400 block">Title</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Enter problem title"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-zinc-400 block">Difficulty</label>
                    <Dropdown
                      value={form.difficulty}
                      onChange={(val) => setForm({ ...form, difficulty: val })}
                      className="w-full"
                      options={[
                        { value: "Easy", label: "Easy" },
                        { value: "Medium", label: "Medium" },
                        { value: "Hard", label: "Hard" },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-zinc-400 block">Description</label>
                  <textarea
                    required
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Write the problem statement, input format, and constraints..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 focus:outline-none focus:border-emerald-500/40"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-zinc-400">Starter Code</label>
                    <Dropdown
                      size="sm"
                      align="right"
                      value={starterLang}
                      onChange={setStarterLang}
                      options={[
                        { value: "cpp", label: "C++" },
                        { value: "c", label: "C" },
                        { value: "python", label: "Python" },
                      ]}
                    />
                  </div>
                  <textarea
                    rows={5}
                    value={form.starterCode?.[starterLang] || ""}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        starterCode: {
                          ...prev.starterCode,
                          [starterLang]: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 font-mono focus:outline-none focus:border-emerald-500/40"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-zinc-400">Testcases ({form.testcases.length})</label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          testcases: [...prev.testcases, { input: "", expectedOutput: "" }],
                        }))
                      }
                      className="px-3.5 py-1.5 rounded-full border border-white/10 hover:bg-white/[0.06]"
                    >
                      + Add Testcase
                    </button>
                  </div>
                  {form.testcases.map((tc, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl border border-white/[0.07] bg-[#0b0d11]"
                    >
                      <textarea
                        rows={2}
                        placeholder="Input"
                        value={tc.input}
                        onChange={(e) => updateTestcase(idx, "input", e.target.value)}
                        className="p-2.5 rounded-xl border border-white/10 bg-[#13161c] text-zinc-100 font-mono"
                      />
                      <div className="flex gap-2">
                        <textarea
                          rows={2}
                          placeholder="Expected Output"
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            updateTestcase(idx, "expectedOutput", e.target.value)
                          }
                          className="flex-1 p-2.5 rounded-xl border border-white/10 bg-[#13161c] text-zinc-100 font-mono"
                        />
                        {form.testcases.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                testcases: prev.testcases.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-rose-400 px-2 hover:text-rose-300"
                            title="Remove testcase"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {error && (
                  <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
                    {error}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 flex justify-end gap-2.5 border-t border-white/[0.07] bg-[#0f1217] flex-shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 font-medium disabled:opacity-60"
                >
                  {saving && <Spinner size="sm" />}
                  <span>
                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Update Problem"
                      : "Create Problem"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Problem Bank List */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Question Bank ({filteredProblems.length})
              </h2>
              <div className="inline-flex items-center p-1 rounded-full bg-[#0b0d11] border border-white/[0.08] text-xs">
                {["ALL", "Easy", "Medium", "Hard"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficultyFilter(d)}
                    className={`px-3 py-1 rounded-full transition-all ${
                      difficultyFilter === d
                        ? "bg-white/[0.1] text-zinc-100 font-medium"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {d === "ALL" ? "All" : d}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={problemSearch}
                onChange={(e) => setProblemSearch(e.target.value)}
                placeholder="Search problems..."
                className="pl-9 pr-4 py-1.5 rounded-full border border-white/10 bg-[#0b0d11] text-xs text-zinc-200 w-full sm:w-64 focus:outline-none focus:border-emerald-500/40"
              />
            </div>
          </div>

          {refreshing ? (
            <TableSkeleton rows={6} cols={4} />
          ) : filteredProblems.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No problems found. Click &quot;+ New Problem&quot; to add one.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredProblems.map((p) => (
                <div
                  key={p.id}
                  className="px-4 sm:px-6 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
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
                      <span className="text-[11px] text-zinc-500">
                        {p.testcases?.length || 0} testcases
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 truncate">
                      {p.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="text-xs px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-200 hover:bg-white/[0.06] transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p)}
                      className="inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full border border-rose-500/20 text-rose-400 hover:bg-rose-500/10 disabled:opacity-50 transition-colors"
                    >
                      {deletingId === p.id && <Spinner size="sm" />}
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
