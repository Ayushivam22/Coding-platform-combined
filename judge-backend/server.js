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
function issueAuthSession(res, user) {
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
  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      displayName: user.display_name || "",
    },
  };
}

app.post("/api/auth/login", async (req, res) => {
  const { username, password, role } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  try {
    const { rows } = await pool.query(
      "SELECT id, username, password_hash, role, display_name FROM users WHERE username = $1",
      [username.trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    if (role === "admin" && user.role !== "admin") {
      return res.status(403).json({ error: "This account does not have admin access" });
    }
    res.json(issueAuthSession(res, user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/signup", async (req, res) => {
  const { username, password, displayName = "" } = req.body || {};
  const cleanUsername = typeof username === "string" ? username.trim() : "";
  const cleanDisplayName = typeof displayName === "string" ? displayName.trim() : "";

  if (!/^[a-zA-Z0-9_-]{3,30}$/.test(cleanUsername)) {
    return res.status(400).json({
      error: "Username must be 3–30 characters using letters, numbers, _ or -",
    });
  }
  if (typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  try {
    const existing = await pool.query(
      "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
      [cleanUsername]
    );
    if (existing.rows[0]) {
      return res.status(409).json({ error: "Username is already taken" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (username, password_hash, role, display_name)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, username, role, display_name`,
      [cleanUsername, passwordHash, cleanDisplayName.slice(0, 60)]
    );

    res.status(201).json(issueAuthSession(res, rows[0]));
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

// ── Admin Overview & User Management ──
app.get("/api/admin/overview", authMiddleware, adminMiddleware, async (_req, res) => {
  try {
    const [usersRes, probsRes, subsRes, contestsRes, recentRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_users,
          COUNT(*) FILTER (WHERE role = 'admin')::int AS admin_count,
          COUNT(*) FILTER (WHERE role = 'user')::int AS regular_count
        FROM users
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_problems,
          COUNT(*) FILTER (WHERE difficulty = 'Easy')::int AS easy_count,
          COUNT(*) FILTER (WHERE difficulty = 'Medium')::int AS medium_count,
          COUNT(*) FILTER (WHERE difficulty = 'Hard')::int AS hard_count
        FROM problems
      `),
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM submissions) AS practice_submissions,
          (SELECT COUNT(*)::int FROM submissions WHERE verdict = 'ACCEPTED') AS practice_accepted,
          (SELECT COUNT(*)::int FROM contest_submissions) AS contest_submissions,
          (SELECT COUNT(*)::int FROM contest_submissions WHERE verdict = 'ACCEPTED') AS contest_accepted
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_contests,
          COUNT(*) FILTER (WHERE start_time <= NOW() AND end_time >= NOW())::int AS live_contests,
          COUNT(*) FILTER (WHERE start_time > NOW())::int AS upcoming_contests,
          COUNT(*) FILTER (WHERE end_time < NOW())::int AS past_contests
        FROM contests
      `),
      pool.query(`
        SELECT * FROM (
          SELECT
            'practice' AS source,
            s.id::text AS id,
            u.id AS user_id,
            u.username,
            s.problem_id,
            s.problem_title,
            NULL::text AS contest_id,
            NULL::text AS contest_title,
            s.language,
            s.verdict,
            s.created_at AS submitted_at
          FROM submissions s
          JOIN users u ON u.id = s.user_id
          UNION ALL
          SELECT
            'contest' AS source,
            cs.id::text AS id,
            u.id AS user_id,
            u.username,
            cs.problem_id,
            p.title AS problem_title,
            cs.contest_id,
            c.title AS contest_title,
            cs.language,
            cs.verdict,
            cs.submitted_at
          FROM contest_submissions cs
          JOIN users u ON u.id = cs.user_id
          JOIN contests c ON c.id = cs.contest_id
          JOIN problems p ON p.id = cs.problem_id
        ) combined
        ORDER BY submitted_at DESC
        LIMIT 12
      `),
    ]);

    const u = usersRes.rows[0];
    const p = probsRes.rows[0];
    const s = subsRes.rows[0];
    const c = contestsRes.rows[0];

    res.json({
      users: {
        total: u.total_users,
        admins: u.admin_count,
        regular: u.regular_count,
      },
      problems: {
        total: p.total_problems,
        easy: p.easy_count,
        medium: p.medium_count,
        hard: p.hard_count,
      },
      submissions: {
        practiceTotal: s.practice_submissions,
        practiceAccepted: s.practice_accepted,
        contestTotal: s.contest_submissions,
        contestAccepted: s.contest_accepted,
        total: s.practice_submissions + s.contest_submissions,
      },
      contests: {
        total: c.total_contests,
        live: c.live_contests,
        upcoming: c.upcoming_contests,
        past: c.past_contests,
      },
      recentActivity: recentRes.rows.map((r) => ({
        source: r.source,
        id: r.id,
        userId: r.user_id,
        username: r.username,
        problemId: r.problem_id,
        problemTitle: r.problem_title,
        contestId: r.contest_id,
        contestTitle: r.contest_title,
        language: r.language,
        verdict: r.verdict,
        submittedAt: r.submitted_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/admin/users", authMiddleware, adminMiddleware, async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      WITH practice_stats AS (
        SELECT
          user_id,
          COUNT(*)::int AS total_submissions,
          COUNT(*) FILTER (WHERE verdict = 'ACCEPTED')::int AS accepted_submissions,
          COUNT(DISTINCT problem_id) FILTER (WHERE verdict = 'ACCEPTED')::int AS problems_solved,
          MAX(created_at) AS last_practice_at
        FROM submissions
        GROUP BY user_id
      ),
      contest_part AS (
        SELECT user_id, COUNT(*)::int AS contests_joined
        FROM contest_participants
        GROUP BY user_id
      ),
      contest_subs AS (
        SELECT
          user_id,
          COUNT(*)::int AS contest_submissions,
          COUNT(*) FILTER (WHERE verdict = 'ACCEPTED')::int AS contest_accepted,
          MAX(submitted_at) AS last_contest_at
        FROM contest_submissions
        GROUP BY user_id
      )
      SELECT
        u.id,
        u.username,
        u.role,
        u.display_name,
        u.bio,
        u.created_at,
        COALESCE(ps.total_submissions, 0) AS total_submissions,
        COALESCE(ps.accepted_submissions, 0) AS accepted_submissions,
        COALESCE(ps.problems_solved, 0) AS problems_solved,
        COALESCE(cp.contests_joined, 0) AS contests_joined,
        COALESCE(cs.contest_submissions, 0) AS contest_submissions,
        COALESCE(cs.contest_accepted, 0) AS contest_accepted,
        GREATEST(ps.last_practice_at, cs.last_contest_at) AS last_active_at
      FROM users u
      LEFT JOIN practice_stats ps ON ps.user_id = u.id
      LEFT JOIN contest_part cp ON cp.user_id = u.id
      LEFT JOIN contest_subs cs ON cs.user_id = u.id
      ORDER BY u.role ASC, u.created_at ASC
    `);

    res.json({
      users: rows.map((r) => ({
        id: r.id,
        username: r.username,
        role: r.role,
        displayName: r.display_name || "",
        bio: r.bio || "",
        createdAt: r.created_at,
        totalSubmissions: r.total_submissions,
        acceptedSubmissions: r.accepted_submissions,
        problemsSolved: r.problems_solved,
        contestsJoined: r.contests_joined,
        contestSubmissions: r.contest_submissions,
        contestAccepted: r.contest_accepted,
        lastActiveAt: r.last_active_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/admin/users/:id", authMiddleware, adminMiddleware, async (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: "Invalid user id" });
  }

  try {
    const userRes = await pool.query(
      "SELECT id, username, role, display_name, bio, created_at FROM users WHERE id = $1",
      [userId]
    );
    const u = userRes.rows[0];
    if (!u) return res.status(404).json({ error: "User not found" });

    const [statsRes, langRes, contestsRes, recentPracticeRes, recentContestRes] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::int AS total_submissions,
           COUNT(*) FILTER (WHERE verdict = 'ACCEPTED')::int AS accepted_submissions,
           COUNT(DISTINCT problem_id) FILTER (WHERE verdict = 'ACCEPTED')::int AS problems_solved
         FROM submissions
         WHERE user_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT language, COUNT(*)::int AS count
         FROM submissions
         WHERE user_id = $1
         GROUP BY language
         ORDER BY count DESC`,
        [userId]
      ),
      pool.query(
        `SELECT
           c.id,
           c.title,
           c.start_time,
           c.end_time,
           cp.joined_at,
           (SELECT COUNT(*)::int FROM contest_submissions cs WHERE cs.contest_id = c.id AND cs.user_id = $1) AS submission_count,
           (SELECT COUNT(DISTINCT cs.problem_id)::int FROM contest_submissions cs WHERE cs.contest_id = c.id AND cs.user_id = $1 AND cs.verdict = 'ACCEPTED') AS solved_count
         FROM contest_participants cp
         JOIN contests c ON c.id = cp.contest_id
         WHERE cp.user_id = $1
         ORDER BY c.start_time DESC`,
        [userId]
      ),
      pool.query(
        `SELECT id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, created_at
         FROM submissions
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId]
      ),
      pool.query(
        `SELECT
           cs.id,
           cs.contest_id,
           c.title AS contest_title,
           cs.problem_id,
           p.title AS problem_title,
           cs.language,
           cs.verdict,
           cs.execution_time,
           cs.tests_passed,
           cs.total_tests,
           cs.submitted_at
         FROM contest_submissions cs
         JOIN contests c ON c.id = cs.contest_id
         JOIN problems p ON p.id = cs.problem_id
         WHERE cs.user_id = $1
         ORDER BY cs.submitted_at DESC
         LIMIT 20`,
        [userId]
      ),
    ]);

    const s = statsRes.rows[0];
    const now = Date.now();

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
        languages: langRes.rows,
      },
      contests: contestsRes.rows.map((c) => {
        const start = new Date(c.start_time).getTime();
        const end = new Date(c.end_time).getTime();
        const status = now < start ? "UPCOMING" : now > end ? "ENDED" : "LIVE";
        return {
          id: c.id,
          title: c.title,
          startTime: c.start_time,
          endTime: c.end_time,
          status,
          joinedAt: c.joined_at,
          submissionCount: c.submission_count,
          solvedCount: c.solved_count,
        };
      }),
      recentSubmissions: recentPracticeRes.rows.map((r) => ({
        id: r.id,
        problemId: r.problem_id,
        problemTitle: r.problem_title,
        language: r.language,
        verdict: r.verdict,
        executionTime: r.execution_time,
        testsPassed: r.tests_passed,
        totalTests: r.total_tests,
        timestamp: r.created_at,
      })),
      contestSubmissions: recentContestRes.rows.map((r) => ({
        id: r.id,
        contestId: r.contest_id,
        contestTitle: r.contest_title,
        problemId: r.problem_id,
        problemTitle: r.problem_title,
        language: r.language,
        verdict: r.verdict,
        executionTime: r.execution_time,
        testsPassed: r.tests_passed,
        totalTests: r.total_tests,
        submittedAt: r.submitted_at,
      })),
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
