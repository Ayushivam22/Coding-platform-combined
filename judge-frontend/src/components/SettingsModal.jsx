export default function SettingsModal({ onClose, onHealthCheck }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-lg border border-white/10 bg-[#16181d] text-zinc-200 p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2 py-1 rounded-md border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            Close
          </button>
        </div>

        <div className="text-xs text-zinc-400 space-y-2">
          <div className="flex items-center justify-between py-1">
            <span>Run code</span>
            <kbd className="px-1.5 py-0.5 rounded border border-white/10 bg-[#0f1115] text-zinc-300 font-mono">
              Ctrl + Enter
            </kbd>
          </div>
          <div className="flex items-center justify-between py-1">
            <span>Submit solution</span>
            <kbd className="px-1.5 py-0.5 rounded border border-white/10 bg-[#0f1115] text-zinc-300 font-mono">
              Ctrl + Shift + Enter
            </kbd>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onHealthCheck}
            className="text-xs px-3 py-1.5 rounded-md border border-white/10 text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Check Server Health
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
