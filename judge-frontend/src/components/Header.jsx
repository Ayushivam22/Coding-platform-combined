import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Dropdown from "./Dropdown";

export default function Header({
  user,
  language,
  onLanguageChange,
  serverStatus,
  onSettingsOpen,
  onLogout,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    setMobileNavOpen(false);
  }, [path]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMobileNavOpen(false);
      }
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

  const mobileNavBtnClass = (active) =>
    `w-full text-left px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
      active
        ? "bg-white/[0.09] text-zinc-100"
        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
    }`;

  return (
    <header className="relative border-b border-white/[0.07] bg-[#0f1217]/90 backdrop-blur-md text-zinc-200 flex-shrink-0 select-none z-30">
      <div
        className={`h-14 w-full flex items-center justify-between gap-2 sm:gap-4 ${
          isIdePage ? "px-3 sm:px-4" : "max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10"
        }`}
      >
        {/* Left: Mobile Hamburger + Brand + Desktop Nav + Contextual IDE controls */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-lg border border-white/10 bg-white/[0.04] text-zinc-300 hover:text-zinc-100 flex-shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigate(isAdmin ? "/admin" : "/problems")}
            className="flex items-center gap-2 hover:opacity-90 flex-shrink-0"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
            <span
              className={`font-semibold text-sm tracking-tight text-zinc-100 ${
                isIdePage ? "hidden sm:inline" : ""
              }`}
            >
              Algora
            </span>
            {isAdmin && (
              <span className="hidden sm:inline text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/10">
                Admin
              </span>
            )}
          </button>

          <div className="hidden md:block h-4 w-px bg-white/[0.08] flex-shrink-0" />

          <nav className="hidden md:flex items-center gap-1">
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

          {/* Contextual controls for Contest IDE */}
          {isProblemIde && activeContestId && (
            <>
              <div className="hidden lg:block h-4 w-px bg-white/[0.08] flex-shrink-0" />
              <button
                type="button"
                onClick={() => navigate(`/contests/${encodeURIComponent(activeContestId)}`)}
                className="text-[11px] sm:text-xs px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors flex-shrink-0"
              >
                ← Contest
              </button>
            </>
          )}
        </div>

        {/* Right: IDE Execution Controls + User Avatar Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          {isIdePage && (
            <>
              <div
                className={`text-[11px] px-2.5 py-1 rounded-full border hidden lg:flex items-center gap-1.5 ${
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

              <div className="hidden sm:block h-4 w-px bg-white/[0.08] mx-0.5" />
            </>
          )}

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

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="md:hidden border-t border-white/[0.07] bg-[#0f1217] px-4 py-3 space-y-1.5">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => navigate("/admin")}
                className={mobileNavBtnClass(isAdminSection)}
              >
                Admin Panel
              </button>
              <button
                type="button"
                onClick={() => navigate("/admin/questions")}
                className={mobileNavBtnClass(isQuestionSetterSection)}
              >
                Question Setter
              </button>
              <button
                type="button"
                onClick={() => navigate("/contests")}
                className={mobileNavBtnClass(isContestsSection)}
              >
                Contests
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate("/problems")}
                className={mobileNavBtnClass(isProblemsSection)}
              >
                Problems
              </button>
              <button
                type="button"
                onClick={() => navigate("/contests")}
                className={mobileNavBtnClass(isContestsSection)}
              >
                Contests
              </button>
              <button
                type="button"
                onClick={() => navigate("/playground")}
                className={mobileNavBtnClass(isPlayground)}
              >
                Playground
              </button>
              {isProblemIde && (
                <button
                  type="button"
                  onClick={() => navigate("/submission")}
                  className={mobileNavBtnClass(path === "/submission")}
                >
                  Submissions
                </button>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
}
