import { execInContainer } from "../container/docker.js";
import {
  ExecutionStatus,
  type ExecutionResult,
} from "./types.js";

export async function execute(
  containerId: string,
  inputFile: string = "input.txt",
  runCommand: string[] = ["./main"],
  options?: { timeoutMs?: number | undefined } | undefined
): Promise<ExecutionResult> {
  const result = await execInContainer(
    containerId,
    runCommand,
    {
      stdinFile: inputFile,
      timeoutMs: options?.timeoutMs,
    }
  );

  if (result.timedOut) {
    return {
      status: ExecutionStatus.TIME_LIMIT_EXCEEDED,
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: null,
      durationMs: options?.timeoutMs ?? result.durationMs,
    };
  }

  return {
    status:
      result.exitCode === 0
        ? ExecutionStatus.SUCCESS
        : ExecutionStatus.RUNTIME_ERROR,

    stdout: result.stdout,
    stderr: result.stderr,

    exitCode: result.exitCode,
    durationMs: result.durationMs,
  };
}