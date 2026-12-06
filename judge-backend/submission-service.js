import { randomUUID } from 'node:crypto';
import { validateSubmission, validateTests, publicSubmission, contestStatus } from './domain.js';

function reject(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

export async function enqueueSubmission(pool, user, body, contestId = null) {
  const error = validateSubmission(body);
  if (error) reject(error);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize intake for an account, including retries and the pending-job limit.
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [user.id]);
    if (body.requestId) {
      const existing = await client.query('SELECT * FROM submissions WHERE user_id=$1 AND request_id=$2', [user.id, body.requestId]);
      if (existing.rowCount) {
        const previous = existing.rows[0];
        if (previous.problem_id !== body.problemId || previous.code !== body.code || previous.language !== body.language || previous.contest_id !== contestId) reject('requestId already used for a different submission', 409);
        await client.query('COMMIT');
        return publicSubmission(previous);
      }
    }
    const pending = await client.query('SELECT COUNT(*)::int AS count FROM submissions WHERE user_id=$1 AND judge_payload IS NOT NULL AND completed_at IS NULL', [user.id]);
    if (pending.rows[0].count >= 5) reject('Wait for pending submissions to finish', 429);
    await client.query('SELECT pg_advisory_xact_lock(74021002)');
    const backlog = await client.query('SELECT COUNT(*)::int AS count FROM submissions WHERE judge_payload IS NOT NULL AND completed_at IS NULL');
    if (backlog.rows[0].count >= 100) reject('Judge queue is full. Try again later', 429);
    const result = await client.query('SELECT * FROM problems WHERE id=$1 FOR SHARE', [body.problemId]);
    const problem = result.rows[0];
    if (!problem || problem.publication_status !== 'published') reject('Problem unavailable', 404);
    if (!validateTests(problem.testcases)) reject('Problem has no valid evaluation suite', 409);
    const embargo = await client.query(`SELECT 1 FROM contest_problems cp JOIN contests c ON c.id=cp.contest_id
      WHERE cp.problem_id=$1 AND c.start_time > clock_timestamp()`, [problem.id]);
    if (embargo.rowCount) reject('Problem is reserved for an upcoming contest', 403);
    let receivedAt = null;
    if (contestId) {
      const contests = await client.query('SELECT *, clock_timestamp() AS received_at FROM contests WHERE id=$1 FOR SHARE', [contestId]);
      const contest = contests.rows[0];
      if (!contest) reject('Contest not found', 404);
      if (contestStatus(contest.start_time, contest.end_time, contest.received_at) !== 'LIVE') reject('Ranked submissions are closed', 403);
      receivedAt = contest.received_at;
      const eligible = await client.query(`SELECT 1 FROM contest_participants p JOIN contest_problems c ON c.contest_id=p.contest_id
        WHERE p.contest_id=$1 AND p.user_id=$2 AND c.problem_id=$3`, [contestId, user.id, problem.id]);
      if (!eligible.rowCount) reject('Registration and contest problem eligibility required', 403);
    }
    // Snapshot the trusted suite and limits. Subsequent edits cannot change a queued evaluation.
    const payload = { language: body.language, code: body.code, testcases: problem.testcases,
      timeoutMs: problem.time_limit_ms, memoryLimitMb: problem.memory_limit_mb };
    const saved = await client.query(`INSERT INTO submissions
      (user_id, problem_id, problem_title, language, verdict, code, contest_id, request_id, judge_payload, total_tests, created_at)
      VALUES ($1,$2,$3,$4,'QUEUED',$5,$6,$7,$8::jsonb,$9,COALESCE($10::timestamptz,clock_timestamp())) RETURNING *`,
      [user.id, problem.id, problem.title, body.language, body.code, contestId, body.requestId || randomUUID(), JSON.stringify(payload), problem.testcases.length, receivedAt]);
    await client.query('COMMIT');
    return publicSubmission(saved.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
