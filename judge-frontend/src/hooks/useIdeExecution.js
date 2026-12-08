import { useCallback, useEffect, useState } from "react";
import { executeCode, saveSubmission, submitContestSolution } from "../lib/api";

function normalizeOutput(s) {
  if (!s) return "";
  return s.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim().split(/\s+/).join(" ");
}

export function useIdeExecution({
  user,
  mode,
  problem,
  language,
  codeRef,
  activeContestId,
  pathname,
  setSubmissions,
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeConsoleTab, setActiveConsoleTab] = useState("testcases");
  const [activeTestcaseIdx, setActiveTestcaseIdx] = useState(0);
  const [stdinValue, setStdinValue] = useState("");
  const [runOutput, setRunOutput] = useState(null);
  const [testResults, setTestResults] = useState(null);

  const handleRun = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);
    setActiveConsoleTab("output");

    const stdin =
      mode === "playground"
        ? stdinValue
        : problem?.testcases?.[activeTestcaseIdx]?.input || "";

    try {
      const res = await executeCode({ language, code: codeRef.current, stdin });
      setRunOutput(res);
    } catch (err) {
      setRunOutput({
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr: err.message,
        exitCode: null,
        executionTime: 0,
      });
    } finally {
      setIsRunning(false);
    }
  }, [isRunning, mode, stdinValue, problem, activeTestcaseIdx, language, codeRef]);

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

        if (
          res.status === "COMPILE_ERROR" ||
          res.status === "RUNTIME_ERROR" ||
          res.status === "TIME_LIMIT_EXCEEDED"
        ) {
          overallVerdict = res.status;
          results.push({
            caseNumber: i + 1,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: res.stdout || "",
            passed: false,
            verdict: res.status,
            stderr: res.stderr,
            executionTime: res.executionTime,
          });
          break;
        }

        const passed = normalizeOutput(res.stdout) === normalizeOutput(tc.expectedOutput);
        if (!passed && overallVerdict === "ACCEPTED") overallVerdict = "WRONG_ANSWER";
        results.push({
          caseNumber: i + 1,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          actualOutput: res.stdout || "",
          passed,
          verdict: passed ? "ACCEPTED" : "WRONG_ANSWER",
          executionTime: res.executionTime,
        });
      }

      const evaluation = {
        verdict: overallVerdict,
        totalExecutionTime: totalTime,
        testsPassed: results.filter((r) => r.passed).length,
        totalTests: problem.testcases.length,
        results,
      };
      setTestResults(evaluation);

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
  }, [isSubmitting, mode, problem, language, activeContestId, codeRef, setSubmissions]);

  useEffect(() => {
    if (!user || user.role === "admin") return;
    const isIdeRoute =
      pathname.startsWith("/problems/") ||
      pathname === "/playground" ||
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
  }, [user, pathname, activeContestId, handleRun, handleSubmit]);

  return {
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
  };
}
