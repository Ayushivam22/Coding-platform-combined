import Editor from "@monaco-editor/react";

const MONACO_LANG_MAP = {
  cpp: "cpp",
  python: "python",
  javascript: "javascript",
  java: "java",
};

export default function CodeEditorPane({
  language,
  code,
  onCodeChange,
  onLanguageChange,
  onResetCode,
}) {
  return (
    <div className="h-full flex flex-col bg-[#121418]">
      <div className="h-9 px-3 flex items-center justify-between border-b border-white/10 bg-[#16181d] text-xs">
        <div className="flex items-center gap-2.5">
          <span className="font-medium text-zinc-400">Code</span>
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="px-2 py-0.5 rounded border border-white/10 bg-[#0f1115] text-zinc-200 focus:outline-none focus:border-zinc-500"
          >
            <option value="cpp">C++</option>
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
            <option value="java">Java</option>
          </select>
        </div>
        <button
          type="button"
          onClick={onResetCode}
          className="px-2.5 py-0.5 rounded border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
        >
          Reset
        </button>
      </div>
      <div className="flex-1 overflow-hidden">
        <Editor
          height="100%"
          language={MONACO_LANG_MAP[language] || "plaintext"}
          value={code}
          onChange={(val) => onCodeChange(val ?? "")}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 10 },
          }}
        />
      </div>
    </div>
  );
}
