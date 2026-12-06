import { useEffect, useMemo, useState } from "react";
import { Search, Trophy, Users, FileCode2, Activity } from "lucide-react";
import {
  createProblem,
  updateProblem,
  deleteProblem,
  fetchAdminOverview,
  fetchContests,
} from "../lib/api";
import AdminContestManager from "./AdminContestManager";
import AdminUsersPanel from "./AdminUsersPanel";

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

const VERDICT_BADGE = {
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
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function AdminDashboard({
  problems,
  user,
  onProblemsChange,
}) {
  const [adminTab, setAdminTab] = useState("overview"); // overview | users | contests | problems
  const [overview, setOverview] = useState(null);
  const [overviewContests, setOverviewContests] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(true);

  const [deepLinkContestId, setDeepLinkContestId] = useState(null);
  const [autoCreateContest, setAutoCreateContest] = useState(false);
  const [deepLinkUserId, setDeepLinkUserId] = useState(null);

  // Problem CRUD state
  const [problemSearch, setProblemSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [starterLang, setStarterLang] = useState("cpp");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (adminTab !== "overview") return;
    let active = true;
    setOverviewLoading(true);
    Promise.all([fetchAdminOverview(), fetchContests()])
      .then(([ov, cData]) => {
        if (!active) return;
        setOverview(ov);
        setOverviewContests(cData.contests || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setOverviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminTab]);

  const openContestInTab = (contestId) => {
    setAutoCreateContest(false);
    setDeepLinkContestId(contestId);
    setAdminTab("contests");
  };

  const openNewContestInTab = () => {
    setDeepLinkContestId(null);
    setAutoCreateContest(true);
    setAdminTab("contests");
  };

  const openUserInTab = (userId) => {
    setDeepLinkUserId(userId);
    setAdminTab("users");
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

  const filteredProblems = useMemo(() => {
    const q = problemSearch.trim().toLowerCase();
    if (!q) return problems;
    return problems.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.difficulty || "").toLowerCase().includes(q)
    );
  }, [problems, problemSearch]);

  const totalTestcases = problems.reduce(
    (sum, p) => sum + (p.testcases?.length || 0),
    0
  );

  const liveContests = overviewContests.filter((c) => c.status === "LIVE");
  const pastContests = overviewContests.filter((c) => c.status === "ENDED");

  return (
    <div className="flex-1 overflow-y-auto bg-[#0f1115] text-zinc-200">
      <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#16181d] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-sm font-semibold text-zinc-100">Admin Panel</h1>
              <div className="text-[11px] text-zinc-500">
                Signed in as @{user?.username}
              </div>
            </div>
            <div className="flex items-center p-0.5 rounded-md bg-[#0f1115] border border-white/10 text-xs">
              {[
                { id: "overview", label: "Overview" },
                { id: "users", label: "Users" },
                { id: "contests", label: "Contests" },
                { id: "problems", label: "Questions" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAutoCreateContest(false);
                    setAdminTab(t.id);
                  }}
                  className={`px-3 py-1 rounded-[5px] font-medium transition-colors ${
                    adminTab === t.id
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {adminTab === "problems" && (
            <button
              type="button"
              onClick={startNew}
              className="text-xs font-medium px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
            >
              + New Problem
            </button>
          )}
          {adminTab === "overview" && (
            <button
              type="button"
              onClick={openNewContestInTab}
              className="text-xs font-medium px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
            >
              + New Contest
            </button>
          )}
        </div>

        {/* OVERVIEW TAB */}
        {adminTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setAdminTab("users")}
                className="text-left p-4 rounded-lg border border-white/10 bg-[#16181d] hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Total Users</span>
                  <Users className="w-3.5 h-3.5 text-zinc-400" />
                </div>
                <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
                  {overviewLoading ? "…" : overview?.users?.total ?? 0}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {overview?.users?.regular ?? 0} contestants · {overview?.users?.admins ?? 0} admins
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAdminTab("contests")}
                className="text-left p-4 rounded-lg border border-white/10 bg-[#16181d] hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Contests</span>
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-2xl font-semibold text-emerald-400 mt-1.5">
                  {overviewLoading ? "…" : overview?.contests?.live ?? 0} Live
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {overview?.contests?.upcoming ?? 0} upcoming · {overview?.contests?.past ?? 0} past
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAdminTab("problems")}
                className="text-left p-4 rounded-lg border border-white/10 bg-[#16181d] hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Question Bank</span>
                  <FileCode2 className="w-3.5 h-3.5 text-zinc-400" />
                </div>
                <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
                  {overview?.problems?.total ?? problems.length}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {overview?.problems?.easy ?? 0}E / {overview?.problems?.medium ?? 0}M /{" "}
                  {overview?.problems?.hard ?? 0}H
                </div>
              </button>

              <div className="p-4 rounded-lg border border-white/10 bg-[#16181d]">
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Total Submissions</span>
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-2xl font-semibold text-zinc-100 mt-1.5">
                  {overviewLoading ? "…" : overview?.submissions?.total ?? 0}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {overview?.submissions?.contestTotal ?? 0} contest ·{" "}
                  {overview?.submissions?.practiceTotal ?? 0} practice
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Ongoing & Past Contests Snapshot */}
              <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Ongoing &amp; Past Contests
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAdminTab("contests")}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Manage All →
                  </button>
                </div>
                <div className="divide-y divide-white/10">
                  {overviewLoading ? (
                    <div className="p-6 text-center text-xs text-zinc-500">Loading...</div>
                  ) : liveContests.length === 0 && pastContests.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500">
                      No ongoing or past contests yet.
                    </div>
                  ) : (
                    [...liveContests, ...pastContests].slice(0, 6).map((c) => (
                      <div
                        key={c.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-zinc-100 truncate">{c.title}</span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                c.status === "LIVE"
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  : "bg-zinc-800 text-zinc-400 border-white/10"
                              }`}
                            >
                              {c.status === "LIVE" ? "ONGOING" : "PAST"}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {c.participantCount} participants · {c.problemCount} problems
                            {c.creatorUsername ? ` · @${c.creatorUsername}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openContestInTab(c.id)}
                          className="px-2.5 py-1 rounded border border-white/10 text-zinc-200 hover:bg-zinc-800 flex-shrink-0"
                        >
                          Leaderboard
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Platform Activity */}
              <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Recent User Submissions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAdminTab("users")}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    All Users →
                  </button>
                </div>
                <div className="divide-y divide-white/10">
                  {overviewLoading ? (
                    <div className="p-6 text-center text-xs text-zinc-500">Loading...</div>
                  ) : !overview?.recentActivity?.length ? (
                    <div className="p-6 text-center text-xs text-zinc-500">
                      No submissions recorded yet.
                    </div>
                  ) : (
                    overview.recentActivity.slice(0, 8).map((a) => (
                      <div
                        key={`${a.source}-${a.id}`}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openUserInTab(a.userId)}
                              className="font-medium text-zinc-100 hover:text-emerald-400"
                            >
                              @{a.username}
                            </button>
                            <span className="text-zinc-500">→</span>
                            <span className="text-zinc-300 truncate">{a.problemTitle}</span>
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {a.source === "contest" ? `Contest: ${a.contestTitle}` : "Practice"} ·{" "}
                            {a.language.toUpperCase()} · {formatDateTime(a.submittedAt)}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border flex-shrink-0 ${
                            VERDICT_BADGE[a.verdict] ||
                            "bg-zinc-800 text-zinc-300 border-white/10"
                          }`}
                        >
                          {a.verdict}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* USERS TAB */}
        {adminTab === "users" && (
          <AdminUsersPanel
            initialUserId={deepLinkUserId}
            onClearInitialUser={() => setDeepLinkUserId(null)}
            onInspectContest={openContestInTab}
          />
        )}

        {/* CONTESTS TAB */}
        {adminTab === "contests" && (
          <AdminContestManager
            problems={problems}
            initialContestId={deepLinkContestId}
            autoCreate={autoCreateContest}
            onClearInitialContest={() => {
              setDeepLinkContestId(null);
              setAutoCreateContest(false);
            }}
            onInspectUser={openUserInTab}
          />
        )}

        {/* QUESTIONS TAB */}
        {adminTab === "problems" && (
          <>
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
                      <option value="c">C</option>
                      <option value="python">Python</option>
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
                          testcases: [...prev.testcases, { input: "", expectedOutput: "" }],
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

            <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  All Problems ({filteredProblems.length})
                </h2>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={problemSearch}
                    onChange={(e) => setProblemSearch(e.target.value)}
                    placeholder="Search problems..."
                    className="pl-8 pr-3 py-1 rounded border border-white/10 bg-[#0f1115] text-xs text-zinc-200 w-56"
                  />
                </div>
              </div>

              {filteredProblems.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No problems found. Click &quot;+ New Problem&quot; to add one.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredProblems.map((p) => (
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
