import { useEffect, useState } from "react";
import { fetchUserProfile, updateUserProfile } from "../lib/api";

const VERDICT_BADGE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

const LANG_LABEL = {
  cpp: "C++",
  python: "Python",
  javascript: "JavaScript",
  java: "Java",
};

function formatDate(ts) {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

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

export default function UserDashboard({
  user,
  problems = [],
  submissions = [],
  onBack,
  onAdminOpen,
  onLogout,
  onOpenSubmission,
}) {
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchUserProfile()
      .then((data) => {
        if (active) {
          setProfileData(data);
          setDisplayName(data?.user?.displayName || "");
          setBio(data?.user?.bio || "");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg("");
    try {
      const updatedUser = await updateUserProfile({ displayName, bio });
      setProfileData((prev) => ({
        ...(prev || {}),
        user: updatedUser,
      }));
      setEditingProfile(false);
      setProfileMsg("Profile saved.");
    } catch (err) {
      setProfileMsg(err.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  // Compute fallback stats from local submissions if /api/profile hasn't loaded
  const fallbackSolvedIds = [
    ...new Set(
      submissions.filter((s) => s.verdict === "ACCEPTED").map((s) => s.problemId)
    ),
  ];
  const fallbackAccepted = submissions.filter(
    (s) => s.verdict === "ACCEPTED"
  ).length;
  const fallbackLangCounts = Object.entries(
    submissions.reduce((acc, s) => {
      acc[s.language] = (acc[s.language] || 0) + 1;
      return acc;
    }, {})
  ).map(([language, count]) => ({ language, count }));

  const profileUser = profileData?.user || user;
  const totalSubmissions =
    profileData?.stats?.totalSubmissions ?? submissions.length;
  const acceptedSubmissions =
    profileData?.stats?.acceptedSubmissions ?? fallbackAccepted;
  const solvedIds = new Set(
    profileData?.stats?.solvedProblemIds ?? fallbackSolvedIds
  );
  const problemsSolved =
    profileData?.stats?.problemsSolved ?? solvedIds.size;
  const languages = profileData?.stats?.languages ?? fallbackLangCounts;
  const recentSubmissions =
    profileData?.recentSubmissions ?? submissions.slice(0, 15);

  const acceptanceRate =
    totalSubmissions > 0
      ? Math.round((acceptedSubmissions / totalSubmissions) * 100)
      : 0;

  const totalProblems = problems.length;
  const solvedPct =
    totalProblems > 0 ? Math.round((problemsSolved / totalProblems) * 100) : 0;

  const difficultyBreakdown = ["Easy", "Medium", "Hard"].map((diff) => {
    const group = problems.filter((p) => (p.difficulty || "Easy") === diff);
    const solved = group.filter((p) => solvedIds.has(p.id)).length;
    return { diff, total: group.length, solved };
  });

  // SVG Ring math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (solvedPct / 100) * circumference;

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0f1115] text-zinc-200 overflow-hidden">
      {/* Top Bar */}
      <header className="h-11 px-4 flex items-center justify-between border-b border-white/10 bg-[#16181d] flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            ← Back to IDE
          </button>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-[13px] font-semibold text-zinc-100">
            Profile Dashboard
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === "admin" && (
            <button
              type="button"
              onClick={onAdminOpen}
              className="text-xs px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-rose-300 hover:bg-zinc-800 transition-colors"
          >
            Logout ({profileUser?.username})
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 max-w-6xl w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Profile & Language Stats */}
          <div className="lg:col-span-4 space-y-5">
            {/* Profile Card */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-lg font-semibold uppercase flex-shrink-0">
                    {(profileUser?.displayName || profileUser?.username)?.[0] || "U"}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="text-base font-semibold text-zinc-100 truncate">
                        {profileUser?.displayName || profileUser?.username}
                      </h1>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border uppercase tracking-wide ${
                          profileUser?.role === "admin"
                            ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                            : "bg-zinc-800 text-zinc-300 border-white/10"
                        }`}
                      >
                        {profileUser?.role}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      @{profileUser?.username} · Joined {formatDate(profileUser?.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile((v) => !v);
                    setProfileMsg("");
                  }}
                  className="text-[11px] px-2 py-1 rounded border border-white/10 text-zinc-300 hover:bg-zinc-800 flex-shrink-0"
                >
                  {editingProfile ? "Cancel" : "Edit"}
                </button>
              </div>

              {profileUser?.bio && !editingProfile && (
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {profileUser.bio}
                </p>
              )}

              {editingProfile && (
                <form onSubmit={handleSaveProfile} className="space-y-2.5 pt-2 border-t border-white/10 text-xs">
                  <div className="space-y-1">
                    <label className="text-zinc-400 block">Display Name</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-zinc-400 block">Bio</label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Short bio..."
                      className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium disabled:opacity-50"
                  >
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </form>
              )}

              {profileMsg && (
                <div className="text-[11px] text-emerald-400">{profileMsg}</div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                <div className="p-2 rounded-md bg-[#0f1115] border border-white/5">
                  <div className="text-sm font-semibold text-emerald-400">
                    {problemsSolved}
                  </div>
                  <div className="text-[11px] text-zinc-500">Solved</div>
                </div>
                <div className="p-2 rounded-md bg-[#0f1115] border border-white/5">
                  <div className="text-sm font-semibold text-zinc-100">
                    {totalSubmissions}
                  </div>
                  <div className="text-[11px] text-zinc-500">Submissions</div>
                </div>
                <div className="p-2 rounded-md bg-[#0f1115] border border-white/5">
                  <div className="text-sm font-semibold text-zinc-100">
                    {acceptanceRate}%
                  </div>
                  <div className="text-[11px] text-zinc-500">Acceptance</div>
                </div>
              </div>
            </div>

            {/* Languages Breakdown */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] p-5 space-y-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Languages Used
              </h2>
              {languages.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No submissions recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {languages.map((item) => {
                    const pct =
                      totalSubmissions > 0
                        ? Math.round((item.count / totalSubmissions) * 100)
                        : 0;
                    return (
                      <div key={item.language} className="space-y-1 text-xs">
                        <div className="flex justify-between text-zinc-300">
                          <span>{LANG_LABEL[item.language] || item.language}</span>
                          <span className="text-zinc-500">
                            {item.count} {item.count === 1 ? "sub" : "subs"}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#0f1115] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500/70"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Solved Ring + Difficulty Bars + Recent Submissions */}
          <div className="lg:col-span-8 space-y-5">
            {/* Solved Progress Card */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
                Solved Problems
              </h2>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Circular Progress Ring */}
                <div className="relative w-24 h-24 flex-shrink-0">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="7"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-semibold text-zinc-100 leading-none">
                      {problemsSolved}
                    </span>
                    <span className="text-[11px] text-zinc-500 mt-0.5">
                      / {totalProblems}
                    </span>
                  </div>
                </div>

                {/* Difficulty Bars */}
                <div className="flex-1 w-full space-y-3">
                  {difficultyBreakdown.map(({ diff, total, solved }) => {
                    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
                    const barColor =
                      diff === "Easy"
                        ? "bg-emerald-500"
                        : diff === "Medium"
                        ? "bg-amber-500"
                        : "bg-rose-500";
                    const textColor =
                      diff === "Easy"
                        ? "text-emerald-400"
                        : diff === "Medium"
                        ? "text-amber-400"
                        : "text-rose-400";

                    return (
                      <div key={diff} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className={`font-medium ${textColor}`}>{diff}</span>
                          <span className="text-zinc-400">
                            <span className="text-zinc-100 font-medium">{solved}</span>{" "}
                            / {total}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#0f1115] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor} transition-all`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recent Submissions Card */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Recent Submissions
                </h2>
                {loading && (
                  <span className="text-[11px] text-zinc-500">Syncing...</span>
                )}
              </div>

              {recentSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  No submissions yet. Solve a problem in the IDE to see your activity here.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {recentSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.02] text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                              VERDICT_BADGE[sub.verdict] ||
                              "bg-zinc-800 text-zinc-300 border-white/10"
                            }`}
                          >
                            {sub.verdict}
                          </span>
                          <span className="font-medium text-zinc-100 truncate">
                            {sub.problemTitle || sub.problemId}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-2">
                          <span>{LANG_LABEL[sub.language] || sub.language}</span>
                          <span>·</span>
                          <span>
                            {sub.testsPassed}/{sub.totalTests} testcases
                          </span>
                          <span>·</span>
                          <span>{sub.executionTime ?? 0}ms</span>
                          <span>·</span>
                          <span>{formatDateTime(sub.timestamp)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenSubmission(sub)}
                        className="px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors flex-shrink-0"
                      >
                        Load Code
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
