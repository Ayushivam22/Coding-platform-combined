import { useEffect, useMemo, useState } from "react";
import { Calendar, Clock, Users, FileCode2, ArrowRight } from "lucide-react";
import { fetchContests, registerContest } from "../lib/api";
import { CardGridSkeleton, Spinner } from "./Loaders";

const STATUS_BADGE = {
  LIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  UPCOMING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ENDED: "bg-white/[0.06] text-zinc-400 border-white/10",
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
  const [filter, setFilter] = useState("ALL"); // ALL | LIVE | UPCOMING | ENDED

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

  const counts = useMemo(
    () => ({
      ALL: contests.length,
      LIVE: contests.filter((c) => c.status === "LIVE").length,
      UPCOMING: contests.filter((c) => c.status === "UPCOMING").length,
      ENDED: contests.filter((c) => c.status === "ENDED").length,
    }),
    [contests]
  );

  const visibleContests = useMemo(() => {
    if (filter === "ALL") return contests;
    return contests.filter((c) => c.status === filter);
  }, [contests, filter]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0d11] text-zinc-200">
      <main className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 py-5 sm:py-8 space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Coding Contests
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Compete in timed rounds or explore past contest problems and standings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 rounded-full bg-[#13161c] border border-white/[0.08] text-xs overflow-x-auto max-w-full">
              {[
                { id: "ALL", label: `All (${counts.ALL})` },
                { id: "LIVE", label: `Ongoing (${counts.LIVE})` },
                { id: "UPCOMING", label: `Upcoming (${counts.UPCOMING})` },
                { id: "ENDED", label: `Past (${counts.ENDED})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full font-medium transition-all ${
                    filter === tab.id
                      ? "bg-white/[0.1] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={onAdminOpen}
                className="text-xs px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
              >
                + Manage in Admin
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
            {error}
          </div>
        )}

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : visibleContests.length === 0 ? (
          <div className="text-xs text-zinc-500 py-16 text-center">
            No {filter === "ALL" ? "" : filter === "LIVE" ? "ongoing " : `${filter.toLowerCase()} `}contests right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleContests.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-white/[0.07] bg-[#13161c] p-6 flex flex-col justify-between gap-5 hover:border-white/[0.15] transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-zinc-100 truncate">
                        {c.title}
                      </h3>
                      {c.creatorUsername && (
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          Hosted by @{c.creatorUsername}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border flex-shrink-0 ${
                        STATUS_BADGE[c.status] || STATUS_BADGE.ENDED
                      }`}
                    >
                      {c.status === "LIVE" ? "ONGOING" : c.status}
                    </span>
                  </div>

                  {c.description && (
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {c.description}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px] text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{formatDateTime(c.startTime)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{formatDuration(c.startTime, c.endTime)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileCode2 className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{c.problemCount} problems</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{c.participantCount} participants</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/[0.06] text-xs">
                  <span className="text-[11px] text-zinc-500">
                    -{c.wrongPointDeduction} pts · +{c.wrongPenaltyMinutes}m / WA
                  </span>
                  <div className="flex items-center gap-2">
                    {!isAdmin && !c.isRegistered && c.status !== "ENDED" && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleRegister(c)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
                      >
                        {busyId === c.id && <Spinner size="sm" />}
                        <span>{busyId === c.id ? "Joining..." : "Register"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenContest(c.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
                    >
                      <span>
                        {c.status === "ENDED"
                          ? "Leaderboard"
                          : isAdmin
                          ? "Inspect"
                          : "Enter"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
