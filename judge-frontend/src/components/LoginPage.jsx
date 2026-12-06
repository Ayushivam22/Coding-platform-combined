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
    <div className="w-screen h-screen bg-[#0f1115] text-zinc-200 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-white/10 bg-[#16181d] p-6 shadow-xl space-y-5">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
          <h1 className="text-base font-semibold text-zinc-100 tracking-tight">
            ProjectX Judge
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs text-zinc-400 block">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="user or admin"
              required
              className="w-full px-3 py-2 text-xs rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-zinc-400 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3 py-2 text-xs rounded-md border border-white/10 bg-[#0f1115] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          </div>

          {error && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 text-xs font-medium rounded-md bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="pt-3 border-t border-white/10 text-[11px] text-zinc-500 space-y-1">
          <div>
            User: <span className="text-zinc-300 font-mono">user</span> /{" "}
            <span className="text-zinc-300 font-mono">user123</span>
          </div>
          <div>
            Admin: <span className="text-zinc-300 font-mono">admin</span> /{" "}
            <span className="text-zinc-300 font-mono">admin123</span>
          </div>
        </div>
      </div>
    </div>
  );
}
