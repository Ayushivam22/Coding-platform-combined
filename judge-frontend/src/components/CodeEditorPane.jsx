import Editor from "@monaco-editor/react";
import Dropdown from "./Dropdown";

const MONACO_LANG_MAP = {
  cpp: "cpp",
  c: "c",
  python: "python",
};

export default function CodeEditorPane({
  language,
  code,
  onCodeChange,
  onLanguageChange,
  onResetCode,
}) {
  return (
    <div className="h-full flex flex-col bg-[#0f1217]">
      <div className="h-10 px-3 flex items-center justify-between border-b border-white/[0.07] bg-[#13161c] text-xs">
        <div className="flex items-center gap-2.5">
          <span className="font-medium text-zinc-400">Code</span>
          <Dropdown
            size="sm"
            value={language}
            onChange={onLanguageChange}
            options={[
              { value: "cpp", label: "C++" },
              { value: "c", label: "C" },
              { value: "python", label: "Python" },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={onResetCode}
          className="px-3 py-1 rounded-full border border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors"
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
