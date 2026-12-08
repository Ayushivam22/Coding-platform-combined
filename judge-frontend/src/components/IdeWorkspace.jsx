import { useState } from "react";
import ProblemPane from "./ProblemPane";
import CodeEditorPane from "./CodeEditorPane";
import ConsolePane from "./ConsolePane";
import { PLAYGROUND_TEMPLATES } from "../lib/problems";
import { useSplitters } from "../hooks/useSplitters";

export default function IdeWorkspace({
  mode,
  problem,
  submissions,
  language,
  code,
  onCodeChange,
  onLanguageChange,
  onRestoreCode,
  activeConsoleTab,
  onConsoleTabChange,
  activeTestcaseIdx,
  onTestcaseIdxChange,
  stdinValue,
  onStdinChange,
  runOutput,
  testResults,
  isRunning,
  isSubmitting,
  onRun,
  onSubmit,
}) {
  const {
    leftWidth,
    editorHeight,
    containerRef,
    rightPaneRef,
    startDragH,
    startDragV,
  } = useSplitters();

  // Mobile (< lg) switches between Problem statement and Code+Console
  const [mobilePane, setMobilePane] = useState("code");

  const filteredSubs = problem
    ? submissions.filter((s) => s.problemId === problem.id)
    : [];

  const actionBar = (
    <div className="h-12 px-4 border-t border-white/[0.07] bg-[#0f1217] flex items-center justify-end gap-2.5 flex-shrink-0">
      <button
        type="button"
        onClick={onRun}
        disabled={isRunning}
        className="text-xs font-medium px-4 py-1.5 rounded-full border border-white/10 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors disabled:opacity-50"
      >
        {isRunning ? "Running..." : "Run"}
      </button>

      {mode === "problem" && (
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="text-xs font-medium px-5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
        >
          {isSubmitting ? "Submitting..." : "Submit"}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Mobile Pane Switcher */}
      {mode === "problem" && (
        <div className="lg:hidden px-3 py-2 border-b border-white/[0.07] bg-[#13161c] flex items-center gap-1.5 text-xs flex-shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane("problem")}
            className={`flex-1 py-1.5 rounded-full font-medium transition-colors ${
              mobilePane === "problem"
                ? "bg-white/[0.1] text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Problem
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("code")}
            className={`flex-1 py-1.5 rounded-full font-medium transition-colors ${
              mobilePane === "code"
                ? "bg-white/[0.1] text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Code &amp; Console
          </button>
        </div>
      )}

      {/* Mobile Stacked View (< lg) */}
      <div className="flex-1 flex flex-col overflow-hidden lg:hidden">
        {mode === "problem" && mobilePane === "problem" ? (
          <div className="flex-1 overflow-hidden">
            <ProblemPane
              problem={problem}
              submissions={filteredSubs}
              onRestoreCode={(c) => {
                onRestoreCode(c);
                setMobilePane("code");
              }}
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="h-[55%] flex flex-col overflow-hidden">
                <CodeEditorPane
                  language={language}
                  code={code}
                  onCodeChange={onCodeChange}
                  onLanguageChange={onLanguageChange}
                  onResetCode={() => {
                    if (mode === "problem") onCodeChange(problem?.starterCode?.[language] || "");
                    else onCodeChange(PLAYGROUND_TEMPLATES[language] || "");
                  }}
                />
              </div>
              <div className="h-[45%] flex flex-col overflow-hidden bg-[var(--color-surface-1)] border-t border-border">
                <ConsolePane
                  mode={mode}
                  problem={problem}
                  activeTab={activeConsoleTab}
                  onTabChange={onConsoleTabChange}
                  activeTestcaseIdx={activeTestcaseIdx}
                  onTestcaseIdxChange={onTestcaseIdxChange}
                  stdinValue={stdinValue}
                  onStdinChange={onStdinChange}
                  runOutput={runOutput}
                  testResults={testResults}
                />
              </div>
            </div>
            {actionBar}
          </div>
        )}
      </div>

      {/* Desktop Split-Pane View (lg+) */}
      <main className="hidden lg:flex flex-1 overflow-hidden" ref={containerRef}>
        {mode === "problem" && (
          <>
            <div style={{ width: `${leftWidth}%` }} className="flex-shrink-0 h-full overflow-hidden">
              <ProblemPane
                problem={problem}
                submissions={filteredSubs}
                onRestoreCode={onRestoreCode}
              />
            </div>

            <div
              className="w-1.5 cursor-col-resize hover:bg-primary/30 transition-colors flex-shrink-0 relative group"
              onMouseDown={startDragH}
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-0.5 h-6 bg-border rounded-full group-hover:bg-primary group-hover:h-9 transition-all" />
            </div>
          </>
        )}

        <div className="flex-1 flex flex-col min-w-[380px] h-full" ref={rightPaneRef}>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div style={{ height: `${editorHeight}%` }} className="flex-shrink-0 flex flex-col overflow-hidden">
              <CodeEditorPane
                language={language}
                code={code}
                onCodeChange={onCodeChange}
                onLanguageChange={onLanguageChange}
                onResetCode={() => {
                  if (mode === "problem") onCodeChange(problem?.starterCode?.[language] || "");
                  else onCodeChange(PLAYGROUND_TEMPLATES[language] || "");
                }}
              />
            </div>

            <div
              className="h-1.5 cursor-row-resize hover:bg-primary/30 transition-colors flex-shrink-0 relative group"
              onMouseDown={startDragV}
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-0.5 w-6 bg-border rounded-full group-hover:bg-primary group-hover:w-9 transition-all" />
            </div>

            <div className="flex-1 flex flex-col overflow-hidden bg-[var(--color-surface-1)] border-t border-border">
              <ConsolePane
                mode={mode}
                problem={problem}
                activeTab={activeConsoleTab}
                onTabChange={onConsoleTabChange}
                activeTestcaseIdx={activeTestcaseIdx}
                onTestcaseIdxChange={onTestcaseIdxChange}
                stdinValue={stdinValue}
                onStdinChange={onStdinChange}
                runOutput={runOutput}
                testResults={testResults}
              />
            </div>
          </div>

          {actionBar}
        </div>
      </main>
    </div>
  );
}
