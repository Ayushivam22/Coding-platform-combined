import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Dropdown from "./Dropdown";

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
  const isQuestionSetterSection = path === "/admin/questions";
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
    `px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
      active
        ? "bg-white/[0.09] text-zinc-100 shadow-xs"
        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
    }`;

  return (
    <header className="h-14 border-b border-white/[0.07] bg-[#0f1217]/90 backdrop-blur-md text-zinc-200 flex-shrink-0 select-none z-30">
      <div
        className={`h-full w-full flex items-center justify-between gap-4 ${
          isIdePage ? "px-4" : "max-w-[1600px] mx-auto px-6 sm:px-8 lg:px-10"
        }`}
      >
        {/* Left: Brand + Primary Nav + Page-specific Problem/IDE controls */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => navigate(isAdmin ? "/admin" : "/problems")}
            className="flex items-center gap-2.5 hover:opacity-90 flex-shrink-0"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
            <span className="font-semibold text-sm tracking-tight text-zinc-100">
              ProjectX Judge
            </span>
            {isAdmin && (
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/10">
                Admin
              </span>
            )}
          </button>

          <div className="h-4 w-px bg-white/[0.08] flex-shrink-0" />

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
                  onClick={() => navigate("/admin/questions")}
                  className={navBtnClass(isQuestionSetterSection)}
                >
                  Question Setter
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
              <div className="h-4 w-px bg-white/[0.08] flex-shrink-0" />
              {activeContestId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/contests/${encodeURIComponent(activeContestId)}`)}
                  className="text-xs px-3 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors flex-shrink-0"
                >
                  ← Back to Contest
                </button>
              ) : (
                problems.length > 0 && (
                  <Dropdown
                    size="sm"
                    value={problem?.id || ""}
                    onChange={(val) => {
                      const found = problems.find((p) => p.id === val);
                      if (found) onSelectProblem(found);
                    }}
                    className="max-w-[220px]"
                    options={problems.map((p) => ({
                      value: p.id,
                      label: p.title,
                    }))}
                  />
                )
              )}
            </>
          )}
        </div>

        {/* Right: IDE Execution Controls (on IDE pages only) + User Avatar Menu */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          {isIdePage && (
            <>
              <div
                className={`text-[11px] px-2.5 py-1 rounded-full border hidden sm:flex items-center gap-1.5 ${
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

              <Dropdown
                size="sm"
                value={language}
                onChange={onLanguageChange}
                align="right"
                options={[
                  { value: "cpp", label: "C++" },
                  { value: "c", label: "C" },
                  { value: "python", label: "Python" },
                ]}
              />

              <button
                type="button"
                onClick={onRun}
                disabled={isRunning}
                className="text-xs font-medium px-3.5 py-1.5 rounded-full border border-white/10 bg-white/[0.06] hover:bg-white/[0.11] text-zinc-100 transition-colors disabled:opacity-50"
              >
                {isRunning ? "Running..." : "Run"}
              </button>

              {isProblemIde && (
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={isSubmitting}
                  className="text-xs font-medium px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? "Submitting..." : "Submit"}
                </button>
              )}

              <div className="h-4 w-px bg-white/[0.08] mx-0.5" />
            </>
          )}

          {/* User Avatar Dropdown */}
          {user && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 flex items-center justify-center text-xs font-semibold uppercase transition-colors"
                title={`${user.username} (${user.role})`}
              >
                {user.username?.[0] || "U"}
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-white/10 bg-[#13161c] shadow-2xl p-1.5 text-xs z-50">
                  <div className="px-3 py-2.5 border-b border-white/[0.07] mb-1">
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
                      className="w-full text-left px-3 py-2 rounded-xl text-zinc-200 hover:bg-white/[0.05] transition-colors"
                    >
                      Dashboard
                    </button>
                  )}

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate("/admin");
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-zinc-100 hover:bg-white/[0.05] transition-colors"
                      >
                        Admin Panel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate("/admin/questions");
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-zinc-300 hover:bg-white/[0.05] transition-colors"
                      >
                        Question Setter
                      </button>
                    </>
                  )}

                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSettingsOpen();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-zinc-200 hover:bg-white/[0.05] transition-colors"
                    >
                      Settings
                    </button>
                  )}

                  <div className="my-1 border-t border-white/[0.07]" />

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
