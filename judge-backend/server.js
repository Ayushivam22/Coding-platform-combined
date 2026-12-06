import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool, initDb } from "./db.js";
import { registerContestRoutes } from "./contestRoutes.js";

import { publicProblem, publicSubmission, validateTests, validateSubmission } from './domain.js';
import { enqueueSubmission } from './submission-service.js';
import { callJudge } from './judge-client.js';
import { registerPlatformRoutes } from './platform-routes.js';

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('REPLACE') || JWT_SECRET === 'change-this-secret-in-production') throw new Error('Set a unique JWT_SECRET of at least 32 characters');
if (!process.env.JUDGE_SERVICE_TOKEN || process.env.JUDGE_SERVICE_TOKEN.length < 32 || process.env.JUDGE_SERVICE_TOKEN.startsWith('REPLACE')) throw new Error('Set JUDGE_SERVICE_TOKEN of at least 32 characters');

const origin = process.env.FRONTEND_URL || 'http://localhost:5173';
app.disable('x-powered-by');
app.use(cors({ origin, credentials: true }));
app.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin && req.headers.origin !== origin) return res.status(403).json({ error: 'Origin denied' });
  next();
});
app.use(express.json({ limit: "2mb" }));

function getCookieToken(req) {
  const cookieHeader = req.headers.cookie || "";
  for (const part of cookieHeader.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === "pxj_token") return decodeURIComponent(v.join("="));
  }
  return null;
}

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  let token;
  try { token = header.startsWith("Bearer ") ? header.slice(7) : getCookieToken(req); } catch { return res.status(401).json({ error: "Invalid token" }); }
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const account = await pool.query('SELECT id, username, role, active, token_version FROM users WHERE id=$1', [claims.id]);
    if (!account.rows[0]?.active || claims.version !== account.rows[0].token_version) return res.status(401).json({ error: 'Session expired' });
    req.user = account.rows[0];
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

