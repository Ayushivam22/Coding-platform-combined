import { useState } from "react";
import { Eye, EyeOff, ShieldCheck, User } from "lucide-react";
import { loginUser, signupUser } from "../lib/api";
import { Spinner } from "./Loaders";

export default function LoginPage({ onLogin }) {
  const [roleTab, setRoleTab] = useState("user"); // "user" | "admin"
  const [authMode, setAuthMode] = useState("signin"); // "signin" | "signup" (user only)
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdminTab = roleTab === "admin";
  const isSignup = !isAdminTab && authMode === "signup";

  const handleSwitchRole = (nextRole) => {
    setRoleTab(nextRole);
    if (nextRole === "admin") {
      setAuthMode("signin");
    }
    setError("");
  };

  const handleSwitchAuthMode = (nextMode) => {
    setAuthMode(nextMode);
    setError("");
    setConfirmPassword("");
  };

  const fillDemoCredentials = (targetRole) => {
    setRoleTab(targetRole);
    setAuthMode("signin");
    setError("");
    if (targetRole === "admin") {
      setUsername("admin");
      setPassword("admin123");
    } else {
      setUsername("user");
      setPassword("user123");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isSignup) {
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);
    try {
      const user = isSignup
        ? await signupUser({ username, password, displayName })
        : await loginUser(username, password, roleTab);
      onLogin(user);
    } catch (err) {
      setError(err.message || (isSignup ? "Sign up failed" : "Invalid credentials"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-screen h-screen bg-[#0b0d11] text-zinc-200 flex items-center justify-center p-6 overflow-y-auto">
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-emerald-500/10 blur-[110px]" />

      <div className="relative w-full max-w-[460px] rounded-3xl border border-white/[0.08] bg-[#13161c]/95 backdrop-blur-md p-8 sm:p-9 shadow-2xl space-y-6 my-auto">
        {/* Brand & Header */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]" />
              <h1 className="text-xl font-semibold text-zinc-100 tracking-tight">
                ProjectX Judge
              </h1>
            </div>
            <span
              className={`text-[11px] font-medium px-3 py-1 rounded-full border ${
                isAdminTab
                  ? "bg-white/[0.07] text-zinc-200 border-white/[0.12]"
                  : "bg-emerald-500/10 text-emerald-300/90 border-emerald-500/20"
              }`}
            >
              {isAdminTab ? "Admin Portal" : isSignup ? "New Contestant" : "Contestant"}
            </span>
          </div>
          <p className="text-sm text-zinc-400">
            {isAdminTab
              ? "Sign in with your administrator account to manage contests, users, and problems."
              : isSignup
              ? "Create your contestant account to solve problems and join live contests."
              : "Sign in to practice coding problems and compete in live contests."}
          </p>
        </div>

        {/* User / Admin Role Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-full bg-[#0b0d11] border border-white/[0.08] text-xs">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSwitchRole("user")}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-full font-medium transition-all ${
              !isAdminTab
                ? "bg-white/[0.1] text-zinc-100 shadow-xs"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            User
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSwitchRole("admin")}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-full font-medium transition-all ${
              isAdminTab
                ? "bg-white/[0.1] text-zinc-100 shadow-xs"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Login
          </button>
        </div>

        {/* User Sign In / Sign Up Switcher */}
        {!isAdminTab && (
          <div className="flex items-center justify-between text-xs border-b border-white/[0.07] pb-3">
            <span className="text-zinc-400 font-medium">
              {isSignup ? "Create a new account" : "Sign in to your account"}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleSwitchAuthMode(isSignup ? "signin" : "signup")}
              className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
            >
              {isSignup ? "Already have an account? Sign in" : "Create an account →"}
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Full Name <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your full name"
                disabled={loading}
                className="w-full px-4 py-3 text-sm rounded-2xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/10 disabled:opacity-60 transition-all"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 block">
              {isAdminTab ? "Admin Username" : "Username"}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={
                isAdminTab
                  ? "Enter admin username"
                  : isSignup
                  ? "3–30 chars (letters, numbers, _ or -)"
                  : "Enter your username"
              }
              required
              disabled={loading}
              className="w-full px-4 py-3 text-sm rounded-2xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/10 disabled:opacity-60 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 block">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? "At least 6 characters" : "••••••••"}
                required
                disabled={loading}
                className="w-full pl-4 pr-11 py-3 text-sm rounded-2xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/10 disabled:opacity-60 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 p-1 transition-colors"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isSignup && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 block">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
                disabled={loading}
                className="w-full px-4 py-3 text-sm rounded-2xl border border-white/10 bg-[#0b0d11] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/10 disabled:opacity-60 transition-all"
              />
            </div>
          )}

          {error && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-2xl px-4 py-3">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 text-sm font-medium rounded-full transition-all flex items-center justify-center gap-2 disabled:opacity-70 ${
              isAdminTab
                ? "bg-zinc-100 hover:bg-white text-zinc-950"
                : "bg-emerald-600/90 hover:bg-emerald-500 text-white"
            }`}
          >
            {loading ? (
              <>
                <Spinner size="sm" />
                <span>{isSignup ? "Creating account..." : "Signing in..."}</span>
              </>
            ) : (
              <span>
                {isAdminTab
                  ? "Sign In as Admin"
                  : isSignup
                  ? "Create Account"
                  : "Sign In"}
              </span>
            )}
          </button>
        </form>

        {/* Demo Account Quick-Fill (Sign In mode only) */}
        {!isSignup && (
          <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500">Quick fill demo:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => fillDemoCredentials("user")}
                className="px-3 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-300 hover:bg-white/[0.06] font-mono text-[11px] transition-colors"
              >
                user / user123
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => fillDemoCredentials("admin")}
                className="px-3 py-1 rounded-full border border-white/10 bg-[#0b0d11] text-zinc-300 hover:bg-white/[0.06] font-mono text-[11px] transition-colors"
              >
                admin / admin123
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
