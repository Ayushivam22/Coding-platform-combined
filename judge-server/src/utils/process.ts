import { spawn, type SpawnOptionsWithoutStdio } from "node:child_process";

export interface ProcessResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut?: boolean | undefined;
}

export interface ProcessOptions extends SpawnOptionsWithoutStdio {
  timeoutMs?: number | undefined;
}

export async function runProcess(
  command: string,
  args: string[],
  options: ProcessOptions = {}
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    let timedOut = false;
    let timer: NodeJS.Timeout | undefined;

    const child = spawn(command, args, {
      ...options,
      stdio: ["ignore", "pipe", "pipe"],
    });

    if (options.timeoutMs && options.timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill("SIGKILL");
        } catch {
          // Process may have already exited
        }
      }, options.timeoutMs);
    }

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      if (timer) clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      resolve({
        exitCode: timedOut ? -1 : (code ?? -1),
        stdout,
        stderr,
        durationMs: performance.now() - start,
        timedOut,
      });
    });
  });
}