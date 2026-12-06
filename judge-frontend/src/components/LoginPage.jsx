import { useState } from "react";
import { loginUser } from "../lib/api";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await loginUser(username, password);
      onLogin(user);
    } catch (err) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-screen h-screen bg-[#0b0d11] text-zinc-200 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/[0.08] bg-[#13161c] p-7 shadow-2xl space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
            <h1 className="text-lg font-semibold text-zinc-100 tracking-tight">
              ProjectX Judge
            </h1>
          </div>
          <p className="text-xs text-zinc-500">
            Sign in to continue to the coding platform.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400 block">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="user or admin"
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40"
            />
          </div>

          {error && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-xs font-medium rounded-full bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="pt-4 border-t border-white/[0.07] text-[11px] text-zinc-500 flex items-center justify-between">
          <span>
            User: <span className="text-zinc-300 font-mono">user / user123</span>
          </span>
          <span>
            Admin: <span className="text-zinc-300 font-mono">admin / admin123</span>
          </span>
        </div>
      </div>
    </div>
  );
}
