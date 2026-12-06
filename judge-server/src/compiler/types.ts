export interface CompileResult {
  success: boolean;
  exitCode: number;
  executablePath?: string | undefined;
  stdout: string;
  stderr: string;
  durationMs: number;
}