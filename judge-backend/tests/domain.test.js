import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSubmission, validateTests, publicProblem, publicSubmission, validJudgeResult, contestStatus } from '../domain.js';
import { enqueueSubmission } from '../submission-service.js';

const body = { problemId: 'sum', language: 'cpp', code: 'int main() {}' };
const cases = [{ input: '1 2', expectedOutput: '3', isSample: true }, { input: 'SECRET', expectedOutput: 'PRIVATE' }];
test('submission accepts supported code and ignores forged result fields', () => {
  assert.equal(validateSubmission({ ...body, verdict: 'ACCEPTED', userId: 999, score: 100 }), null);
});
for (const invalid of [null, {}, { ...body, language: 'java' }, { ...body, language: '__proto__' }, { ...body, code: '' }, { ...body, code: 'x'.repeat(65537) }, { ...body, requestId: {} }]) {
  test('invalid submission is rejected ' + JSON.stringify(invalid)?.slice(0,80), () => assert.ok(validateSubmission(invalid)));
}
test('zero and malformed suites rejected; empty expected output supported', () => {
  assert.equal(validateTests([]), false);
  assert.equal(validateTests([{ input: '', expectedOutput: null }]), false);
  assert.equal(validateTests([{ input: '', expectedOutput: '', isSample: 'true' }]), false);
  assert.equal(validateTests([{ input: '', expectedOutput: '' }]), true);
});
test('only explicitly public samples are serialized', () => {
  const result = publicProblem({ id: 'sum', testcases: cases, starter_code: { cpp: 'code', java: 'unsupported' }, password: 'hidden' });
  assert.deepEqual(result.testcases, [{ input: '1 2', expectedOutput: '3' }]);
  assert.deepEqual(result.starterCode, { cpp: 'code' });
  assert.ok(!JSON.stringify(result).includes('SECRET'));
});
test('submission response excludes snapshots and queue leases', () => {
  const result = publicSubmission({ id: 1, judge_payload: cases, lease_token: 'secret' });
  assert.ok(!('judge_payload' in result));
  assert.ok(!('lease_token' in result));
});
test('judge response cannot accept zero tests or incomplete pass counts', () => {
  const result = { verdict: 'ACCEPTED', testsPassed: 2, totalTests: 2, executionTime: 1 };
  assert.ok(validJudgeResult(result, 2));
  assert.ok(!validJudgeResult({ ...result, testsPassed: 1 }, 2));
  assert.ok(!validJudgeResult({ ...result, testsPassed: 0, totalTests: 0 }, 0));
  assert.ok(!validJudgeResult({ ...result, executionTime: NaN }, 2));
});
test('contest starts inclusively and ends exclusively', () => {
  const start = '2026-01-01T10:00:00Z', end = '2026-01-01T11:00:00Z';
  assert.equal(contestStatus(start, end, new Date('2026-01-01T09:59:59Z')), 'UPCOMING');
  assert.equal(contestStatus(start, end, new Date(start)), 'LIVE');
  assert.equal(contestStatus(start, end, new Date(end)), 'ENDED');
});

function fakeDatabase(options = {}) {
  const queries = [];
  const client = {
    release() { queries.push({ sql: 'RELEASE' }); },
    async query(sql, params) {
      queries.push({ sql, params });
      if (sql.includes('request_id=$2')) return { rowCount: options.existing ? 1 : 0, rows: options.existing ? [options.existing] : [] };
      if (sql.includes('COUNT(*)')) return { rows: [{ count: options.pending || 0 }] };
      if (sql.startsWith('SELECT * FROM problems')) return { rows: [{ id: 'sum', title: 'Trusted title', publication_status: 'published', testcases: options.tests ?? cases, time_limit_ms: 1000, memory_limit_mb: 128 }] };
      if (sql.includes('reserved') || sql.includes('c.start_time >')) return { rowCount: options.embargo ? 1 : 0, rows: [] };
      if (sql.startsWith('SELECT *, clock_timestamp')) return { rows: [{ start_time: '2026-01-01T10:00:00Z', end_time: '2026-01-01T11:00:00Z', received_at: new Date(options.received || '2026-01-01T10:30:00Z') }] };
      if (sql.includes('FROM contest_participants')) return { rowCount: options.unregistered ? 0 : 1 };
      if (sql.startsWith('INSERT INTO submissions')) return { rows: [{ id: 12, user_id: params[0], problem_id: params[1], verdict: 'QUEUED', judge_payload: params[7] }] };
      return { rows: [], rowCount: 1 };
    },
  };
  return { queries, pool: { connect: async () => client } };
}
test('intake uses authenticated identity and trusted snapshot, never submitted verdict or limits', async () => {
  const db = fakeDatabase();
  const result = await enqueueSubmission(db.pool, { id: 7 }, { ...body, userId: 999, verdict: 'ACCEPTED', score: 100, timeLimitMs: 999999 });
  const insert = db.queries.find(q => q.sql.startsWith('INSERT INTO submissions'));
  assert.equal(insert.params[0], 7);
  assert.equal(insert.params[2], 'Trusted title');
  assert.equal(JSON.parse(insert.params[7]).timeoutMs, 1000);
  assert.equal(result.verdict, 'QUEUED');
  assert.ok(!JSON.stringify(result).includes('SECRET'));
  assert.ok(db.queries.some(q => q.sql === 'COMMIT'));
});
for (const [name, options, expectedStatus] of [
  ['zero suite', { tests: [] }, 409], ['pending cap', { pending: 5 }, 429],
  ['embargo', { embargo: true }, 403], ['deadline', { received: '2026-01-01T11:00:00Z' }, 403],
  ['registration', { unregistered: true }, 403],
]) {
  test('intake rejects ' + name + ' and rolls back', async () => {
    const db = fakeDatabase(options);
    await assert.rejects(enqueueSubmission(db.pool, { id: 7 }, body, 'contest'), error => error.status === expectedStatus);
    assert.ok(db.queries.some(q => q.sql === 'ROLLBACK'));
    assert.ok(!db.queries.some(q => q.sql.startsWith('INSERT')));
  });
}
test('idempotent retry returns original submission without requeueing', async () => {
  const db = fakeDatabase({ existing: { id: 9, problem_id: body.problemId, language: body.language, code: body.code, contest_id: null } });
  assert.equal((await enqueueSubmission(db.pool, { id: 7 }, { ...body, requestId: 'request-123' })).id, 9);
  assert.ok(!db.queries.some(q => q.sql.startsWith('INSERT')));
});
test('conflicting idempotency key is rejected', async () => {
  const db = fakeDatabase({ existing: { id: 9, problem_id: 'other' } });
  await assert.rejects(enqueueSubmission(db.pool, { id: 7 }, { ...body, requestId: 'request-123' }), error => error.status === 409);
});
