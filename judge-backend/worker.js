import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { pool, initDb } from './db.js';
import { callJudge } from './judge-client.js';
import { validJudgeResult } from './domain.js';

let stopping = false;
process.on('SIGTERM', () => { stopping = true; });
process.on('SIGINT', () => { stopping = true; });

async function processNext() {
  const token = randomUUID();
  const claimed = await pool.query(`WITH candidate AS (
    SELECT id FROM submissions WHERE judge_payload IS NOT NULL AND completed_at IS NULL
      AND available_at <= NOW() AND (lease_until IS NULL OR lease_until < NOW())
    ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1
  ) UPDATE submissions s SET verdict='RUNNING', attempts=attempts+1,
      lease_token=$1, lease_until=NOW()+INTERVAL '15 minutes'
    FROM candidate c WHERE s.id=c.id RETURNING s.*`, [token]);
  const job = claimed.rows[0];
  if (!job) return false;
  let result;
  try {
    if (job.attempts > 3) throw new Error('Retry limit reached');
    result = await callJudge('/judge', job.judge_payload);
    if (!validJudgeResult(result, job.total_tests) || result.verdict === 'INTERNAL_ERROR') throw new Error('Judge failed');
  } catch {
    if (job.attempts < 3) {
      await pool.query(`UPDATE submissions SET verdict='QUEUED', lease_token=NULL, lease_until=NULL,
        available_at=NOW()+INTERVAL '10 seconds' WHERE id=$1 AND lease_token=$2`, [job.id, token]);
      return true;
    }
    result = { verdict: 'INTERNAL_ERROR', testsPassed: 0, totalTests: job.total_tests, executionTime: 0 };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(`UPDATE submissions SET verdict=$3, tests_passed=$4,
      execution_time=$5, verified=$6, completed_at=NOW(), lease_until=NULL, lease_token=NULL,
      diagnostic=$7, judge_payload=NULL WHERE id=$1 AND lease_token=$2 AND completed_at IS NULL RETURNING *`,
      [job.id, token, result.verdict, result.testsPassed, Math.round(result.executionTime),
        result.verdict !== 'INTERNAL_ERROR', result.verdict === 'COMPILE_ERROR' ? String(result.diagnostic || '').slice(0,8192) : '']);
    if (updated.rowCount && job.contest_id && result.verdict !== 'INTERNAL_ERROR') {
      await client.query(`INSERT INTO contest_submissions
        (contest_id,user_id,problem_id,language,verdict,execution_time,tests_passed,total_tests,code,submitted_at,verified,submission_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11) ON CONFLICT (submission_id) DO NOTHING`,
        [job.contest_id,job.user_id,job.problem_id,job.language,result.verdict,Math.round(result.executionTime),result.testsPassed,job.total_tests,job.code,job.created_at,job.id]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
  return true;
}

async function run() {
  while (!stopping) {
    try {
      if (await processNext()) continue;
    } catch { console.error('Worker database operation failed; lease recovery will retry'); }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}

if (!process.env.JUDGE_SERVICE_TOKEN) throw new Error('JUDGE_SERVICE_TOKEN is required');
await initDb();
const concurrency = Math.min(4, Math.max(1, Number(process.env.WORKER_CONCURRENCY) || 2));
await Promise.all(Array.from({ length: concurrency }, run));
await pool.end();
