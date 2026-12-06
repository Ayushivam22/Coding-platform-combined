import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export default function Header({
  user,
  problem,
  problems = [],
  onSelectProblem,
  language,
  onLanguageChange,
  serverStatus,
  isRunning,
  isSubmitting,
  onRun,
  onSubmit,
  onSettingsOpen,
  onLogout,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const path = location.pathname;
  const isAdmin = user?.role === "admin";
  const contestIdeMatch = path.match(/^\/contests\/([^/]+)\/problems\/([^/]+)$/);
  const activeContestId = contestIdeMatch ? decodeURIComponent(contestIdeMatch[1]) : null;
  const isProblemIde = !isAdmin && (path.startsWith("/problems/") || Boolean(contestIdeMatch));
  const isPlayground = !isAdmin && path === "/playground";
  const isIdePage = isProblemIde || isPlayground;

  const isProblemsSection = path === "/problems" || path.startsWith("/problems/");
  const isContestsSection = path === "/contests" || path.startsWith("/contests/");
  const isAdminSection = path === "/admin";

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const navBtnClass = (active) =>
    `px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
      active
        ? "bg-zinc-800 text-zinc-100"
        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
    }`;

  return (
    <header className="h-11 px-4 flex items-center justify-between border-b border-white/10 bg-[#16181d] text-zinc-200 flex-shrink-0 select-none z-30">
      {/* Left: Brand + Primary Nav + Page-specific Problem/IDE controls */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => navigate(isAdmin ? "/admin" : "/problems")}
          className="flex items-center gap-2 hover:opacity-90 flex-shrink-0"
        >
          <div className="w-2 h-2 rounded-sm bg-emerald-400" />
          <span className="font-semibold text-[13px] tracking-tight text-zinc-100">
            ProjectX Judge
          </span>
          {isAdmin && (
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
              Admin
            </span>
          )}
        </button>

        <div className="h-4 w-px bg-white/10 flex-shrink-0" />

        <nav className="flex items-center gap-1">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => navigate("/admin")}
                className={navBtnClass(isAdminSection)}
              >
                Admin Panel
              </button>
              <button
                type="button"
                onClick={() => navigate("/contests")}
                className={navBtnClass(isContestsSection)}
              >
                Contests
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate("/problems")}
                className={navBtnClass(isProblemsSection)}
              >
                Problems
              </button>
              <button
                type="button"
                onClick={() => navigate("/contests")}
                className={navBtnClass(isContestsSection)}
              >
                Contests
              </button>
              <button
                type="button"
                onClick={() => navigate("/playground")}
                className={navBtnClass(isPlayground)}
              >
                Playground
              </button>

              {/* Submissions link is shown ONLY on the Problem / IDE page */}
              {isProblemIde && (
                <button
                  type="button"
                  onClick={() => navigate("/submission")}
                  className={navBtnClass(path === "/submission")}
                >
                  Submissions
                </button>
              )}
            </>
          )}
        </nav>

        {/* Contextual controls for Problem IDE */}
        {isProblemIde && (
          <>
            <div className="h-4 w-px bg-white/10 flex-shrink-0" />
            {activeContestId ? (
              <button
                type="button"
                onClick={() => navigate(`/contests/${encodeURIComponent(activeContestId)}`)}
                className="text-xs px-2.5 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors flex-shrink-0"
              >
                ← Back to Contest
              </button>
            ) : (
              problems.length > 0 && (
                <select
                  value={problem?.id || ""}
                  onChange={(e) => {
                    const found = problems.find((p) => p.id === e.target.value);
                    if (found) onSelectProblem(found);
                  }}
                  className="text-xs px-2.5 py-1 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 max-w-[200px] truncate focus:outline-none focus:border-zinc-500"
                >
                  {problems.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              )
            )}
          </>
        )}
      </div>

      {/* Right: IDE Execution Controls (on IDE pages only) + User Avatar Menu */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {isIdePage && (
          <>
            <div
              className={`text-[11px] px-2 py-0.5 rounded-full border hidden sm:flex items-center gap-1.5 mr-1 ${
                serverStatus?.online
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/20"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  serverStatus?.online ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
              {serverStatus?.online ? `Online · ${serverStatus.latency ?? 0}ms` : "Offline"}
            </div>

            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="text-xs px-2.5 py-1 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 focus:outline-none focus:border-zinc-500"
            >
              <option value="cpp">C++</option>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="java">Java</option>
            </select>

            <button
              type="button"
              onClick={onRun}
              disabled={isRunning}
              className="text-xs font-medium px-3 py-1 rounded-md border border-white/10 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 transition-colors disabled:opacity-50"
            >
              {isRunning ? "Running..." : "Run"}
            </button>

            {isProblemIde && (
              <button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting}
                className="text-xs font-medium px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
              >
                {isSubmitting ? "Submitting..." : "Submit"}
              </button>
            )}

            <div className="h-4 w-px bg-white/10 mx-1" />
          </>
        )}

        {/* User Avatar Dropdown */}
        {user && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 flex items-center justify-center text-xs font-semibold uppercase transition-colors"
              title={`${user.username} (${user.role})`}
            >
              {user.username?.[0] || "U"}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-lg border border-white/10 bg-[#16181d] shadow-xl py-1 text-xs z-50">
                <div className="px-3 py-2 border-b border-white/10">
                  <div className="font-medium text-zinc-100 truncate">
                    {user.username}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 mt-0.5">
                    {user.role}
                  </div>
                </div>

                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/dashboard");
                    }}
                    className="w-full text-left px-3 py-2 text-zinc-200 hover:bg-white/[0.04] transition-colors"
                  >
                    Dashboard
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/admin");
                    }}
                    className="w-full text-left px-3 py-2 text-amber-300 hover:bg-white/[0.04] transition-colors"
                  >
                    Admin Panel
                  </button>
                )}

                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSettingsOpen();
                    }}
                    className="w-full text-left px-3 py-2 text-zinc-200 hover:bg-white/[0.04] transition-colors"
                  >
                    Settings
                  </button>
                )}

                <div className="my-1 border-t border-white/10" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full text-left px-3 py-2 text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
