import { useState, useEffect, useCallback, useRef } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from "react-router-dom";
import Header from "./components/Header";
import IdeWorkspace from "./components/IdeWorkspace";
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
  checkHealth,
  fetchCurrentUser,
  fetchProblems,
  fetchSubmissions,
  logoutUser,
} from "./lib/api";
import { useIdeExecution } from "./hooks/useIdeExecution";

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

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [problems, setProblems] = useState([]);
  const [mode, setMode] = useState("problem");
  const [language, setLanguage] = useState("cpp");
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState("");
  const [serverStatus, setServerStatus] = useState({ online: false, latency: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [submissions, setSubmissions] = useState([]);

  const codeRef = useRef(code);
  codeRef.current = code;

  const contestIdeMatch = location.pathname.match(/^\/contests\/([^/]+)\/problems\/([^/]+)$/);
  const activeContestId = contestIdeMatch ? decodeURIComponent(contestIdeMatch[1]) : null;

  const {
    isRunning,
    isSubmitting,
    activeConsoleTab,
    setActiveConsoleTab,
    activeTestcaseIdx,
    setActiveTestcaseIdx,
    stdinValue,
    setStdinValue,
    runOutput,
    setRunOutput,
    testResults,
    setTestResults,
    handleRun,
    handleSubmit,
  } = useIdeExecution({
    user,
    mode,
    problem,
    language,
    codeRef,
    activeContestId,
    pathname: location.pathname,
    setSubmissions,
  });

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

  useEffect(() => {
    checkHealth().then(setServerStatus);
    const id = setInterval(() => checkHealth().then(setServerStatus), 12000);
    return () => clearInterval(id);
  }, []);

  const switchProblem = useCallback((p) => {
    setProblem(p);
    setCode(p?.starterCode?.[language] || "");
    setActiveTestcaseIdx(0);
    setRunOutput(null);
    setTestResults(null);
  }, [language, setActiveTestcaseIdx, setRunOutput, setTestResults]);

  const switchLanguage = useCallback((lang) => {
    setLanguage(lang);
    if (mode === "problem") {
      setCode(problem?.starterCode?.[lang] || "");
    } else {
      setCode(PLAYGROUND_TEMPLATES[lang] || "");
    }
  }, [mode, problem]);

  useEffect(() => {
    if (location.pathname === "/playground" && mode !== "playground") {
      setMode("playground");
      setCode(PLAYGROUND_TEMPLATES[language] || "");
      setActiveConsoleTab("stdin");
      setRunOutput(null);
      setTestResults(null);
    } else if (contestIdeMatch || location.pathname.startsWith("/problems/")) {
      const slug = contestIdeMatch
        ? decodeURIComponent(contestIdeMatch[2])
        : decodeURIComponent(location.pathname.slice("/problems/".length));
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
  }, [language, problem, navigate, setActiveConsoleTab, setRunOutput, setTestResults]);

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
    if (targetProblem) setProblem(targetProblem);
    setMode("problem");
    if (sub.language) setLanguage(sub.language);
    setCode(sub.code || "");
    navigate(targetProblem ? `/problems/${encodeURIComponent(targetProblem.id)}` : "/problems");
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
    <IdeWorkspace
      mode={mode}
      problem={problem}
      submissions={submissions}
      language={language}
      code={code}
      onCodeChange={setCode}
      onLanguageChange={switchLanguage}
      onRestoreCode={setCode}
      activeConsoleTab={activeConsoleTab}
      onConsoleTabChange={setActiveConsoleTab}
      activeTestcaseIdx={activeTestcaseIdx}
      onTestcaseIdxChange={setActiveTestcaseIdx}
      stdinValue={stdinValue}
      onStdinChange={setStdinValue}
      runOutput={runOutput}
      testResults={testResults}
    />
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
          element={user?.role === "admin" ? <Navigate to="/contests" replace /> : ideView}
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
                    if (current) setProblem(current);
                    else switchProblem(next[0]);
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
