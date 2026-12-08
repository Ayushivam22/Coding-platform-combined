import { useEffect, useState } from "react";
import { Trophy, Users, FileCode2, Activity } from "lucide-react";
import { fetchAdminOverview, fetchContests } from "../lib/api";
import AdminContestManager from "./AdminContestManager";
import AdminUsersPanel from "./AdminUsersPanel";
import { SkeletonBlock } from "./Loaders";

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
  problems = [],
  user,
  onOpenQuestionSetter,
}) {
  const [adminTab, setAdminTab] = useState("overview"); // overview | users | contests
  const [overview, setOverview] = useState(null);
  const [overviewContests, setOverviewContests] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");

  const [deepLinkContestId, setDeepLinkContestId] = useState(null);
  const [autoCreateContest, setAutoCreateContest] = useState(false);
  const [deepLinkUserId, setDeepLinkUserId] = useState(null);

  useEffect(() => {
    if (adminTab !== "overview") return;
    let active = true;
    setOverviewLoading(true);
    setOverviewError("");
    Promise.all([fetchAdminOverview(), fetchContests()])
      .then(([ov, cData]) => {
        if (!active) return;
        setOverview(ov);
        setOverviewContests(cData.contests || []);
      })
      .catch((err) => {
        if (!active) return;
        setOverviewError(err.message || "Failed to load admin overview");
      })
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

  const liveContests = overviewContests.filter((c) => c.status === "LIVE");
  const pastContests = overviewContests.filter((c) => c.status === "ENDED");

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-6 sm:space-y-7">
        {/* Clean Editorial Admin Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Admin Panel
            </h1>
            <p className="text-xs text-zinc-400">
              Monitor platform activity, users, contests, and leaderboards · @{user?.username}
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs flex-shrink-0">
            {[
              { id: "overview", label: "Overview" },
              { id: "users", label: "Users" },
              { id: "contests", label: "Contests" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAutoCreateContest(false);
                  setAdminTab(t.id);
                }}
                className={`px-4 py-1.5 rounded-full font-medium transition-all ${
                  adminTab === t.id
                    ? "bg-white/[0.1] text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {adminTab === "overview" && (
          <div className="space-y-6">
            {overviewError && (
              <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
                {overviewError}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setAdminTab("users")}
                className="text-left p-5 rounded-2xl border border-white/[0.07] bg-[#13161c] hover:border-white/[0.16] transition-all"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Total Users</span>
                  <Users className="w-4 h-4 text-zinc-400" />
                </div>
                {overviewLoading ? (
                  <div className="mt-3 space-y-2">
                    <SkeletonBlock className="h-7 w-14 rounded-full" />
                    <SkeletonBlock className="h-3 w-32 rounded-full opacity-70" />
                  </div>
                ) : (
                  <>
                    <div className="text-2xl font-semibold text-zinc-100 mt-2">
                      {overview?.users?.total ?? 0}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1">
                      {overview?.users?.regular ?? 0} contestants · {overview?.users?.admins ?? 0} admins
                    </div>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminTab("contests")}
                className="text-left p-5 rounded-2xl border border-white/[0.07] bg-[#13161c] hover:border-white/[0.16] transition-all"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Contests</span>
                  <Trophy className="w-4 h-4 text-zinc-400" />
                </div>
                {overviewLoading ? (
                  <div className="mt-3 space-y-2">
                    <SkeletonBlock className="h-7 w-20 rounded-full" />
                    <SkeletonBlock className="h-3 w-28 rounded-full opacity-70" />
                  </div>
                ) : (
                  <>
                    <div className="text-2xl font-semibold text-zinc-100 mt-2 flex items-center gap-2">
                      <span>{overview?.contests?.live ?? 0} Live</span>
                      {(overview?.contests?.live ?? 0) > 0 && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1">
                      {overview?.contests?.upcoming ?? 0} upcoming · {overview?.contests?.past ?? 0} past
                    </div>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenQuestionSetter?.()}
                className="text-left p-5 rounded-2xl border border-white/[0.07] bg-[#13161c] hover:border-white/[0.16] transition-all"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Question Bank</span>
                  <FileCode2 className="w-4 h-4 text-zinc-400" />
                </div>
                {overviewLoading ? (
                  <div className="mt-3 space-y-2">
                    <SkeletonBlock className="h-7 w-14 rounded-full" />
                    <SkeletonBlock className="h-3 w-24 rounded-full opacity-70" />
                  </div>
                ) : (
                  <>
                    <div className="text-2xl font-semibold text-zinc-100 mt-2">
                      {overview?.problems?.total ?? problems.length}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1">
                      {overview?.problems?.easy ?? 0}E / {overview?.problems?.medium ?? 0}M /{" "}
                      {overview?.problems?.hard ?? 0}H
                    </div>
                  </>
                )}
              </button>

              <div className="p-5 rounded-2xl border border-white/[0.07] bg-[#13161c]">
                <div className="flex items-center justify-between text-[11px] text-zinc-500 uppercase tracking-wider">
                  <span>Total Submissions</span>
                  <Activity className="w-4 h-4 text-zinc-400" />
                </div>
                {overviewLoading ? (
                  <div className="mt-3 space-y-2">
                    <SkeletonBlock className="h-7 w-14 rounded-full" />
                    <SkeletonBlock className="h-3 w-32 rounded-full opacity-70" />
                  </div>
                ) : (
                  <>
                    <div className="text-2xl font-semibold text-zinc-100 mt-2">
                      {overview?.submissions?.total ?? 0}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1">
                      {overview?.submissions?.contestTotal ?? 0} contest ·{" "}
                      {overview?.submissions?.practiceTotal ?? 0} practice
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ongoing & Past Contests Snapshot */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Ongoing &amp; Past Contests
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={openNewContestInTab}
                      className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 transition-colors"
                    >
                      + New Contest
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTab("contests")}
                      className="text-xs text-zinc-400 hover:text-zinc-200"
                    >
                      Manage All →
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {overviewLoading ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="px-6 py-4 flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <SkeletonBlock className="h-3.5 w-40 rounded-full" />
                          <SkeletonBlock className="h-2.5 w-56 rounded-full opacity-70" />
                        </div>
                        <SkeletonBlock className="h-7 w-24 rounded-full" />
                      </div>
                    ))
                  ) : liveContests.length === 0 && pastContests.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-500">
                      No ongoing or past contests yet.
                    </div>
                  ) : (
                    [...liveContests, ...pastContests].slice(0, 6).map((c) => (
                      <div
                        key={c.id}
                        className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-zinc-100 truncate">{c.title}</span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full border ${
                                c.status === "LIVE"
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  : "bg-white/[0.06] text-zinc-400 border-white/10"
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
                          className="px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-200 hover:bg-white/[0.06] flex-shrink-0 transition-colors"
                        >
                          Leaderboard
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Platform Activity */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#13161c] overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Recent User Submissions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAdminTab("users")}
                    className="text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    All Users →
                  </button>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {overviewLoading ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="px-6 py-3.5 flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <SkeletonBlock className="h-3.5 w-48 rounded-full" />
                          <SkeletonBlock className="h-2.5 w-40 rounded-full opacity-70" />
                        </div>
                        <SkeletonBlock className="h-5 w-20 rounded-full" />
                      </div>
                    ))
                  ) : !overview?.recentActivity?.length ? (
                    <div className="p-8 text-center text-xs text-zinc-500">
                      No submissions recorded yet.
                    </div>
                  ) : (
                    overview.recentActivity.slice(0, 8).map((a) => (
                      <div
                        key={`${a.source}-${a.id}`}
                        className="px-6 py-3 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.02]"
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
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border flex-shrink-0 ${
                            VERDICT_BADGE[a.verdict] ||
                            "bg-white/[0.05] text-zinc-300 border-white/10"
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
      </main>
    </div>
  );
}
