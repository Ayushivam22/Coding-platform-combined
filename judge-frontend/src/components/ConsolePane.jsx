export default function ConsolePane({
  mode,
  problem,
  activeTab,
  onTabChange,
  activeTestcaseIdx,
  onTestcaseIdxChange,
  stdinValue,
  onStdinChange,
  runOutput,
  testResults,
}) {
  const tabs = mode === "playground"
    ? [
        { id: "stdin", label: "Stdin" },
        { id: "output", label: "Output" },
      ]
    : [
        { id: "testcases", label: "Testcases" },
        { id: "output", label: "Output" },
        { id: "results", label: "Results" },
      ];

  return (
    <div className="h-full flex flex-col bg-[#121418] text-zinc-200">
      <div className="h-9 px-2 flex items-center gap-1 border-b border-white/10 bg-[#16181d] text-xs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              activeTab === t.id
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 text-xs font-mono">
        {activeTab === "stdin" && (
          <textarea
            value={stdinValue}
            onChange={(e) => onStdinChange(e.target.value)}
            placeholder="Enter custom stdin..."
            className="w-full h-full min-h-[100px] p-2.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:border-zinc-500"
          />
        )}

        {activeTab === "testcases" && problem?.testcases && (
          <div className="space-y-3">
            <div className="flex gap-1.5 flex-wrap">
              {problem.testcases.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onTestcaseIdxChange(idx)}
                  className={`px-2.5 py-1 rounded-md border transition-colors ${
                    activeTestcaseIdx === idx
                      ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                      : "border-white/10 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Case {idx + 1}
                </button>
              ))}
            </div>
            {problem.testcases[activeTestcaseIdx] && (
              <div className="space-y-2.5">
                <div>
                  <div className="text-zinc-500 mb-1">Input</div>
                  <pre className="p-2.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 whitespace-pre-wrap">
                    {problem.testcases[activeTestcaseIdx].input}
                  </pre>
                </div>
                <div>
                  <div className="text-zinc-500 mb-1">Expected Output</div>
                  <pre className="p-2.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 whitespace-pre-wrap">
                    {problem.testcases[activeTestcaseIdx].expectedOutput}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "output" && (
          runOutput ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-zinc-400">
                <span>Status:</span>
                <span className="text-zinc-100 font-semibold">{runOutput.status}</span>
                {runOutput.executionTime != null && (
                  <span className="text-zinc-500">· {runOutput.executionTime}ms</span>
                )}
              </div>
              {runOutput.stdout && (
                <pre className="p-2.5 rounded-md border border-white/10 bg-[#0f1115] text-zinc-200 whitespace-pre-wrap">
                  {runOutput.stdout}
                </pre>
              )}
              {runOutput.stderr && (
                <pre className="p-2.5 rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-300 whitespace-pre-wrap">
                  {runOutput.stderr}
                </pre>
              )}
            </div>
          ) : (
            <div className="text-zinc-500">Run your code to see output.</div>
          )
        )}

        {activeTab === "results" && (
          testResults ? (
            <div className="space-y-3">
              <div
                className={`font-semibold ${
                  testResults.verdict === "ACCEPTED" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {testResults.verdict} ({testResults.testsPassed}/{testResults.totalTests} passed ·{" "}
                {testResults.totalExecutionTime}ms)
              </div>
              <div className="space-y-2">
                {testResults.results.map((r) => (
                  <div
                    key={r.caseNumber}
                    className="p-2.5 rounded-md border border-white/10 bg-[#0f1115] space-y-1.5"
                  >
                    <div className="flex justify-between">
                      <span className="text-zinc-300">Case {r.caseNumber}</span>
                      <span className={r.passed ? "text-emerald-400" : "text-rose-400"}>
                        {r.verdict}
                      </span>
                    </div>
                    {r.stderr && (
                      <pre className="text-rose-300 whitespace-pre-wrap">{r.stderr}</pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-zinc-500">Submit your code to see test results.</div>
          )
        )}
      </div>
    </div>
  );
}
