export default function Header({
  mode,
  onModeChange,
  onProblemsListOpen,
  language,
  onLanguageChange,
  problem,
  problems = [],
  onProblemChange,
  serverStatus,
  isRunning,
  isSubmitting,
  onRun,
  onSubmit,
  onSettingsOpen,
  user,
  onSubmissionsOpen,
  onProfileOpen,
  onAdminOpen,
  onLogout,
}) {
  return (
    <header className="h-11 px-3 flex items-center justify-between border-b border-white/10 bg-[#16181d] text-zinc-200 flex-shrink-0 select-none">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-sm bg-emerald-400" />
          <span className="font-semibold text-[13px] tracking-tight text-zinc-100">
            ProjectX Judge
          </span>
        </div>

        <div className="h-4 w-px bg-white/10" />

        <div className="flex items-center p-0.5 rounded-md bg-[#0f1115] border border-white/10 text-xs">
          <button
            type="button"
            onClick={onProblemsListOpen}
            className={`px-2.5 py-1 rounded-[5px] font-medium transition-colors ${
              mode === "problem"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            All Problems
          </button>
          <button
            type="button"
            onClick={() => onModeChange("playground")}
            className={`px-2.5 py-1 rounded-[5px] font-medium transition-colors ${
              mode === "playground"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Playground
          </button>
        </div>

        {mode === "problem" && problems.length > 0 && (
          <select
            value={problem?.id || ""}
            onChange={(e) => {
              const found = problems.find((p) => p.id === e.target.value);
              if (found) onProblemChange(found);
            }}
            className="text-xs px-2.5 py-1 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 focus:outline-none focus:border-zinc-500"
          >
            {problems.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div
          className={`text-[11px] px-2 py-0.5 rounded-full border flex items-center gap-1.5 mr-1 ${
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

        {mode === "problem" && (
          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="text-xs font-medium px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
          >
            {isSubmitting ? "Submitting..." : "Submit"}
          </button>
        )}

        <button
          type="button"
          onClick={onSettingsOpen}
          className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          title="Settings"
        >
          Settings
        </button>

        {user?.role === "admin" && (
          <button
            type="button"
            onClick={onAdminOpen}
            className="text-xs px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            Admin
          </button>
        )}

        {user && (
          <>
            <button
              type="button"
              onClick={onSubmissionsOpen}
              className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
              title="View Submissions (/submission)"
            >
              Submissions
            </button>
            <button
              type="button"
              onClick={onProfileOpen}
              className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-200 hover:bg-zinc-800 transition-colors"
              title="Open Profile Dashboard (/dashboard)"
            >
              Dashboard ({user.username})
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="text-xs px-2.5 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-rose-300 hover:bg-zinc-800 transition-colors"
              title={`Signed in as ${user.username} (${user.role})`}
            >
              Logout
            </button>
          </>
        )}
      </div>
    </header>
  );
}
