export const LANGUAGES = ['c', 'cpp', 'python'];
export const FINAL_VERDICTS = ['ACCEPTED', 'WRONG_ANSWER', 'COMPILE_ERROR', 'RUNTIME_ERROR', 'TIME_LIMIT_EXCEEDED', 'OUTPUT_LIMIT_EXCEEDED', 'INTERNAL_ERROR'];

export function validateSubmission(body) {
  if (!body || typeof body.problemId !== 'string' || !body.problemId.trim()) return 'problemId is required';
  if (!LANGUAGES.includes(body.language)) return 'Supported languages are C, C++ and Python';
  if (typeof body.code !== 'string' || !body.code.trim() || Buffer.byteLength(body.code) > 65536) return 'Code must contain 1–65536 bytes';
  if (body.requestId != null && (typeof body.requestId !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(body.requestId))) return 'Invalid requestId';
  return null;
}

export function validateTests(tests) {
  return Array.isArray(tests) && tests.length > 0 && tests.length <= 100 && tests.every(t =>
    t && typeof t.input === 'string' && typeof t.expectedOutput === 'string' &&
    Buffer.byteLength(t.input) <= 65536 && Buffer.byteLength(t.expectedOutput) <= 65536 &&
    (t.isSample === undefined || typeof t.isSample === 'boolean'));
}

export function publicProblem(row) {
  return {
    id: row.id, title: row.title, difficulty: row.difficulty, description: row.description,
    starterCode: Object.fromEntries(Object.entries(row.starter_code || {}).filter(([key]) => LANGUAGES.includes(key))),
    testcases: (row.testcases || []).filter(t => t.isSample === true).map(t => ({ input: t.input, expectedOutput: t.expectedOutput })),
    timeLimitMs: row.time_limit_ms, memoryLimitMb: row.memory_limit_mb,
  };
}

export function publicSubmission(row) {
  return {
    id: row.id, timestamp: row.created_at, problemId: row.problem_id,
    problemTitle: row.problem_title, language: row.language,
    verdict: row.verified === false && !row.judge_payload && !row.completed_at ? 'LEGACY_UNVERIFIED' : row.verdict,
    executionTime: row.execution_time, testsPassed: row.tests_passed,
    totalTests: row.total_tests, code: row.code, verified: row.verified,
    contestId: row.contest_id, diagnostic: row.diagnostic || '',
  };
}

export function validJudgeResult(result, total) {
  return result && FINAL_VERDICTS.includes(result.verdict) &&
    Number.isInteger(result.testsPassed) && result.testsPassed >= 0 && result.testsPassed <= total &&
    result.totalTests === total && Number.isFinite(result.executionTime) && result.executionTime >= 0 &&
    (result.verdict !== 'ACCEPTED' || (total > 0 && result.testsPassed === total));
}

export function contestStatus(start, end, now = new Date()) {
  if (now < new Date(start)) return 'UPCOMING';
  if (now >= new Date(end)) return 'ENDED';
  return 'LIVE';
}
