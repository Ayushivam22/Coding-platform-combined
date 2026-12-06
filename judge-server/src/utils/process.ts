import { spawn, type SpawnOptionsWithoutStdio } from 'node:child_process';
export interface ProcessResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut?: boolean | undefined;
  outputLimited?: boolean | undefined;
}
export interface ProcessOptions extends SpawnOptionsWithoutStdio {
  timeoutMs?: number | undefined;
  input?: string | undefined;
  maxOutputBytes?: number | undefined;
}
export function runProcess(command: string, args: string[], options: ProcessOptions = {}): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const { timeoutMs = 30000, input = '', maxOutputBytes = 65536, ...spawnOptions } = options;
    const started = performance.now();
    const child = spawn(command, args, { ...spawnOptions, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let bytes = 0;
    let timedOut = false;
    let outputLimited = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    function collect(chunks: Buffer[], chunk: Buffer) {
      const remaining = Math.max(0, maxOutputBytes - bytes);
      if (remaining) chunks.push(chunk.subarray(0, remaining));
      bytes += chunk.length;
      if (bytes > maxOutputBytes) { outputLimited = true; child.kill('SIGKILL'); }
    }
    child.stdout.on('data', (chunk: Buffer) => collect(stdout, chunk));
    child.stderr.on('data', (chunk: Buffer) => collect(stderr, chunk));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ exitCode: code ?? -1, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString(), durationMs: performance.now() - started, timedOut, outputLimited });
    });
  });
}
