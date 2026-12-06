import test from 'node:test';
import assert from 'node:assert/strict';
const enabled = process.env.CODEFORGE_API_TESTS === '1';
const base = process.env.TEST_API_URL || 'http://127.0.0.1:4000';

test('administrator publication, private tests, forged verdict and verified solved history', { skip: !enabled, timeout: 120000 }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Use an isolated local development instance');
  async function request(route, method = 'GET', body, token) {
    const response = await fetch(base + route, { method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  }
  const admin = await request('/api/auth/login', 'POST', { username: process.env.TEST_ADMIN_USER, password: process.env.TEST_ADMIN_PASSWORD });
  const student = await request('/api/auth/login', 'POST', { username: process.env.TEST_STUDENT_USER, password: process.env.TEST_STUDENT_PASSWORD });
  assert.equal(admin.status, 200); assert.equal(student.status, 200);
  const id = `integration-sum-${Date.now()}`;
  const created = await request('/api/problems', 'POST', { id, title: 'Integration sum', description: 'Read two integers. Print their sum.',
    testcases: [{ input: '2 3', expectedOutput: '5', isSample: true }, { input: '9281 -91', expectedOutput: '9190', isSample: false }] }, admin.data.token);
  assert.equal(created.status, 201);
  assert.equal((await request('/api/problems', 'POST', { title: 'Forbidden' }, student.data.token)).status, 403);
  const listed = await request('/api/problems', 'GET', undefined, student.data.token);
  const problem = listed.data.find(p => p.id === id);
  assert.equal(problem.testcases.length, 1);
  assert.ok(!JSON.stringify(listed.data).includes('9281 -91'));
  async function submit(code) {
    let saved = await request('/api/submissions', 'POST', { problemId: id, language: 'python', code, verdict: 'ACCEPTED', testsPassed: 999, userId: admin.data.user.id }, student.data.token);
    assert.equal(saved.status, 202); assert.equal(saved.data.verdict, 'QUEUED');
    const start = Date.now();
    while (['QUEUED', 'RUNNING'].includes(saved.data.verdict)) {
      if (Date.now() - start > 55000) throw new Error('Worker did not finish');
      await new Promise(resolve => setTimeout(resolve, 500));
      saved = await request(`/api/submissions/${saved.data.id}`, 'GET', undefined, student.data.token);
    }
    return saved.data;
  }
  assert.equal((await submit('print(5)')).verdict, 'WRONG_ANSWER');
  const accepted = await submit('a,b=map(int,input().split());print(a+b)');
  assert.equal(accepted.verdict, 'ACCEPTED');
  assert.equal(accepted.verified, true);
  assert.equal((await request(`/api/submissions/${accepted.id}`, 'GET', undefined, admin.data.token)).status, 404);
  const solved = await request('/api/solved', 'GET', undefined, student.data.token);
  assert.ok(solved.data.includes(id));
});
