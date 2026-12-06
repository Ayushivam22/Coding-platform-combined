import { execInContainer } from "../container/docker.js";
import type { CompileResult } from "./types.js";

export async function compile(
  containerId: string,
  command: string[] = [
    "g++",
    "main.cpp",
    "-std=c++20",
    "-O2",
    "-o",
    "main",
  ],
  options?: { timeoutMs?: number }
): Promise<CompileResult> {
  const result = await execInContainer(containerId, command, {
    timeoutMs: options?.timeoutMs ?? 15000,
  });

  return {
    success: result.exitCode === 0,
    exitCode: result.exitCode,
    stdout: result.stdout,
    stderr: result.stderr,
    durationMs: result.durationMs,
  };
}