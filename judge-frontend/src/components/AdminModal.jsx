import { useState } from "react";
import { createProblem, updateProblem, deleteProblem } from "../lib/api";

const EMPTY_FORM = {
  id: "",
  title: "",
  difficulty: "Easy",
  timeLimitMs: 2000, memoryLimitMb: 256, publicationStatus: "published",
  description: "",
  testcases: [{ input: "", expectedOutput: "", isSample: false }],
};

export default function AdminModal({ problems, onClose, onProblemsChange }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({
      id: p.id,
      title: p.title,
      difficulty: p.difficulty || "Easy",
      timeLimitMs: p.timeLimitMs || 2000, memoryLimitMb: p.memoryLimitMb || 256, publicationStatus: p.publicationStatus || "published",
      description: p.description || "",
      testcases: p.testcases?.length
        ? p.testcases.map((tc) => ({ ...tc }))
        : [{ input: "", expectedOutput: "", isSample: false }],
    });
    setError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingId) {
        const updated = await updateProblem(editingId, {
          title: form.title,
          difficulty: form.difficulty,
          timeLimitMs: form.timeLimitMs, memoryLimitMb: form.memoryLimitMb, publicationStatus: form.publicationStatus,
          description: form.description,
          testcases: form.testcases,
        });
        onProblemsChange(problems.map((p) => (p.id === editingId ? updated : p)));
      } else {
        const created = await createProblem({
          title: form.title,
          difficulty: form.difficulty,
          timeLimitMs: form.timeLimitMs, memoryLimitMb: form.memoryLimitMb, publicationStatus: form.publicationStatus,
          description: form.description,
          testcases: form.testcases,
          starterCode: {
            cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n`,
            python: `import sys\n`,
          },
        });
        onProblemsChange([...problems, created]);
      }
      startNew();
    } catch (err) {
      setError(err.message || "Failed to save problem");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await deleteProblem(id);
      onProblemsChange(problems.filter((p) => p.id !== id));
      if (editingId === id) startNew();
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4">
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-lg border border-white/10 bg-[#16181d] text-zinc-200 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">
            Admin · Manage Questions & Testcases
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2 border-r border-white/10 pr-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-zinc-400">Questions</span>
              <button
                type="button"
                onClick={startNew}
                className="text-[11px] px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                + New
              </button>
            </div>
            {problems.map((p) => (
              <div
                key={p.id}
                className={`p-2.5 rounded-md border text-xs flex items-center justify-between gap-2 ${
                  editingId === p.id
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-white/10 bg-[#0f1115]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="text-left truncate flex-1 hover:text-zinc-100"
                >
                  {p.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id)}
                  className="text-[11px] text-rose-400 hover:text-rose-300"
                >
                  Del
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleSave} className="md:col-span-2 space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-zinc-400 block">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-zinc-400 block">Difficulty</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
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
                className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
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
                  className="px-2 py-0.5 rounded border border-white/10 hover:bg-zinc-800"
                >
                  + Add Case
                </button>
              </div>
              {form.testcases.map((tc, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 p-2 rounded border border-white/10 bg-[#0f1115]">
                  <textarea
                    rows={2}
                    placeholder="Input"
                    value={tc.input}
                    onChange={(e) => updateTestcase(idx, "input", e.target.value)}
                    className="p-1.5 rounded border border-white/10 bg-[#16181d] text-zinc-100 font-mono"
                  />
                  <div className="flex gap-1.5">
                    <textarea
                      rows={2}
                      placeholder="Expected Output"
                      value={tc.expectedOutput}
                      onChange={(e) => updateTestcase(idx, "expectedOutput", e.target.value)}
                      className="flex-1 p-1.5 rounded border border-white/10 bg-[#16181d] text-zinc-100 font-mono"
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
                        className="text-rose-400 px-1.5 hover:text-rose-300"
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
              <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded px-3 py-1.5">
                {error}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50"
              >
                {saving ? "Saving..." : editingId ? "Update Question" : "Create Question"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
