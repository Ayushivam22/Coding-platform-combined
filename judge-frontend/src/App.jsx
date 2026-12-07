import { useState, useEffect, useCallback, useRef } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from "react-router-dom";
import Header from "./components/Header";
import ProblemPane from "./components/ProblemPane";
import CodeEditorPane from "./components/CodeEditorPane";
import ConsolePane from "./components/ConsolePane";
import SettingsModal from "./components/SettingsModal";
import LoginPage from "./components/LoginPage";
import AdminDashboard from "./components/AdminDashboard";
import AdminQuestionsPage from "./components/AdminQuestionsPage";
import UserDashboard from "./components/UserDashboard";
import SubmissionsPage from "./components/SubmissionsPage";
import ProblemsPage from "./components/ProblemsPage";
import ContestsPage from "./components/ContestsPage";
import ContestDetailPage from "./components/ContestDetailPage";
import { AppBootSkeleton } from "./components/Loaders";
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
} from "./lib/api";

function ContestDetailRoute({ user, onBackToContests, onSolveProblem, onPracticeProblem, onLogout }) {
  const { contestId } = useParams();
  return (
    <ContestDetailPage
      contestId={contestId}
      user={user}
      onBackToContests={onBackToContests}
      onSolveProblem={onSolveProblem}
      onPracticeProblem={onPracticeProblem}
      onLogout={onLogout}
    />
  );
}

