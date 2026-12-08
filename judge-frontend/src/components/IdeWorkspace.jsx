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
}) {
  const {
    leftWidth,
    editorHeight,
    containerRef,
    rightPaneRef,
    startDragH,
    startDragV,
  } = useSplitters();

  return (
    <main className="flex flex-1 overflow-hidden" ref={containerRef}>
      {mode === "problem" && (
        <>
          <div style={{ width: `${leftWidth}%` }} className="flex-shrink-0 h-full overflow-hidden">
            <ProblemPane
              problem={problem}
              submissions={problem ? submissions.filter((s) => s.problemId === problem.id) : []}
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
    </main>
  );
}
