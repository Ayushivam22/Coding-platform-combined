import { useEffect, useMemo, useState } from "react";
import { Search, User, Trophy, CheckCircle2, ArrowLeft } from "lucide-react";
import { fetchAdminUsers, fetchAdminUserDetail } from "../lib/api";

const VERDICT_BADGE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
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

export default function AdminUsersPanel({
  initialUserId = null,
  onClearInitialUser,
  onInspectContest,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState("contests");

  useEffect(() => {
    if (initialUserId) {
      setSelectedUserId(initialUserId);
    }
  }, [initialUserId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAdminUsers()
      .then((data) => {
        if (active) setUsers(data.users || []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load users");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedUserId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setError("");
    fetchAdminUserDetail(selectedUserId)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load user details");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUserId]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (
        q &&
        !u.username.toLowerCase().includes(q) &&
        !(u.displayName || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, roleFilter]);

  if (selectedUserId) {
    const u = detail?.user;
    const stats = detail?.stats;
    const acceptanceRate =
      stats && stats.totalSubmissions > 0
        ? Math.round((stats.acceptedSubmissions / stats.totalSubmissions) * 100)
        : 0;

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setSelectedUserId(null);
              onClearInitialUser?.();
            }}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-white/10 bg-[#16181d] text-zinc-300 hover:bg-zinc-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Users
          </button>
        </div>

        {error && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3.5 py-2">
            {error}
          </div>
        )}

        {detailLoading ? (
          <div className="rounded-lg border border-white/10 bg-[#16181d] p-8 text-center text-xs text-zinc-500">
            Loading user details...
          </div>
        ) : u ? (
          <>
            {/* User Header */}
            <div className="rounded-lg border border-white/10 bg-[#16181d] p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center text-base font-semibold uppercase flex-shrink-0">
                  {u.username?.[0] || "U"}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-zinc-100">
                      {u.displayName || u.username}
                    </h2>
                    <span
                      className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        u.role === "admin"
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                          : "bg-zinc-800 text-zinc-300 border-white/10"
                      }`}
                    >
                      {u.role}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400">
                    @{u.username} · Joined {formatDate(u.createdAt)}
                  </div>
                  {u.bio && <p className="text-xs text-zinc-300 pt-1">{u.bio}</p>}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
                <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                  Problems Solved
                </div>
                <div className="text-xl font-semibold text-emerald-400 mt-1">
                  {stats?.problemsSolved ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
                <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                  Practice Submissions
                </div>
                <div className="text-xl font-semibold text-zinc-100 mt-1">
                  {stats?.totalSubmissions ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
                <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                  Acceptance Rate
                </div>
                <div className="text-xl font-semibold text-zinc-100 mt-1">
                  {acceptanceRate}%
                </div>
              </div>
              <div className="p-3.5 rounded-lg border border-white/10 bg-[#16181d]">
                <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                  Contests Joined
                </div>
                <div className="text-xl font-semibold text-amber-300 mt-1">
                  {detail.contests?.length ?? 0}
                </div>
              </div>
            </div>

            {/* Languages */}
            {stats?.languages?.length > 0 && (
              <div className="rounded-lg border border-white/10 bg-[#16181d] px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-zinc-500 mr-1">Languages used:</span>
                {stats.languages.map((l) => (
                  <span
                    key={l.language}
                    className="px-2.5 py-0.5 rounded-full border border-white/10 bg-[#0f1115] text-zinc-300"
                  >
                    {l.language.toUpperCase()} ({l.count})
                  </span>
                ))}
              </div>
            )}

            {/* Activity Tabs */}
            <div className="flex items-center gap-1.5 border-b border-white/10 pb-2 text-xs">
              <button
                type="button"
                onClick={() => setDetailTab("contests")}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  detailTab === "contests"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Contests ({detail.contests?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("contestSubs")}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  detailTab === "contestSubs"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Contest Submissions ({detail.contestSubmissions?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab("practiceSubs")}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  detailTab === "practiceSubs"
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Practice Submissions ({detail.recentSubmissions?.length ?? 0})
              </button>
            </div>

            {detailTab === "contests" && (
              <div className="rounded-lg border border-white/10 bg-[#16181d] divide-y divide-white/10">
                {detail.contests.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    This user has not joined any contests yet.
                  </div>
                ) : (
                  detail.contests.map((c) => (
                    <div
                      key={c.id}
                      className="px-4 py-3 flex items-center justify-between gap-4 text-xs hover:bg-white/[0.02]"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-zinc-100 truncate">{c.title}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full border border-white/10 bg-[#0f1115] text-zinc-400">
                            {c.status === "LIVE" ? "ONGOING" : c.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          Joined {formatDateTime(c.joinedAt)} · {c.solvedCount} solved ·{" "}
                          {c.submissionCount} submissions
                        </div>
                      </div>
                      {onInspectContest && (
                        <button
                          type="button"
                          onClick={() => onInspectContest(c.id)}
                          className="px-3 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800 flex-shrink-0"
                        >
                          View Leaderboard
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === "contestSubs" && (
              <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-x-auto">
                {detail.contestSubmissions.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    No contest submissions yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Contest</th>
                        <th className="py-3 px-4">Problem</th>
                        <th className="py-3 px-4">Verdict</th>
                        <th className="py-3 px-4">Language</th>
                        <th className="py-3 px-4">Tests</th>
                        <th className="py-3 px-4">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {detail.contestSubmissions.map((s) => (
                        <tr key={s.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4 text-zinc-300">{s.contestTitle}</td>
                          <td className="py-3 px-4 font-medium text-zinc-100">{s.problemTitle}</td>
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
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {detailTab === "practiceSubs" && (
              <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-x-auto">
                {detail.recentSubmissions.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    No practice submissions yet.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4">Problem</th>
                        <th className="py-3 px-4">Verdict</th>
                        <th className="py-3 px-4">Language</th>
                        <th className="py-3 px-4">Tests</th>
                        <th className="py-3 px-4">Time</th>
                        <th className="py-3 px-4">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {detail.recentSubmissions.map((s) => (
                        <tr key={s.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4 font-medium text-zinc-100">
                            {s.problemTitle || s.problemId}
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
                          <td className="py-3 px-4 font-mono text-zinc-400">
                            {s.executionTime} ms
                          </td>
                          <td className="py-3 px-4 text-zinc-500">
                            {formatDateTime(s.timestamp)}
                          </td>
                        </tr>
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search username or name..."
              className="pl-8 pr-3 py-1.5 rounded-md border border-white/10 bg-[#16181d] text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 w-60"
            />
          </div>
          <div className="flex items-center p-0.5 rounded-md bg-[#16181d] border border-white/10 text-xs">
            {[
              { id: "ALL", label: `All (${users.length})` },
              { id: "user", label: `Users (${users.filter((u) => u.role === "user").length})` },
              { id: "admin", label: `Admins (${users.filter((u) => u.role === "admin").length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoleFilter(item.id)}
                className={`px-2.5 py-1 rounded-[5px] font-medium transition-colors ${
                  roleFilter === item.id
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3.5 py-2">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-white/10 bg-[#16181d] overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-xs text-zinc-500">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">No users match your filter.</div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[#121418] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Solved</th>
                <th className="py-3 px-4">Practice Submissions</th>
                <th className="py-3 px-4">Contests</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4">Last Active</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-xs font-semibold text-zinc-300 uppercase">
                        {u.username?.[0] || <User className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div className="font-medium text-zinc-100">
                          {u.displayName || u.username}
                        </div>
                        <div className="text-[11px] text-zinc-500">@{u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        u.role === "admin"
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                          : "bg-zinc-800 text-zinc-300 border-white/10"
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {u.problemsSolved}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-zinc-300">
                    {u.acceptedSubmissions} AC / {u.totalSubmissions} total
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-zinc-300">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      {u.contestsJoined} ({u.contestSubmissions} subs)
                    </span>
                  </td>
                  <td className="py-3 px-4 text-zinc-400">{formatDate(u.createdAt)}</td>
                  <td className="py-3 px-4 text-zinc-500">{formatDateTime(u.lastActiveAt)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(u.id)}
                      className="px-3 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800 transition-colors"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
