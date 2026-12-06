import test from 'node:test';
import assert from 'node:assert/strict';
import { runProcess } from '../.checks/utils/process.js';
import { validateTrustedRequest, normalizeOutput, executionVerdict } from '../.checks/judge/trusted.js';
const request = { language: 'cpp', code: 'int main(){}', timeoutMs: 1000, memoryLimitMb: 128, testcases: [{ input: '', expectedOutput: '' }] };
test('trusted request permits a valid nonempty suite', () => assert.equal(validateTrustedRequest(request), true));
for (const [name, change] of [['empty suite',{testcases:[]}],['unbounded time',{timeoutMs:99999}],['unbounded memory',{memoryLimitMb:9999}],['unsupported language',{language:'__proto__'}],['bad stdin',{testcases:[{input:{},expectedOutput:''}]}]]) {
  test('trusted request rejects ' + name, () => assert.equal(validateTrustedRequest({...request,...change}), false));
}
test('comparison ignores whitespace and preserves tokens', () => {
  assert.equal(normalizeOutput(' 1\r\n2  '), '1 2');
  assert.notEqual(normalizeOutput('12'), normalizeOutput('1 2'));
});
test('infrastructure exit cannot become Accepted or Wrong Answer', () => {
  for (const exitCode of [125,126,127]) assert.equal(executionVerdict({exitCode}), 'INTERNAL_ERROR');
  assert.equal(executionVerdict({exitCode:0}), 'ACCEPTED');
  assert.equal(executionVerdict({exitCode:1}), 'RUNTIME_ERROR');
});
test('process runner supplies stdin and measures elapsed wall time', async () => {
  const result = await runProcess(process.execPath, ['-e', "process.stdin.pipe(process.stdout)"], { input: 'hello\n' });
  assert.equal(result.stdout, 'hello\n');
  assert.equal(result.exitCode, 0);
  assert.ok(result.durationMs > 0);
});
test('runaway process is terminated by deadline', async () => {
  const result = await runProcess(process.execPath, ['-e', 'while(true){}'], {timeoutMs:150});
  assert.equal(result.timedOut,true);
  assert.equal(executionVerdict(result),'TIME_LIMIT_EXCEEDED');
});
test('combined stdout/stderr are bounded in bytes', async () => {
  const result = await runProcess(process.execPath, ['-e', "while(true) process.stdout.write('x'.repeat(1024))"], {maxOutputBytes:2048});
  assert.equal(result.outputLimited,true);
  assert.ok(Buffer.byteLength(result.stdout)+Buffer.byteLength(result.stderr)<=2048);
  assert.equal(executionVerdict(result),'OUTPUT_LIMIT_EXCEEDED');
});
test('missing executable is an infrastructure exception', async () => {
  await assert.rejects(runProcess('codeforge-nonexistent-command', []));
});
