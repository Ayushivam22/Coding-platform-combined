import type { LanguageConfig } from "./types.js";

export const SUPPORTED_LANGUAGES: Record<string, LanguageConfig> = {
  cpp: {
    id: "cpp",
    sourceFile: "main.cpp",
    compileCmd: (file: string) => ["g++", file, "-std=c++20", "-O2", "-o", "main"],
    runCmd: () => ["./main"],
  },
  c: {
    id: "c",
    sourceFile: "main.c",
    compileCmd: (file: string) => ["gcc", file, "-O2", "-o", "main"],
    runCmd: () => ["./main"],
  },
  python: {
    id: "python",
    sourceFile: "main.py",
    runCmd: (file: string) => ["python3", file],
  },
};

const ALIASES: Record<string, string> = {
  "c++": "cpp",
  "py": "python",
  "python3": "python",
};

export function getLanguageConfig(language: string): LanguageConfig | undefined {
  const normalized = language.trim().toLowerCase();
  const canonical = ALIASES[normalized] ?? normalized;
  return Object.hasOwn(SUPPORTED_LANGUAGES, canonical) ? SUPPORTED_LANGUAGES[canonical] : undefined;
}

export function getSupportedLanguageList(): string[] {
  return Object.keys(SUPPORTED_LANGUAGES);
}
