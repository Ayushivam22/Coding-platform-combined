export interface LanguageConfig {
  id: string;
  sourceFile: string;
  compileCmd?: (sourceFile: string) => string[];
  runCmd: (sourceFile: string) => string[];
  image?: string;
}