function normalizeOutput(s) {
  if (!s) return "";
  return s.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim().split(/\s+/).join(" ");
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
          setCode(items[0].starterCode?.[language] || "");
        } else {
          setProblem(null);
          setCode("");
        }
      })
      .catch(() => {
        setProblems([]);
        setProblem(null);
      });
    if (user.role !== "admin") {
      fetchSubmissions()
        .then((subs) => setSubmissions(Array.isArray(subs) ? subs : []))
        .catch(() => setSubmissions([]));
    } else {
      setSubmissions([]);
    }
  }, [user]);

  const handleLogout = useCallback(() => {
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
    setCode(p?.starterCode?.[language] || "");
    setActiveTestcaseIdx(0);
    setRunOutput(null);
    setTestResults(null);
  }, [language]);

  // ── Switch language ──
  const switchLanguage = useCallback((lang) => {
    setLanguage(lang);
    if (mode === "problem") {
      setCode(problem?.starterCode?.[lang] || "");
    } else {
      setCode(PLAYGROUND_TEMPLATES[lang] || "");
    }
  }, [mode, problem]);

  const contestIdeMatch = location.pathname.match(/^\/contests\/([^/]+)\/problems\/([^/]+)$/);
  const activeContestId = contestIdeMatch ? decodeURIComponent(contestIdeMatch[1]) : null;

  // ── Sync mode and selected problem with URL route ──
  useEffect(() => {
    if (location.pathname === "/playground" && mode !== "playground") {
      setMode("playground");
      setCode(PLAYGROUND_TEMPLATES[language] || "");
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
          setCode(matched.starterCode?.[language] || "");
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
          setCode(matched.starterCode?.[language] || "");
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
      setCode(PLAYGROUND_TEMPLATES[language] || "");
      setActiveConsoleTab("stdin");
      navigate("/playground");
    } else {
      setCode(problem?.starterCode?.[language] || "");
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

    const results = [];
    let overallVerdict = "ACCEPTED";
    let totalTime = 0;

    try {
      for (let i = 0; i < problem.testcases.length; i++) {
        const tc = problem.testcases[i];
        const res = await executeCode({ language, code: codeRef.current, stdin: tc.input });
        totalTime += res.executionTime || 0;

        if (res.status === "COMPILE_ERROR" || res.status === "RUNTIME_ERROR" || res.status === "TIME_LIMIT_EXCEEDED") {
          overallVerdict = res.status;
          results.push({ caseNumber: i + 1, input: tc.input, expectedOutput: tc.expectedOutput, actualOutput: res.stdout || "", passed: false, verdict: res.status, stderr: res.stderr, executionTime: res.executionTime });
          break;
        }

        const passed = normalizeOutput(res.stdout) === normalizeOutput(tc.expectedOutput);
        if (!passed && overallVerdict === "ACCEPTED") overallVerdict = "WRONG_ANSWER";
        results.push({ caseNumber: i + 1, input: tc.input, expectedOutput: tc.expectedOutput, actualOutput: res.stdout || "", passed, verdict: passed ? "ACCEPTED" : "WRONG_ANSWER", executionTime: res.executionTime });
      }

      const evaluation = {
        verdict: overallVerdict,
        totalExecutionTime: totalTime,
        testsPassed: results.filter((r) => r.passed).length,
        totalTests: problem.testcases.length,
        results,
      };
      setTestResults(evaluation);

      // Save to submission history in PostgreSQL
      const sub = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        problemId: problem.id,
        problemTitle: problem.title,
        language,
        verdict: overallVerdict,
        executionTime: Math.round(totalTime),
        testsPassed: evaluation.testsPassed,
        totalTests: evaluation.totalTests,
        code: codeRef.current,
      };
      try {
        const saved = await saveSubmission(sub);
        sub.id = saved.id;
        sub.timestamp = saved.timestamp;
      } catch (saveErr) {
        console.error("Failed to persist submission:", saveErr);
      }
      if (activeContestId) {
        try {
          await submitContestSolution(activeContestId, {
            problemId: problem.id,
            language,
            verdict: overallVerdict,
            executionTime: Math.round(totalTime),
            testsPassed: evaluation.testsPassed,
            totalTests: evaluation.totalTests,
            code: codeRef.current,
          });
        } catch (contestErr) {
          setTestResults((prev) =>
            prev
              ? {
                  ...prev,
                  results: [
                    ...prev.results,
                    {
                      caseNumber: "Contest",
                      passed: false,
                      verdict: "CONTEST_NOTICE",
                      stderr: contestErr.message,
                    },
                  ],
                }
              : prev
          );
        }
      }
      setSubmissions((prev) => [sub, ...prev].slice(0, 50));
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, mode, problem, language, activeContestId]);

  // ── Keyboard shortcuts (IDE only, regular users) ──
  useEffect(() => {
    if (!user || user.role === "admin") return;
    const isIdeRoute =
      location.pathname.startsWith("/problems/") ||
      location.pathname === "/playground" ||
      Boolean(activeContestId);
    if (!isIdeRoute) return;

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
  }, [user, location.pathname, activeContestId, handleRun, handleSubmit]);

  // ── Restore code from a past submission ──
  const restoreCode = useCallback((subCode) => {
    setCode(subCode);
  }, []);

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
    return <AppBootSkeleton />;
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
                navigate(u?.role === "admin" ? "/admin" : "/problems");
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
          <CodeEditorPane
            language={language}
            code={code}
            onCodeChange={setCode}
            onLanguageChange={switchLanguage}
            onResetCode={() => {
              if (mode === "problem") setCode(problem?.starterCode?.[language] || "");
              else setCode(PLAYGROUND_TEMPLATES[language] || "");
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
    <div className="flex flex-col w-screen h-screen bg-[#0b0d11] overflow-hidden">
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
        <Route
          path="/login"
          element={<Navigate to={user?.role === "admin" ? "/admin" : "/problems"} replace />}
        />
        <Route
          path="/problems"
          element={
            user?.role === "admin" ? (
              <Navigate to="/admin" replace />
            ) : (
              <ProblemsPage
                user={user}
                problems={problems}
                submissions={submissions}
                onSelectProblem={selectProblemAndOpenIde}
                onContestsOpen={() => navigate("/contests")}
                onPlaygroundOpen={() => switchMode("playground")}
                onSubmissionsOpen={() => navigate("/submission")}
                onDashboardOpen={() => navigate("/dashboard")}
                onAdminOpen={() => navigate("/admin")}
                onLogout={handleLogout}
              />
            )
          }
        />
        <Route
          path="/problems/:problemId"
          element={user?.role === "admin" ? <Navigate to="/admin" replace /> : ideView}
        />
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
              onPracticeProblem={(p) => {
                switchProblem(p);
                setMode("problem");
                setActiveConsoleTab("testcases");
                navigate(`/problems/${encodeURIComponent(p.id)}`);
              }}
              onLogout={handleLogout}
            />
          }
        />
        <Route
          path="/contests/:contestId/problems/:problemId"
          element={
            user?.role === "admin" ? (
              <Navigate to="/contests" replace />
            ) : (
              ideView
            )
          }
        />
        <Route
          path="/playground"
          element={user?.role === "admin" ? <Navigate to="/admin" replace /> : ideView}
        />
        <Route
          path="/dashboard"
          element={
            user?.role === "admin" ? (
              <Navigate to="/admin" replace />
            ) : (
              <UserDashboard
                user={user}
                problems={problems}
                submissions={submissions}
                onBack={() => navigate("/problems")}
                onAdminOpen={() => navigate("/admin")}
                onLogout={handleLogout}
                onOpenSubmission={openSubmissionInIde}
              />
            )
          }
        />
        <Route
          path="/submission"
          element={
            user?.role === "admin" ? (
              <Navigate to="/admin" replace />
            ) : (
              <SubmissionsPage
                user={user}
                submissions={submissions}
                onBack={() => navigate("/problems")}
                onDashboardOpen={() => navigate("/dashboard")}
                onAdminOpen={() => navigate("/admin")}
                onLogout={handleLogout}
                onOpenSubmission={openSubmissionInIde}
              />
            )
          }
        />
        <Route
          path="/admin"
          element={
            user?.role === "admin" ? (
              <AdminDashboard
                problems={problems}
                user={user}
                onOpenQuestionSetter={() => navigate("/admin/questions")}
              />
            ) : (
              <Navigate to="/problems" replace />
            )
          }
        />
        <Route
          path="/admin/questions"
          element={
            user?.role === "admin" ? (
              <AdminQuestionsPage
                problems={problems}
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
        <Route
          path="*"
          element={<Navigate to={user?.role === "admin" ? "/admin" : "/problems"} replace />}
        />
      </Routes>

      {settingsOpen && user?.role !== "admin" && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onHealthCheck={() => checkHealth().then(setServerStatus)}
        />
      )}
    </div>
  );
}
