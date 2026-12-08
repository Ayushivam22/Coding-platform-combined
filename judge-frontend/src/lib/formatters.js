export const DIFFICULTY_STYLES = {
  Easy: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Hard: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export const VERDICT_BADGE = {
  ACCEPTED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  WRONG_ANSWER: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  COMPILE_ERROR: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  RUNTIME_ERROR: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  TIME_LIMIT_EXCEEDED: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

export const LANG_LABEL = {
  cpp: "C++",
  python: "Python",
  javascript: "JavaScript",
  java: "Java",
};

export function formatDate(ts) {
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

export function formatDateTime(ts) {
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

export function formatDuration(start, end) {
  const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatHms(totalSeconds) {
  if (totalSeconds == null || totalSeconds < 0) return "—";
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}
