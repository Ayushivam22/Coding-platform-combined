import { useState, useEffect, useCallback, useRef } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from "react-router-dom";
import Header from "./components/Header";
import ProblemPane from "./components/ProblemPane";
import CodeEditorPane from "./components/CodeEditorPane";
import ConsolePane from "./components/ConsolePane";
import SettingsModal from "./components/SettingsModal";
import LoginPage from "./components/LoginPage";
import AdminDashboard from "./components/AdminDashboard";
import UserDashboard from "./components/UserDashboard";
import SubmissionsPage from "./components/SubmissionsPage";
import ProblemsPage from "./components/ProblemsPage";
import ContestsPage from "./components/ContestsPage";
import ContestDetailPage from "./components/ContestDetailPage";
import { PLAYGROUND_TEMPLATES } from "./lib/problems";
import {
  executeCode,
  checkHealth,
  fetchCurrentUser,
  fetchProblems,
  fetchSubmissions,
  saveSubmission,
  submitContestSolution,
  logoutUser,
  fetchSubmission,
  fetchSolved,
  draftRequest,
  fetchContestDetail,
} from "./lib/api";

function ContestDetailRoute({ user, onBackToContests, onSolveProblem, onLogout }) {
  const { contestId } = useParams();
  return (
    <ContestDetailPage
      contestId={contestId}
      user={user}
      onBackToContests={onBackToContests}
      onSolveProblem={onSolveProblem}
      onLogout={onLogout}
    />
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [problems, setProblems] = useState([]);
  const [mode, setMode] = useState("problem"); // "problem" | "playground"
  const [language, setLanguage] = useState("cpp");
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState("");
  const [serverStatus, setServerStatus] = useState({ online: false, latency: null });
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Console state
  const [activeConsoleTab, setActiveConsoleTab] = useState("testcases");
  const [activeTestcaseIdx, setActiveTestcaseIdx] = useState(0);
  const [stdinValue, setStdinValue] = useState("");
  const [runOutput, setRunOutput] = useState(null);
  const [testResults, setTestResults] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [solvedProblemIds, setSolvedProblemIds] = useState([]);
  const [draftStatus, setDraftStatus] = useState('');
  const draftTimers = useRef(new Map());
  const draftWrites = useRef(new Map());
  const draftGeneration = useRef(0);
  const submissionGeneration = useRef(0);
  const draftProblem = mode === 'playground' ? '__playground__' : problem?.id;
  const draftKey = user && draftProblem ? `codeforge:${user.id}:${draftProblem}:${language}` : null;

  useEffect(() => {
    if (!draftKey) return;
    let cancelled = false;
    const generation = ++draftGeneration.current;
    const fallback = mode === 'playground' ? PLAYGROUND_TEMPLATES[language] || '' : problem?.starterCode?.[language] || '';
    let local = null;
    try { local = localStorage.getItem(draftKey); } catch { /* Storage may be disabled. */ }
    setCode(local ?? fallback);
    setDraftStatus(local === null ? '' : 'Draft saved on this device');
    if (local === null) draftRequest(draftProblem, language).then(draft => {
      if (!cancelled && generation === draftGeneration.current && draft.code !== null) setCode(draft.code);
    }).catch(() => { if (!cancelled) setDraftStatus('Draft sync unavailable'); });
    return () => { cancelled = true; };
  }, [draftKey]);

  const editCode = (value) => {
    const next = value ?? '';
    setCode(next);
    draftGeneration.current++;
    if (!draftKey) return;
    try { localStorage.setItem(draftKey, next); setDraftStatus('Draft saved on this device'); }
    catch { setDraftStatus('Device storage unavailable'); }
    clearTimeout(draftTimers.current.get(draftKey));
    const key = draftKey;
    const timer = setTimeout(() => {
      const previous = draftWrites.current.get(key) || Promise.resolve();
      const write = previous.catch(() => {}).then(() => draftRequest(draftProblem, language, next));
      draftWrites.current.set(key, write);
      write.catch(() => setDraftStatus('Draft saved locally; sync unavailable'));
    }, 500);
    draftTimers.current.set(key, timer);
  };

  useEffect(() => () => {
    for (const timer of draftTimers.current.values()) clearTimeout(timer);
    submissionGeneration.current++;
  }, []);

  // Refs
  const codeRef = useRef(code);
  codeRef.current = code;

  // ── Restore session & load problems/submissions ──
  useEffect(() => {
    fetchCurrentUser()
      .then((u) => setUser(u))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchProblems()
      .then((list) => {
        const items = Array.isArray(list) ? list : [];
        setProblems(items);
        if (items.length) {
          setProblem(items[0]);
        } else {
          setProblem(null);
          setCode("");
        }
      })
      .catch(() => {
        setProblems([]);
        setProblem(null);
      });
    fetchSolved().then(setSolvedProblemIds).catch(() => setSolvedProblemIds([]));
    fetchSubmissions()
      .then((subs) => setSubmissions(Array.isArray(subs) ? subs : []))
      .catch(() => setSubmissions([]));
  }, [user]);

  const handleLogout = useCallback(() => {
    submissionGeneration.current++;
    for (const timer of draftTimers.current.values()) clearTimeout(timer);
    setSolvedProblemIds([]);
    logoutUser();
    setUser(null);
    setProblems([]);
    setProblem(null);
    setSubmissions([]);
    setCode("");
    navigate("/login");
  }, [navigate]);

  // ── Health check loop ──
  useEffect(() => {
    checkHealth().then(setServerStatus);
    const id = setInterval(() => checkHealth().then(setServerStatus), 12000);
    return () => clearInterval(id);
  }, []);

  // ── Switch problem ──
  const switchProblem = useCallback((p) => {
    setProblem(p);
    setActiveTestcaseIdx(0);
    setRunOutput(null);
    setTestResults(null);
  }, [language]);

  // ── Switch language ──
  const switchLanguage = useCallback((lang) => {
    setLanguage(lang);

  }, [mode, problem]);

  const contestIdeMatch = location.pathname.match(/^\/contests\/([^/]+)\/problems\/([^/]+)$/);
  const activeContestId = contestIdeMatch ? decodeURIComponent(contestIdeMatch[1]) : null;
  useEffect(() => {
    if (!activeContestId || !user) return;
    let cancelled = false;
    fetchContestDetail(activeContestId).then(data => {
      if (cancelled) return;
      const selected = data.problems.find(p => p.id === decodeURIComponent(contestIdeMatch[2]));
      if (selected) { setProblem(selected); setMode('problem'); }
      else navigate(`/contests/${encodeURIComponent(activeContestId)}`, { replace: true });
    }).catch(() => { if (!cancelled) navigate('/contests', { replace: true }); });
    return () => { cancelled = true; };
  }, [activeContestId, location.pathname, user]);


  // ── Sync mode and selected problem with URL route ──
  useEffect(() => {
    if (location.pathname === "/playground" && mode !== "playground") {
      setMode("playground");
      setActiveConsoleTab("stdin");
      setRunOutput(null);
      setTestResults(null);
    } else if (contestIdeMatch) {
      const slug = decodeURIComponent(contestIdeMatch[2]);
      const matched = problems.find((p) => p.id === slug);
      if (matched) {
        if (mode !== "problem") setMode("problem");
        if (problem?.id !== matched.id) {
          setProblem(matched);
          setActiveTestcaseIdx(0);
          setActiveConsoleTab("testcases");
          setRunOutput(null);
          setTestResults(null);
        }
      }
    } else if (location.pathname.startsWith("/problems/")) {
      const slug = decodeURIComponent(location.pathname.slice("/problems/".length));
      const matched = problems.find((p) => p.id === slug);
      if (matched) {
        if (mode !== "problem") setMode("problem");
        if (problem?.id !== matched.id) {
          setProblem(matched);
          setActiveTestcaseIdx(0);
          setActiveConsoleTab("testcases");
          setRunOutput(null);
          setTestResults(null);
        }
      }
    }
  }, [location.pathname, mode, language, problems, problem]);

  // ── Switch mode ──
  const switchMode = useCallback((newMode) => {
    setMode(newMode);
    if (newMode === "playground") {
      setActiveConsoleTab("stdin");
      navigate("/playground");
    } else {
      setActiveConsoleTab("testcases");
      navigate(problem ? `/problems/${encodeURIComponent(problem.id)}` : "/problems");
    }
    setRunOutput(null);
    setTestResults(null);
  }, [language, problem, navigate]);

  // ── Run (Ctrl+Enter) ──
  const handleRun = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);
    setActiveConsoleTab("output");

    const stdin = mode === "playground"
      ? stdinValue
      : (problem?.testcases?.[activeTestcaseIdx]?.input || "");

    try {
      const res = await executeCode({ language, code: codeRef.current, stdin });
      setRunOutput(res);
    } catch (err) {
      setRunOutput({ status: "INTERNAL_ERROR", stdout: "", stderr: err.message, exitCode: null, executionTime: 0 });
    } finally {
      setIsRunning(false);
    }
  }, [isRunning, mode, stdinValue, problem, activeTestcaseIdx, language]);

  // ── Submit (Ctrl+Shift+Enter) ──
  const handleSubmit = useCallback(async () => {
    if (isSubmitting || mode !== "problem" || !problem) return;
    setIsSubmitting(true);
    setActiveConsoleTab("results");

    const generation = ++submissionGeneration.current;
    setTestResults({ verdict: 'QUEUED', testsPassed: 0, totalTests: 0, totalExecutionTime: 0, results: [] });
    try {
      const payload = { problemId: problem.id, language, code: codeRef.current, requestId: crypto.randomUUID() };
      let saved = activeContestId ? await submitContestSolution(activeContestId, payload) : await saveSubmission(payload);
      setSubmissions(previous => [saved, ...previous.filter(s => s.id !== saved.id)].slice(0, 50));
      const deadline = Date.now() + 16 * 60 * 1000;
      while (['PENDING', 'QUEUED', 'COMPILING', 'RUNNING'].includes(saved.verdict)) {
        if (generation !== submissionGeneration.current) return;
        setTestResults({ verdict: saved.verdict, testsPassed: 0, totalTests: saved.totalTests, totalExecutionTime: 0, results: [] });
        if (Date.now() > deadline) throw new Error('Submission is still queued. Check submission history for its result.');
        await new Promise(resolve => setTimeout(resolve, 1200));
        saved = await fetchSubmission(saved.id);
      }
      if (generation !== submissionGeneration.current) return;
      setTestResults({ verdict: saved.verdict, testsPassed: saved.testsPassed, totalTests: saved.totalTests,
        totalExecutionTime: saved.executionTime, results: saved.diagnostic ? [{ caseNumber: 'Compiler', verdict: saved.verdict, stderr: saved.diagnostic }] : [] });
      setSubmissions(previous => [saved, ...previous.filter(s => s.id !== saved.id)].slice(0, 50));
      fetchSolved().then(setSolvedProblemIds).catch(() => {});
    } catch (error) {
      if (generation === submissionGeneration.current) setTestResults({ verdict: 'SUBMISSION_NOTICE', testsPassed: 0, totalTests: 0, totalExecutionTime: 0,
        results: [{ caseNumber: 'Status', verdict: 'NOTICE', stderr: error.message }] });
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, mode, problem, language, activeContestId]);

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleRun();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleRun, handleSubmit]);

  // ── Restore code from a past submission ──
  const restoreCode = (subCode) => {
    editCode(subCode);
  };

  // ── Splitter state ──
  const [leftWidth, setLeftWidth] = useState(42); // percentage
  const [editorHeight, setEditorHeight] = useState(60); // percentage
  const isDraggingH = useRef(false);
  const isDraggingV = useRef(false);
  const containerRef = useRef(null);
  const rightPaneRef = useRef(null);

  useEffect(() => {
    const onMove = (e) => {
      if (isDraggingH.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        if (pct > 18 && pct < 72) setLeftWidth(pct);
      }
      if (isDraggingV.current && rightPaneRef.current) {
        const rect = rightPaneRef.current.getBoundingClientRect();
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        if (pct > 20 && pct < 85) setEditorHeight(pct);
      }
    };
    const onUp = () => {
      isDraggingH.current = false;
      isDraggingV.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  if (!authChecked) {
    return (
      <div className="w-screen h-screen bg-[#0f1115] text-zinc-400 flex items-center justify-center text-xs">
        Loading...
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route
          path="/login"
          element={
            <LoginPage
              onLogin={(u) => {
                setUser(u);
                navigate(u.role === 'admin' ? '/admin' : '/dashboard');
              }}
            />
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const openSubmissionInIde = (sub) => {
    const targetProblem = problems.find((p) => p.id === sub.problemId);
    if (targetProblem) {
      setProblem(targetProblem);
    }
    setMode("problem");
    if (sub.language) setLanguage(sub.language);
    try { localStorage.setItem(`codeforge:${user.id}:${sub.problemId}:${sub.language}`, sub.code || ''); } catch { /* Optional storage. */ }
    setCode(sub.code || "");
    navigate(
      targetProblem
        ? `/problems/${encodeURIComponent(targetProblem.id)}`
        : "/problems"
    );
  };

  const selectProblemAndOpenIde = (p) => {
    switchProblem(p);
    setMode("problem");
    setActiveConsoleTab("testcases");
    if (activeContestId) {
      navigate(`/contests/${encodeURIComponent(activeContestId)}/problems/${encodeURIComponent(p.id)}`);
    } else {
      navigate(`/problems/${encodeURIComponent(p.id)}`);
    }
  };

  const openContestProblemInIde = (p, contestObj) => {
    switchProblem(p);
    setMode("problem");
    setActiveConsoleTab("testcases");
    navigate(`/contests/${encodeURIComponent(contestObj.id)}/problems/${encodeURIComponent(p.id)}`);
  };

  const ideView = (
    <main className="flex flex-1 overflow-hidden" ref={containerRef}>
      {/* Left Pane — Problem Statement */}
      {mode === "problem" && (
        <>
          <div style={{ width: `${leftWidth}%` }} className="flex-shrink-0 h-full overflow-hidden">
            <ProblemPane
              problem={problem}
              submissions={problem ? submissions.filter((s) => s.problemId === problem.id) : []}
              onRestoreCode={restoreCode}
            />
          </div>

          {/* Horizontal Splitter */}
          <div
            className="w-1.5 cursor-col-resize hover:bg-primary/30 transition-colors flex-shrink-0 relative group"
            onMouseDown={() => { isDraggingH.current = true; document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none"; }}
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-0.5 h-6 bg-border rounded-full group-hover:bg-primary group-hover:h-9 transition-all" />
          </div>
        </>
      )}

      {/* Right Pane — Editor + Console */}
      <div className="flex-1 flex flex-col min-w-[380px] h-full" ref={rightPaneRef}>
        {/* Editor */}
        <div style={{ height: `${editorHeight}%` }} className="flex-shrink-0 flex flex-col overflow-hidden">
          <div className="px-3 py-1 text-xs text-zinc-400" role="status">{draftStatus}</div>
          <CodeEditorPane
            language={language}
            code={code}
            onCodeChange={editCode}
            onLanguageChange={switchLanguage}
            onResetCode={() => {
              editCode(mode === "problem" ? problem?.starterCode?.[language] || "" : PLAYGROUND_TEMPLATES[language] || "");
            }}
          />
        </div>

        {/* Vertical Splitter */}
        <div
          className="h-1.5 cursor-row-resize hover:bg-primary/30 transition-colors flex-shrink-0 relative group"
          onMouseDown={() => { isDraggingV.current = true; document.body.style.cursor = "row-resize"; document.body.style.userSelect = "none"; }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-0.5 w-6 bg-border rounded-full group-hover:bg-primary group-hover:w-9 transition-all" />
        </div>

        {/* Console */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[var(--color-surface-1)] border-t border-border">
          <ConsolePane
            mode={mode}
            problem={problem}
            activeTab={activeConsoleTab}
            onTabChange={setActiveConsoleTab}
            activeTestcaseIdx={activeTestcaseIdx}
            onTestcaseIdxChange={setActiveTestcaseIdx}
            stdinValue={stdinValue}
            onStdinChange={setStdinValue}
            runOutput={runOutput}
            testResults={testResults}
          />
        </div>
      </div>
    </main>
  );

  return (
    <div className="flex flex-col w-screen h-screen bg-[#0f1115] overflow-hidden">
      <Header
        user={user}
        problem={problem}
        problems={problems}
        onSelectProblem={selectProblemAndOpenIde}
        language={language}
        onLanguageChange={switchLanguage}
        serverStatus={serverStatus}
        isRunning={isRunning}
        isSubmitting={isSubmitting}
        onRun={handleRun}
        onSubmit={handleSubmit}
        onSettingsOpen={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <Routes>
        <Route path="/login" element={<Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />} />
        <Route
          path="/problems"
          element={
            <ProblemsPage
              user={user}
              problems={problems}
              submissions={submissions}
              solvedProblemIds={solvedProblemIds}
              onSelectProblem={selectProblemAndOpenIde}
              onContestsOpen={() => navigate("/contests")}
              onPlaygroundOpen={() => switchMode("playground")}
              onSubmissionsOpen={() => navigate("/submission")}
              onDashboardOpen={() => navigate("/dashboard")}
              onAdminOpen={() => navigate("/admin")}
              onLogout={handleLogout}
            />
          }
        />
        <Route path="/problems/:problemId" element={ideView} />
        <Route
          path="/contests"
          element={
            <ContestsPage
              user={user}
              onProblemsOpen={() => navigate("/problems")}
              onPlaygroundOpen={() => switchMode("playground")}
              onSubmissionsOpen={() => navigate("/submission")}
              onDashboardOpen={() => navigate("/dashboard")}
              onAdminOpen={() => navigate("/admin")}
              onOpenContest={(id) => navigate(`/contests/${encodeURIComponent(id)}`)}
              onLogout={handleLogout}
            />
          }
        />
        <Route
          path="/contests/:contestId"
          element={
            <ContestDetailRoute
              user={user}
              onBackToContests={() => navigate("/contests")}
              onSolveProblem={openContestProblemInIde}
              onLogout={handleLogout}
            />
          }
        />
        <Route path="/contests/:contestId/problems/:problemId" element={ideView} />
        <Route path="/playground" element={ideView} />
        <Route
          path="/dashboard"
          element={
            <UserDashboard
              user={user}
              problems={problems}
              submissions={submissions}
              onBack={() => navigate("/problems")}
              onAdminOpen={() => navigate("/admin")}
              onLogout={handleLogout}
              onOpenSubmission={openSubmissionInIde}
            />
          }
        />
        <Route
          path="/submission"
          element={
            <SubmissionsPage
              user={user}
              submissions={submissions}
              onBack={() => navigate("/problems")}
              onDashboardOpen={() => navigate("/dashboard")}
              onAdminOpen={() => navigate("/admin")}
              onLogout={handleLogout}
              onOpenSubmission={openSubmissionInIde}
            />
          }
        />
        <Route
          path="/admin"
          element={
            user?.role === "admin" ? (
              <AdminDashboard
                problems={problems}
                user={user}
                onBack={() => navigate("/problems")}
                onLogout={handleLogout}
                onProblemsChange={(next) => {
                  setProblems(next);
                  if (next.length) {
                    const current = next.find((p) => p.id === problem?.id);
                    if (current) {
                      setProblem(current);
                    } else {
                      switchProblem(next[0]);
                    }
                  } else {
                    setProblem(null);
                    setCode("");
                  }
                }}
              />
            ) : (
              <Navigate to="/problems" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/problems" replace />} />
      </Routes>

      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onHealthCheck={() => checkHealth().then(setServerStatus)}
        />
      )}
    </div>
  );
}
