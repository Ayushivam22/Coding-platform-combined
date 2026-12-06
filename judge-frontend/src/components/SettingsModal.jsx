export default function SettingsModal({ onClose, onHealthCheck }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#13161c] text-zinc-200 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">IDE Shortcuts &amp; Server</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-3 py-1 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors"
          >
            Close
          </button>
        </div>

        <div className="text-xs text-zinc-400 space-y-2.5">
          <div className="flex items-center justify-between py-1">
            <span>Run code</span>
            <kbd className="px-2.5 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-300 font-mono text-[11px]">
              Ctrl + Enter
            </kbd>
          </div>
          <div className="flex items-center justify-between py-1">
            <span>Submit solution</span>
            <kbd className="px-2.5 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-300 font-mono text-[11px]">
              Ctrl + Shift + Enter
            </kbd>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={onHealthCheck}
            className="text-xs px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.05] transition-colors"
          >
            Check Server Health
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
