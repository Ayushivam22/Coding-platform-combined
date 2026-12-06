import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool, initDb } from "./db.js";
import { registerContestRoutes } from "./contestRoutes.js";

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "change-this-secret-in-production";

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));

function getCookieToken(req) {
  const cookieHeader = req.headers.cookie || "";
  for (const part of cookieHeader.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === "pxj_token") return decodeURIComponent(v.join("="));
  }
  return null;
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : getCookieToken(req);
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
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

// ── Auth ──
app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  try {
    const { rows } = await pool.query(
      "SELECT id, username, password_hash, role FROM users WHERE username = $1",
      [username.trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.cookie("pxj_token", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("pxj_token", { path: "/" });
  res.json({ ok: true });
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ── Problems ──
app.get("/api/problems", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, title, difficulty, description, starter_code, testcases FROM problems ORDER BY created_at ASC"
    );
    res.json(
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        difficulty: r.difficulty,
        description: r.description,
        starterCode: r.starter_code || {},
        testcases: r.testcases || [],
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/problems", authMiddleware, adminMiddleware, async (req, res) => {
  const { id, title, difficulty = "Easy", description, starterCode = {}, testcases = [] } = req.body || {};
  if (!title || !description) {
    return res.status(400).json({ error: "Title and description are required" });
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
      `INSERT INTO problems (id, title, difficulty, description, starter_code, testcases)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
       RETURNING id, title, difficulty, description, starter_code, testcases`,
      [slug, title, difficulty, description, JSON.stringify(starterCode), JSON.stringify(testcases)]
    );
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      title: r.title,
      difficulty: r.difficulty,
      description: r.description,
      starterCode: r.starter_code,
      testcases: r.testcases,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/problems/:id", authMiddleware, adminMiddleware, async (req, res) => {
  const { title, difficulty, description, starterCode, testcases } = req.body || {};
  try {
    const { rows } = await pool.query(
      `UPDATE problems
       SET title = COALESCE($2, title),
           difficulty = COALESCE($3, difficulty),
           description = COALESCE($4, description),
           starter_code = COALESCE($5::jsonb, starter_code),
           testcases = COALESCE($6::jsonb, testcases),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, title, difficulty, description, starter_code, testcases`,
      [
        req.params.id,
        title ?? null,
        difficulty ?? null,
        description ?? null,
        starterCode ? JSON.stringify(starterCode) : null,
        testcases ? JSON.stringify(testcases) : null,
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
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/problems/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { rowCount } = await pool.query("DELETE FROM problems WHERE id = $1", [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: "Problem not found" });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Submissions ──
app.get("/api/submissions", authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, code, created_at
       FROM submissions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(
      rows.map((r) => ({
        id: r.id,
        timestamp: r.created_at,
        problemId: r.problem_id,
        problemTitle: r.problem_title,
        language: r.language,
        verdict: r.verdict,
        executionTime: r.execution_time,
        testsPassed: r.tests_passed,
        totalTests: r.total_tests,
        code: r.code,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/submissions", authMiddleware, async (req, res) => {
  const { problemId, problemTitle, language, verdict, executionTime, testsPassed, totalTests, code } =
    req.body || {};
  try {
    const { rows } = await pool.query(
      `INSERT INTO submissions (user_id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, code)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, created_at`,
      [
        req.user.id,
        problemId || "",
        problemTitle || "",
        language || "cpp",
        verdict || "UNKNOWN",
        Math.round(Number(executionTime) || 0),
        Math.round(Number(testsPassed) || 0),
        Math.round(Number(totalTests) || 0),
        code || "",
      ]
    );
    res.status(201).json({ id: rows[0].id, timestamp: rows[0].created_at });
  } catch (err) {
    console.error("Failed to save submission:", err.message);
    res.status(500).json({ error: err.message });
  }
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
       WHERE user_id = $1`,
      [req.user.id]
    );

    const solvedIdsRes = await pool.query(
      `SELECT DISTINCT problem_id
       FROM submissions
       WHERE user_id = $1 AND verdict = 'ACCEPTED'`,
      [req.user.id]
    );

    const langRes = await pool.query(
      `SELECT language, COUNT(*)::int AS count
       FROM submissions
       WHERE user_id = $1
       GROUP BY language
       ORDER BY count DESC`,
      [req.user.id]
    );

    const recentRes = await pool.query(
      `SELECT id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, code, created_at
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
        verdict: r.verdict,
        executionTime: r.execution_time,
        testsPassed: r.tests_passed,
        totalTests: r.total_tests,
        code: r.code,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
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
    res.status(500).json({ error: err.message });
  }
});

registerContestRoutes(app, pool, authMiddleware, adminMiddleware);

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
