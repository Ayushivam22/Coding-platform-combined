import { useEffect, useState } from "react";
import { fetchContests, registerContest } from "../lib/api";

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-zinc-800 text-zinc-400 border-white/10",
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

function formatDuration(start, end) {
  const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ContestsPage({
  user,
  onAdminOpen,
  onOpenContest,
}) {
  const isAdmin = user?.role === "admin";
  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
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

  const handleRegister = async (c) => {
    setBusyId(c.id);
    setError("");
    try {
      await registerContest(c.id);
      setContests((prev) =>
        prev.map((item) =>
          item.id === c.id
            ? {
                ...item,
                isRegistered: true,
                participantCount: (item.participantCount || 0) + (item.isRegistered ? 0 : 1),
              }
            : item
        )
      );
    } catch (err) {
      setError(err.message || "Failed to register");
    } finally {
      setBusyId(null);
    }
  };

  const liveContests = contests.filter((c) => c.status === "LIVE");
  const upcomingContests = contests.filter((c) => c.status === "UPCOMING");
  const pastContests = contests.filter((c) => c.status === "ENDED");

  const renderGroup = (title, list) => (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          {title} ({list.length})
        </h2>
      </div>
      {list.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-[#16181d] p-6 text-xs text-zinc-500">
          No {title.toLowerCase()} right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border border-white/10 bg-[#16181d] p-5 flex flex-col justify-between gap-4 hover:border-white/20 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100 truncate">
                    {c.title}
                  </h3>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      STATUS_BADGE[c.status] || STATUS_BADGE.ENDED
                    }`}
                  >
                    {c.status === "LIVE" ? "ONGOING" : c.status}
                  </span>
                </div>
                {c.description && (
                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {c.description}
                  </p>
                )}
                <div className="text-[11px] text-zinc-500 flex flex-wrap gap-x-3 gap-y-1 pt-1">
                  <span>Starts: {formatDateTime(c.startTime)}</span>
                  <span>Duration: {formatDuration(c.startTime, c.endTime)}</span>
                  <span>{c.problemCount} problems</span>
                  <span>{c.participantCount} participants</span>
                  {c.creatorUsername && <span>Host: @{c.creatorUsername}</span>}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
                <span className="text-[11px] text-zinc-500">
                  Penalty: -{c.wrongPointDeduction} pts &amp; +{c.wrongPenaltyMinutes}m / WA
                </span>
                <div className="flex items-center gap-2">
                  {!isAdmin && !c.isRegistered && c.status !== "ENDED" && (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleRegister(c)}
                      className="px-3 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      {busyId === c.id ? "Joining..." : "Register"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenContest(c.id)}
                    className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                  >
                    {c.status === "ENDED"
                      ? "View Leaderboard"
                      : isAdmin
                      ? "Inspect Contest"
                      : "Enter Contest"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#0f1115] text-zinc-200">
      <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="rounded-lg border border-white/10 bg-[#16181d] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-zinc-100">Coding Contests</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Compete in timed rounds or review past contest leaderboards and problems.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onAdminOpen}
              className="text-xs px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
            >
              + Manage Contests in Admin
            </button>
          )}
        </div>

        {error && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3.5 py-2">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-xs text-zinc-500 py-10 text-center">Loading contests...</div>
        ) : (
          <div className="space-y-6">
            {renderGroup("Ongoing Contests", liveContests)}
            {renderGroup("Upcoming Contests", upcomingContests)}
            {renderGroup("Past Contests", pastContests)}
          </div>
        )}
      </main>
    </div>
  );
}