function adminMiddleware(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

// Bounded per-IP login throttling for a single local API process.
const loginAttempts = new Map();
app.use('/api/auth/login', (req, res, next) => {
  const now = Date.now();
  for (const [key, value] of loginAttempts) if (value.until <= now) loginAttempts.delete(key);
  const entry = loginAttempts.get(req.ip) || { count: 0, until: now + 60000 };
  if (loginAttempts.size >= 10000 && !loginAttempts.has(req.ip)) return res.status(429).json({ error: 'Try later' });
  entry.count += 1;
  loginAttempts.set(req.ip, entry);
  if (entry.count > 10) return res.status(429).json({ error: 'Too many login attempts. Try in one minute.' });
  next();
});
// ── Auth ──
app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || username.length > 100 || password.length > 72) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  try {
    const { rows } = await pool.query(
      "SELECT id, username, password_hash, role, active, token_version FROM users WHERE username = $1",
      [username.trim()]
    );
    const user = rows[0];
    if (!user?.active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    const token = jwt.sign(
      { id: user.id, version: user.token_version },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.cookie("pxj_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

app.post("/api/auth/logout", authMiddleware, async (req, res) => {
  try {
    await pool.query("UPDATE users SET token_version=token_version+1 WHERE id=$1", [req.user.id]);
    res.clearCookie("pxj_token", { path: "/" });
    res.json({ ok: true });
  } catch { res.status(503).json({ error: 'Unable to revoke session' }); }
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ── Problems ──
app.get("/api/problems", authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.* FROM problems p WHERE ($1='admin' OR p.publication_status='published')
        AND ($1='admin' OR NOT EXISTS (SELECT 1 FROM contest_problems cp JOIN contests c ON c.id=cp.contest_id WHERE cp.problem_id=p.id AND c.start_time>NOW()))
        ORDER BY p.created_at ASC`, [req.user.role]
    );
    res.json(rows.map(r => req.user.role === 'admin'
      ? { ...publicProblem(r), testcases: r.testcases, publicationStatus: r.publication_status }
      : publicProblem(r)));
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

function validProblemOptions(body) {
  if (body.id !== undefined && (typeof body.id !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(body.id))) return false;
  if (body.difficulty !== undefined && !['Easy', 'Medium', 'Hard'].includes(body.difficulty)) return false;
  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200)) return false;
  if (body.description !== undefined && (typeof body.description !== 'string' || !body.description.trim())) return false;
  if (body.timeLimitMs !== undefined && (!Number.isInteger(body.timeLimitMs) || body.timeLimitMs < 100 || body.timeLimitMs > 5000)) return false;
  if (body.memoryLimitMb !== undefined && (!Number.isInteger(body.memoryLimitMb) || body.memoryLimitMb < 32 || body.memoryLimitMb > 512)) return false;
  if (body.publicationStatus !== undefined && !['draft', 'published', 'archived'].includes(body.publicationStatus)) return false;
  if (body.starterCode !== undefined && (!body.starterCode || typeof body.starterCode !== 'object' || Array.isArray(body.starterCode) || Object.values(body.starterCode).some(code => typeof code !== 'string'))) return false;
  return true;
}

app.post("/api/problems", authMiddleware, adminMiddleware, async (req, res) => {
  const { id, title, difficulty = "Easy", description, starterCode = {}, testcases = [], timeLimitMs = 2000, memoryLimitMb = 256, publicationStatus = "published" } = req.body || {};
  if (typeof title !== "string" || !title.trim() || typeof description !== "string" || !description.trim() || !validateTests(testcases) || !validProblemOptions({ id, difficulty, starterCode, timeLimitMs, memoryLimitMb, publicationStatus })) {
    return res.status(400).json({ error: "Title, description and a non-empty valid test suite are required" });
  }
  const slug =
    (id && id.trim()) ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString(36);

  try {
    const { rows } = await pool.query(
      `INSERT INTO problems (id, title, difficulty, description, starter_code, testcases, time_limit_ms, memory_limit_mb, publication_status)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)
       RETURNING *`,
      [slug, title, difficulty, description, JSON.stringify(starterCode), JSON.stringify(testcases), timeLimitMs, memoryLimitMb, publicationStatus]
    );
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      title: r.title,
      difficulty: r.difficulty,
      description: r.description,
      starterCode: r.starter_code,
      testcases: r.testcases,
      timeLimitMs: r.time_limit_ms, memoryLimitMb: r.memory_limit_mb, publicationStatus: r.publication_status,
    });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

app.put("/api/problems/:id", authMiddleware, adminMiddleware, async (req, res) => {
  const { title, difficulty, description, starterCode, testcases, timeLimitMs, memoryLimitMb, publicationStatus } = req.body || {};
  if (!validProblemOptions(req.body || {})) return res.status(400).json({ error: "Invalid problem fields or limits" });
  if (testcases !== undefined && !validateTests(testcases)) return res.status(400).json({ error: 'A non-empty valid test suite is required' });
  try {
    const { rows } = await pool.query(
      `UPDATE problems
       SET title = COALESCE($2, title),
           difficulty = COALESCE($3, difficulty),
           description = COALESCE($4, description),
           starter_code = COALESCE($5::jsonb, starter_code),
           testcases = COALESCE($6::jsonb, testcases),
           time_limit_ms = COALESCE($7, time_limit_ms),
           memory_limit_mb = COALESCE($8, memory_limit_mb),
           publication_status = COALESCE($9, publication_status),
           updated_at = NOW()
       WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM contest_problems WHERE problem_id=$1)
         AND (COALESCE($9, publication_status) <> 'published' OR jsonb_array_length(COALESCE($6::jsonb, testcases)) > 0)
       RETURNING *`,
      [
        req.params.id,
        title ?? null,
        difficulty ?? null,
        description ?? null,
        starterCode ? JSON.stringify(starterCode) : null,
        testcases ? JSON.stringify(testcases) : null,
        timeLimitMs ?? null, memoryLimitMb ?? null, publicationStatus ?? null,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: "Problem not found" });
    const r = rows[0];
    res.json({
      id: r.id,
      title: r.title,
      difficulty: r.difficulty,
      description: r.description,
      starterCode: r.starter_code,
      testcases: r.testcases,
      timeLimitMs: r.time_limit_ms, memoryLimitMb: r.memory_limit_mb, publicationStatus: r.publication_status,
    });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

app.delete("/api/problems/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { rowCount } = await pool.query("DELETE FROM problems WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM contest_problems WHERE problem_id=$1) AND NOT EXISTS (SELECT 1 FROM submissions WHERE problem_id=$1)", [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Problem not found" });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

// ── Submissions ──
app.get('/api/submissions', authMiddleware, async (req, res) => {
  try {
    const offset = Math.max(0, Math.min(100000, Number(req.query.offset) || 0));
    const result = await pool.query('SELECT * FROM submissions WHERE user_id=$1 ORDER BY id DESC LIMIT 50 OFFSET $2', [req.user.id, offset]);
    res.json(result.rows.map(publicSubmission));
  } catch { res.status(500).json({ error: 'Unable to load submissions' }); }
});

app.get('/api/submissions/:id', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM submissions WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Submission not found' });
    res.json(publicSubmission(result.rows[0]));
  } catch { res.status(500).json({ error: 'Unable to load submission' }); }
});

app.post('/api/submissions', authMiddleware, async (req, res) => {
  try { res.status(202).json(await enqueueSubmission(pool, req.user, req.body)); }
  catch (error) { res.status(error.status || 500).json({ error: error.status ? error.message : 'Unable to queue submission' }); }
});

app.post('/api/execute', authMiddleware, async (req, res) => {
  const error = validateSubmission({ ...req.body, problemId: 'playground' });
  if (error || (req.body.stdin !== undefined && (typeof req.body.stdin !== 'string' || Buffer.byteLength(req.body.stdin) > 65536))) return res.status(400).json({ error: error || 'Invalid stdin' });
  try { res.json(await callJudge('/execute', { language: req.body.language, code: req.body.code, stdin: req.body.stdin || '', timeoutMs: 5000 })); }
  catch { res.status(503).json({ error: 'Judge unavailable', status: 'INTERNAL_ERROR' }); }
});

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); await callJudge('/health'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});

// ── User Profile & Dashboard Stats ──
app.get("/api/profile", authMiddleware, async (req, res) => {
  try {
    const userRes = await pool.query(
      "SELECT id, username, role, display_name, bio, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!userRes.rows[0]) {
      return res.status(404).json({ error: "User not found" });
    }

    const statsRes = await pool.query(
      `SELECT
         COUNT(*)::int AS total_submissions,
         COUNT(*) FILTER (WHERE verdict = 'ACCEPTED')::int AS accepted_submissions,
         COUNT(DISTINCT problem_id) FILTER (WHERE verdict = 'ACCEPTED')::int AS problems_solved
       FROM submissions
       WHERE user_id = $1 AND verified`,
      [req.user.id]
    );

    const solvedIdsRes = await pool.query(
      `SELECT DISTINCT problem_id
       FROM submissions
       WHERE user_id = $1 AND verified AND verdict = 'ACCEPTED'`,
      [req.user.id]
    );

    const langRes = await pool.query(
      `SELECT language, COUNT(*)::int AS count
       FROM submissions
       WHERE user_id = $1 AND verified
       GROUP BY language
       ORDER BY count DESC`,
      [req.user.id]
    );

    const recentRes = await pool.query(
      `SELECT id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, code, created_at, verified, completed_at, judge_payload
       FROM submissions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 15`,
      [req.user.id]
    );

    const u = userRes.rows[0];
    const s = statsRes.rows[0];

    res.json({
      user: {
        id: u.id,
        username: u.username,
        role: u.role,
        displayName: u.display_name || "",
        bio: u.bio || "",
        createdAt: u.created_at,
      },
      stats: {
        totalSubmissions: s.total_submissions,
        acceptedSubmissions: s.accepted_submissions,
        problemsSolved: s.problems_solved,
        solvedProblemIds: solvedIdsRes.rows.map((r) => r.problem_id),
        languages: langRes.rows,
      },
      recentSubmissions: recentRes.rows.map((r) => ({
        id: r.id,
        timestamp: r.created_at,
        problemId: r.problem_id,
        problemTitle: r.problem_title,
        language: r.language,
        verdict: publicSubmission(r).verdict,
        executionTime: r.execution_time,
        testsPassed: r.tests_passed,
        totalTests: r.total_tests,
        code: r.code,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

app.put("/api/profile", authMiddleware, async (req, res) => {
  const { displayName, bio } = req.body || {};
  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET display_name = COALESCE($2, display_name),
           bio = COALESCE($3, bio)
       WHERE id = $1
       RETURNING id, username, role, display_name, bio, created_at`,
      [req.user.id, displayName ?? null, bio ?? null]
    );
    const u = rows[0];
    res.json({
      id: u.id,
      username: u.username,
      role: u.role,
      displayName: u.display_name || "",
      bio: u.bio || "",
      createdAt: u.created_at,
    });
  } catch (err) {
    res.status(500).json({ error: "Database operation failed" });
  }
});

registerContestRoutes(app, pool, authMiddleware, adminMiddleware);
registerPlatformRoutes(app, pool, authMiddleware, adminMiddleware);
app.use((error, _req, res, _next) => {
  res.status(error.status === 400 ? 400 : 500).json({ error: error.status === 400 ? 'Invalid request' : 'Internal server error' });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`judge-backend listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err.message);
    process.exit(1);
  });
