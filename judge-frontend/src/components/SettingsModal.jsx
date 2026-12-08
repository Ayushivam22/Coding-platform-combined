import { useState } from "react";

export default function SettingsModal({ onClose, serverStatus, onHealthCheck }) {
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    if (checking) return;
    setChecking(true);
    try {
      await onHealthCheck();
    } finally {
      setChecking(false);
    }
  };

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
          <div className="flex items-center justify-between py-1 pt-2 border-t border-white/[0.06]">
            <span>Judge server</span>
            {checking ? (
              <span className="text-[11px] px-2.5 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-300">
                Checking...
              </span>
            ) : serverStatus?.online === true ? (
              <span className="text-[11px] px-2.5 py-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Online · {serverStatus.latency ?? 0}ms
              </span>
            ) : serverStatus?.online === false ? (
              <span className="text-[11px] px-2.5 py-1 rounded-full border border-rose-500/25 bg-rose-500/10 text-rose-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                Offline
              </span>
            ) : (
              <span className="text-[11px] px-2.5 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-500">
                Not checked
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.07]">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="text-xs px-3.5 py-1.5 rounded-full border border-white/10 text-zinc-300 hover:bg-white/[0.05] disabled:opacity-50 transition-colors"
          >
            {checking ? "Checking..." : "Check Server Health"}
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
