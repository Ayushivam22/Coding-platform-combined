import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";

export function createProfileRouter(pool) {
  const router = Router();

  router.get("/", authMiddleware, async (req, res) => {
    try {
      const userRes = await pool.query(
        "SELECT id, username, role, display_name, bio, created_at FROM users WHERE id = $1",
        [req.user.id]
      );
      if (!userRes.rows[0]) {
        return res.status(404).json({ error: "User not found" });
      }

      const [statsRes, solvedIdsRes, langRes, recentRes] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(*)::int AS total_submissions,
             COUNT(*) FILTER (WHERE verdict = 'ACCEPTED')::int AS accepted_submissions,
             COUNT(DISTINCT problem_id) FILTER (WHERE verdict = 'ACCEPTED')::int AS problems_solved
           FROM submissions
           WHERE user_id = $1`,
          [req.user.id]
        ),
        pool.query(
          `SELECT DISTINCT problem_id
           FROM submissions
           WHERE user_id = $1 AND verdict = 'ACCEPTED'`,
          [req.user.id]
        ),
        pool.query(
          `SELECT language, COUNT(*)::int AS count
           FROM submissions
           WHERE user_id = $1
           GROUP BY language
           ORDER BY count DESC`,
          [req.user.id]
        ),
        pool.query(
          `SELECT id, problem_id, problem_title, language, verdict, execution_time, tests_passed, total_tests, code, created_at
           FROM submissions
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 15`,
          [req.user.id]
        ),
      ]);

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

  router.put("/", authMiddleware, async (req, res) => {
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

  return router;
}
