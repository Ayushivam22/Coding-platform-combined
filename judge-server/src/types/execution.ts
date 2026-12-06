export type ExecutionResultStatus =
  | "COMPLETED"
  | "COMPILE_ERROR"
  | "RUNTIME_ERROR"
  | "TIME_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR";

export interface ExecuteRequest {
  language: string;
  code: string;
  stdin?: string | undefined;
  timeoutMs?: number | undefined;
}

export interface ExecuteResponse {
  success: boolean;
  status: ExecutionResultStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionTime: number;
  error?: string | undefined;
}
