import { useState } from "react";
import { createProblem, updateProblem, deleteProblem } from "../lib/api";
import AdminContestManager from "./AdminContestManager";

const DEFAULT_STARTER_CODE = {
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n`,
  python: `import sys\n`,
  javascript: `const fs = require("fs");\n`,
  java: `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n    }\n}\n`,
};

const EMPTY_FORM = {
  title: "",
  difficulty: "Easy",
  timeLimitMs: 2000, memoryLimitMb: 256, publicationStatus: "published",
  description: "",
  starterCode: { ...DEFAULT_STARTER_CODE },
  testcases: [{ input: "", expectedOutput: "", isSample: false }],
};

const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export default function AdminDashboard({
  problems,
  user,
  onBack,
  onLogout,
  onProblemsChange,
}) {
  const [adminTab, setAdminTab] = useState("problems");
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [starterLang, setStarterLang] = useState("cpp");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const startNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      starterCode: { ...DEFAULT_STARTER_CODE },
      testcases: [{ input: "", expectedOutput: "", isSample: false }],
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
      timeLimitMs: p.timeLimitMs || 2000, memoryLimitMb: p.memoryLimitMb || 256, publicationStatus: p.publicationStatus || "published",
      description: p.description || "",
      starterCode: {
        ...DEFAULT_STARTER_CODE,
        ...(p.starterCode || {}),
      },
      testcases: p.testcases?.length
        ? p.testcases.map((tc) => ({ ...tc }))
        : [{ input: "", expectedOutput: "", isSample: false }],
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
          timeLimitMs: form.timeLimitMs, memoryLimitMb: form.memoryLimitMb, publicationStatus: form.publicationStatus,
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
          timeLimitMs: form.timeLimitMs, memoryLimitMb: form.memoryLimitMb, publicationStatus: form.publicationStatus,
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

  const totalTestcases = problems.reduce(
    (sum, p) => sum + (p.testcases?.length || 0),
    0
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#0f1115] text-zinc-200">
      <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#16181d] px-4 py-3">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100">Admin Dashboard</h1>
            <div className="flex items-center p-0.5 rounded-md bg-[#0f1115] border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setAdminTab("problems")}
                className={`px-2.5 py-1 rounded-[5px] font-medium transition-colors ${
                  adminTab === "problems" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Questions
              </button>
              <button
                type="button"
                onClick={() => setAdminTab("contests")}
                className={`px-2.5 py-1 rounded-[5px] font-medium transition-colors ${
                  adminTab === "contests" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Contests
              </button>
            </div>
          </div>

          {adminTab === "problems" && (
            <button
              type="button"
              onClick={startNew}
              className="text-xs font-medium px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
            >
              + New Problem
            </button>
          )}
        </div>
        {adminTab === "contests" ? (
          <AdminContestManager problems={problems} />
        ) : (
          <>
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Total Problems
            </div>
            <div className="text-xl font-semibold text-zinc-100 mt-1">
              {problems.length}
            </div>
          </div>
          <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Easy
            </div>
            <div className="text-xl font-semibold text-emerald-400 mt-1">
              {problems.filter((p) => p.difficulty === "Easy").length}
            </div>
          </div>
          <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Medium / Hard
            </div>
            <div className="text-xl font-semibold text-amber-400 mt-1">
              {problems.filter((p) => p.difficulty !== "Easy").length}
            </div>
          </div>
          <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Total Testcases
            </div>
            <div className="text-xl font-semibold text-zinc-100 mt-1">
              {totalTestcases}
            </div>
          </div>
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

        {/* Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSave}
            className="rounded-lg border border-white/10 bg-[#16181d] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-sm font-semibold text-zinc-100">
                {editingId ? `Edit Problem` : "Create New Problem"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-2.5 py-1 rounded border border-white/10 text-zinc-400 hover:text-zinc-200"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-zinc-400 block">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-zinc-400 block">Difficulty</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 focus:outline-none focus:border-zinc-500"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-zinc-400 block">Description</label>
              <textarea
                required
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-zinc-400">Starter Code</label>
                <select
                  value={starterLang}
                  onChange={(e) => setStarterLang(e.target.value)}
                  className="px-2 py-0.5 rounded border border-white/10 bg-[#0f1115] text-zinc-200"
                >
                  <option value="cpp">C++</option>
                  <option value="python">Python</option>
                  <option value="javascript">JavaScript</option>
                  <option value="java">Java</option>
                </select>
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
                className="w-full px-3 py-2 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 font-mono focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-zinc-400">Testcases</label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      testcases: [...prev.testcases, { input: "", expectedOutput: "", isSample: false }],
                    }))
                  }
                  className="px-2.5 py-1 rounded border border-white/10 hover:bg-zinc-800"
                >
                  + Add Testcase
                </button>
              </div>
              {form.testcases.map((tc, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-md border border-white/10 bg-[#0f1115]"
                >
                  <textarea
                    rows={2}
                    placeholder="Input"
                    value={tc.input}
                    onChange={(e) => updateTestcase(idx, "input", e.target.value)}
                    className="p-2 rounded border border-white/10 bg-[#16181d] text-zinc-100 font-mono"
                  />
                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      placeholder="Expected Output"
                      value={tc.expectedOutput}
                      onChange={(e) =>
                        updateTestcase(idx, "expectedOutput", e.target.value)
                      }
                      className="flex-1 p-2 rounded border border-white/10 bg-[#16181d] text-zinc-100 font-mono"
                    />
                    <label className="flex items-center gap-2 text-xs text-zinc-300">
                      <input type="checkbox" checked={tc.isSample === true}
                        onChange={e => updateTestcase(idx, 'isSample', e.target.checked)} />
                      Public sample
                    </label>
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

            <div className="grid grid-cols-3 gap-3 text-xs">
              <label>Time limit (ms)<input type="number" min="100" max="5000" value={form.timeLimitMs}
                onChange={e => setForm(prev => ({ ...prev, timeLimitMs: Number(e.target.value) }))}
                className="w-full p-2 bg-zinc-900 border border-white/10 rounded" /></label>
              <label>Memory cap (MB)<input type="number" min="32" max="512" value={form.memoryLimitMb}
                onChange={e => setForm(prev => ({ ...prev, memoryLimitMb: Number(e.target.value) }))}
                className="w-full p-2 bg-zinc-900 border border-white/10 rounded" /></label>
              <label>Status<select value={form.publicationStatus}
                onChange={e => setForm(prev => ({ ...prev, publicationStatus: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-white/10 rounded">
                <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
              </select></label>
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
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Problem"
                  : "Create Problem"}
              </button>
            </div>
          </form>
        )}

        {/* Problems Table */}
        <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              All Problems
            </h2>
          </div>

          {problems.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">
              No problems found. Click "+ New Problem" to add one.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {problems.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2.5">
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
                      className="text-xs px-3 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="text-xs px-3 py-1 rounded-md border border-rose-500/20 text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
          </>
        )}
      </main>
    </div>
  );
}
