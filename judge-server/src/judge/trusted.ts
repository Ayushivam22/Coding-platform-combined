import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getLanguageConfig } from '../languages/config.js';
import { createWorkspace, removeWorkspace } from '../workspace/workspace.js';
import { runProcess, type ProcessResult } from '../utils/process.js';

export interface TrustedRequest {
  language: string;
  code: string;
  testcases: { input: string; expectedOutput: string }[];
  timeoutMs: number;
  memoryLimitMb: number;
}
export function validateTrustedRequest(value: TrustedRequest): boolean {
  return Boolean(value && typeof value.language === 'string' && getLanguageConfig(value.language) &&
    typeof value.code === 'string' && value.code.trim() && Buffer.byteLength(value.code) <= 65536 &&
    Number.isInteger(value.timeoutMs) && value.timeoutMs >= 100 && value.timeoutMs <= 5000 &&
    Number.isInteger(value.memoryLimitMb) && value.memoryLimitMb >= 32 && value.memoryLimitMb <= 512 &&
    Array.isArray(value.testcases) && value.testcases.length > 0 && value.testcases.length <= 100 &&
    value.testcases.every(t => t && typeof t.input === 'string' && typeof t.expectedOutput === 'string' && Buffer.byteLength(t.input) <= 65536 && Buffer.byteLength(t.expectedOutput) <= 65536));
}
export function normalizeOutput(value: string): string {
  return value.replace(/\r\n?/g, '\n').trim().split(/\s+/).join(' ');
}
export function executionVerdict(result: ProcessResult): string {
  if (result.outputLimited) return 'OUTPUT_LIMIT_EXCEEDED';
  if (result.timedOut) return 'TIME_LIMIT_EXCEEDED';
  if (result.exitCode === 124) return 'TIME_LIMIT_EXCEEDED';
  if ([125, 126, 127].includes(result.exitCode)) return 'INTERNAL_ERROR';
  return result.exitCode === 0 ? 'ACCEPTED' : 'RUNTIME_ERROR';
}

// Each case gets a fresh container. Expected outputs never enter its filesystem.
export async function runTrusted(request: TrustedRequest, customRun = false) {
  if (!validateTrustedRequest(request)) throw new Error('Invalid judge request');
  const language = getLanguageConfig(request.language)!;
  const workspace = await createWorkspace(`trusted-${randomUUID()}`);
  const image = process.env.DOCKER_IMAGE || 'codeforge-runner:local';
  let testsPassed = 0;
  let executionTime = 0;
  let stdout = '';
  let stderr = '';
  let verdict = 'ACCEPTED';
  let diagnostic = '';
  const deadline = Date.now() + 600000;
  async function isolated(command: string[], input: string, compiling: boolean) {
    const name = `codeforge-${randomUUID()}`;
    const memory = compiling ? 512 : request.memoryLimitMb;
    const args = ['run', '--rm', '--name', name, '--label', 'codeforge.managed=true',
      '--network', 'none', '--cpus', '1', '--memory', `${memory}m`, '--memory-swap', `${memory}m`,
      '--pids-limit', '32', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--user', '65534:65534', '--read-only', '--tmpfs', '/tmp:rw,noexec,nosuid,size=32m',
      '--ulimit', 'fsize=16384:16384', '--workdir', '/workspace',
      '--mount', `type=bind,source=${workspace.path},target=/workspace${compiling ? '' : ',readonly'}`,
      '-i', image, 'timeout', '--signal=KILL', compiling ? '16s' : `${request.timeoutMs / 1000 + 1}s`, ...command];
    try {
      return await runProcess('docker', args, { input, timeoutMs: compiling ? 15000 : request.timeoutMs, maxOutputBytes: 65536 });
    } finally {
      // Killing the CLI alone does not stop a container.
      await runProcess('docker', ['rm', '-f', name], { timeoutMs: 5000 }).catch(() => {});
    }
  }
  try {
    await fs.chmod(workspace.path, 0o777);
    await fs.writeFile(path.join(workspace.path, language.sourceFile), request.code, { mode: 0o644 });
    if (language.compileCmd) {
      const compilation = await isolated(language.compileCmd(language.sourceFile), '', true);
      if (compilation.exitCode !== 0 || compilation.timedOut || compilation.outputLimited) {
        verdict = [125,126,127].includes(compilation.exitCode) ? 'INTERNAL_ERROR' : 'COMPILE_ERROR';
        diagnostic = compilation.timedOut ? 'Compilation timed out' : compilation.stderr.slice(0,8192);
      }
    }
    if (verdict === 'ACCEPTED') {
      for (const testcase of request.testcases) {
        if (Date.now() >= deadline) { verdict = 'INTERNAL_ERROR'; break; }
        const result = await isolated(language.runCmd(language.sourceFile), testcase.input, false);
        executionTime += result.durationMs;
        if (customRun) { stdout = result.stdout; stderr = result.stderr; }
        verdict = executionVerdict(result);
        if (verdict !== 'ACCEPTED') break;
        if (!customRun && normalizeOutput(result.stdout) !== normalizeOutput(testcase.expectedOutput)) {
          verdict = 'WRONG_ANSWER';
          break;
        }
        testsPassed++;
      }
    }
  } catch {
    verdict = 'INTERNAL_ERROR';
    diagnostic = '';
  } finally {
    await removeWorkspace(workspace);
  }
  return { verdict, testsPassed, totalTests: request.testcases.length, executionTime: Math.round(executionTime), diagnostic, stdout, stderr };
}
