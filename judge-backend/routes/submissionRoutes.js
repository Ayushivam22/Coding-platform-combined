import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";

export function createSubmissionRouter(pool) {
  const router = Router();

  router.get("/", authMiddleware, async (req, res) => {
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

  router.post("/", authMiddleware, async (req, res) => {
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

  return router;
}
