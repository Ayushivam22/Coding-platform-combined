export enum ExecutionStatus {
  SUCCESS,
  RUNTIME_ERROR,
  TIME_LIMIT_EXCEEDED,
}

export interface ExecuteOptions {
  stdin?: string | undefined;
  timeoutMs?: number | undefined;
}

export interface ExecutionResult {
  status: ExecutionStatus;

  stdout: string;
  stderr: string;

  exitCode: number | null;
  durationMs: number;
}