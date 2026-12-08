import { Router } from "express";
import { authMiddleware, adminMiddleware } from "../middleware/auth.js";
import {
  getContestStatus,
  buildContestProblemProgress,
  buildLeaderboard,
} from "../services/contestScoring.js";

export function createContestRouter(pool) {
  const router = Router();

  router.get("/", authMiddleware, async (req, res) => {
    try {
      const now = new Date();
      const { rows } = await pool.query(
        `SELECT
           c.*,
           u.username AS creator_username,
           (SELECT COUNT(*)::int FROM contest_participants cp WHERE cp.contest_id = c.id) AS participant_count,
           (SELECT COUNT(*)::int FROM contest_problems cpr WHERE cpr.contest_id = c.id) AS problem_count,
           (SELECT COUNT(*)::int FROM contest_submissions cs WHERE cs.contest_id = c.id) AS submission_count,
           EXISTS(
             SELECT 1 FROM contest_participants cp2
             WHERE cp2.contest_id = c.id AND cp2.user_id = $1
           ) AS is_registered
         FROM contests c
         LEFT JOIN users u ON u.id = c.created_by
         ORDER BY c.start_time DESC`,
        [req.user.id]
      );

      res.json({
        now: now.toISOString(),
        contests: rows.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description || "",
          startTime: r.start_time,
          endTime: r.end_time,
          wrongPenaltyMinutes: r.wrong_penalty_minutes,
          wrongPointDeduction: Number(r.wrong_point_deduction),
          createdBy: r.created_by,
          creatorUsername: r.creator_username || null,
          isCreatedByMe: r.created_by === req.user.id,
          participantCount: r.participant_count,
          problemCount: r.problem_count,
          submissionCount: r.submission_count,
          isRegistered: r.is_registered,
          status: getContestStatus(r.start_time, r.end_time, now),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get("/:id", authMiddleware, async (req, res) => {
    try {
      const now = new Date();
      const contestRes = await pool.query(
        `SELECT
           c.*,
           u.username AS creator_username,
           (SELECT COUNT(*)::int FROM contest_participants cp WHERE cp.contest_id = c.id) AS participant_count,
           (SELECT COUNT(*)::int FROM contest_submissions cs WHERE cs.contest_id = c.id) AS submission_count,
           EXISTS(
             SELECT 1 FROM contest_participants cp2
             WHERE cp2.contest_id = c.id AND cp2.user_id = $2
           ) AS is_registered
         FROM contests c
         LEFT JOIN users u ON u.id = c.created_by
         WHERE c.id = $1`,
        [req.params.id, req.user.id]
      );
      if (!contestRes.rows[0]) {
        return res.status(404).json({ error: "Contest not found" });
      }
      const c = contestRes.rows[0];
      const deduction = Number(c.wrong_point_deduction || 0);

      const [probRes, subRes] = await Promise.all([
        pool.query(
          `SELECT
             cp.order_index,
             cp.points,
             p.id,
             p.title,
             p.difficulty,
             p.description,
             p.starter_code,
             p.testcases,
             (SELECT COUNT(DISTINCT cs.user_id)::int FROM contest_submissions cs WHERE cs.contest_id = cp.contest_id AND cs.problem_id = cp.problem_id AND cs.verdict = 'ACCEPTED') AS solved_count,
             (SELECT COUNT(DISTINCT cs.user_id)::int FROM contest_submissions cs WHERE cs.contest_id = cp.contest_id AND cs.problem_id = cp.problem_id) AS attempted_count
           FROM contest_problems cp
           JOIN problems p ON p.id = cp.problem_id
           WHERE cp.contest_id = $1
           ORDER BY cp.order_index ASC`,
          [c.id]
        ),
        pool.query(
          `SELECT id, problem_id, language, verdict, execution_time, tests_passed, total_tests, submitted_at
           FROM contest_submissions
           WHERE contest_id = $1 AND user_id = $2
           ORDER BY submitted_at ASC`,
          [c.id, req.user.id]
        ),
      ]);

      const problems = buildContestProblemProgress(probRes.rows, subRes.rows, deduction);

      res.json({
        now: now.toISOString(),
        contest: {
          id: c.id,
          title: c.title,
          description: c.description || "",
          startTime: c.start_time,
          endTime: c.end_time,
          wrongPenaltyMinutes: c.wrong_penalty_minutes,
          wrongPointDeduction: deduction,
          createdBy: c.created_by,
          creatorUsername: c.creator_username || null,
          isCreatedByMe: c.created_by === req.user.id,
          participantCount: c.participant_count,
          submissionCount: c.submission_count,
          isRegistered: c.is_registered,
          status: getContestStatus(c.start_time, c.end_time, now),
        },
        problems,
        mySubmissions: [...subRes.rows].reverse().map((s) => ({
          id: s.id,
          problemId: s.problem_id,
          language: s.language,
          verdict: s.verdict,
          executionTime: s.execution_time,
          testsPassed: s.tests_passed,
          totalTests: s.total_tests,
          submittedAt: s.submitted_at,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
    const {
      id,
      title,
      description = "",
      startTime,
      endTime,
      wrongPenaltyMinutes = 5,
      wrongPointDeduction = 0.5,
      problems = [],
    } = req.body || {};

    if (!title || !startTime || !endTime) {
      return res.status(400).json({ error: "Title, startTime, and endTime are required" });
    }
    if (new Date(endTime) <= new Date(startTime)) {
      return res.status(400).json({ error: "endTime must be after startTime" });
    }
    if (!Array.isArray(problems) || problems.length === 0) {
      return res.status(400).json({ error: "Select at least one problem for the contest" });
    }

    const slug =
      (id && id.trim()) ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
        "-" +
        Date.now().toString(36);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `INSERT INTO contests (id, title, description, start_time, end_time, wrong_penalty_minutes, wrong_point_deduction, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          slug,
          title.trim(),
          description,
          startTime,
          endTime,
          Math.max(0, Math.round(Number(wrongPenaltyMinutes) || 0)),
          Math.max(0, Number(wrongPointDeduction) || 0),
          req.user.id,
        ]
      );

      for (let i = 0; i < problems.length; i++) {
        const item = problems[i];
        await client.query(
          `INSERT INTO contest_problems (contest_id, problem_id, order_index, points)
           VALUES ($1, $2, $3, $4)`,
          [slug, item.problemId, i + 1, Math.max(1, Math.round(Number(item.points) || 4))]
        );
      }

      await client.query("COMMIT");
      const c = rows[0];
      res.status(201).json({
        id: c.id,
        title: c.title,
        description: c.description,
        startTime: c.start_time,
        endTime: c.end_time,
        wrongPenaltyMinutes: c.wrong_penalty_minutes,
        wrongPointDeduction: Number(c.wrong_point_deduction),
        problemCount: problems.length,
        participantCount: 0,
        status: getContestStatus(c.start_time, c.end_time),
      });
    } catch (err) {
      await client.query("ROLLBACK");
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    const {
      title,
      description,
      startTime,
      endTime,
      wrongPenaltyMinutes,
      wrongPointDeduction,
      problems,
    } = req.body || {};

    if (startTime && endTime && new Date(endTime) <= new Date(startTime)) {
      return res.status(400).json({ error: "endTime must be after startTime" });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `UPDATE contests
         SET title = COALESCE($2, title),
             description = COALESCE($3, description),
             start_time = COALESCE($4, start_time),
             end_time = COALESCE($5, end_time),
             wrong_penalty_minutes = COALESCE($6, wrong_penalty_minutes),
             wrong_point_deduction = COALESCE($7, wrong_point_deduction)
         WHERE id = $1
         RETURNING *`,
        [
          req.params.id,
          title ?? null,
          description ?? null,
          startTime ?? null,
          endTime ?? null,
          wrongPenaltyMinutes != null ? Math.max(0, Math.round(Number(wrongPenaltyMinutes))) : null,
          wrongPointDeduction != null ? Math.max(0, Number(wrongPointDeduction)) : null,
        ]
      );
      if (!rows[0]) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Contest not found" });
      }

      if (Array.isArray(problems) && problems.length > 0) {
        await client.query("DELETE FROM contest_problems WHERE contest_id = $1", [req.params.id]);
        for (let i = 0; i < problems.length; i++) {
          const item = problems[i];
          await client.query(
            `INSERT INTO contest_problems (contest_id, problem_id, order_index, points)
             VALUES ($1, $2, $3, $4)`,
            [req.params.id, item.problemId, i + 1, Math.max(1, Math.round(Number(item.points) || 4))]
          );
        }
      }

      await client.query("COMMIT");
      const c = rows[0];
      res.json({
        id: c.id,
        title: c.title,
        description: c.description,
        startTime: c.start_time,
        endTime: c.end_time,
        wrongPenaltyMinutes: c.wrong_penalty_minutes,
        wrongPointDeduction: Number(c.wrong_point_deduction),
        status: getContestStatus(c.start_time, c.end_time),
      });
    } catch (err) {
      await client.query("ROLLBACK");
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { rowCount } = await pool.query("DELETE FROM contests WHERE id = $1", [req.params.id]);
      if (!rowCount) return res.status(404).json({ error: "Contest not found" });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post("/:id/register", authMiddleware, async (req, res) => {
    try {
      const contestRes = await pool.query("SELECT id FROM contests WHERE id = $1", [req.params.id]);
      if (!contestRes.rows[0]) {
        return res.status(404).json({ error: "Contest not found" });
      }
      await pool.query(
        `INSERT INTO contest_participants (contest_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT (contest_id, user_id) DO NOTHING`,
        [req.params.id, req.user.id]
      );
      res.json({ registered: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post("/:id/submit", authMiddleware, async (req, res) => {
    const { problemId, language, verdict, executionTime, testsPassed, totalTests, code } =
      req.body || {};
    if (!problemId || !verdict) {
      return res.status(400).json({ error: "problemId and verdict are required" });
    }

    try {
      const contestRes = await pool.query(
        "SELECT id, start_time, end_time FROM contests WHERE id = $1",
        [req.params.id]
      );
      const contest = contestRes.rows[0];
      if (!contest) return res.status(404).json({ error: "Contest not found" });

      const status = getContestStatus(contest.start_time, contest.end_time);
      if (status !== "LIVE") {
        return res.status(403).json({ error: `Contest is ${status.toLowerCase()}; ranked submissions are closed` });
      }

      const partRes = await pool.query(
        "SELECT 1 FROM contest_participants WHERE contest_id = $1 AND user_id = $2",
        [contest.id, req.user.id]
      );
      if (!partRes.rows[0]) {
        return res.status(403).json({ error: "Please register for the contest before submitting" });
      }

      const probCheck = await pool.query(
        "SELECT 1 FROM contest_problems WHERE contest_id = $1 AND problem_id = $2",
        [contest.id, problemId]
      );
      if (!probCheck.rows[0]) {
        return res.status(404).json({ error: "Problem is not part of this contest" });
      }

      const { rows } = await pool.query(
        `INSERT INTO contest_submissions (contest_id, user_id, problem_id, language, verdict, execution_time, tests_passed, total_tests, code)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, submitted_at`,
        [
          contest.id,
          req.user.id,
          problemId,
          language || "cpp",
          verdict,
          Math.round(Number(executionTime) || 0),
          Math.round(Number(testsPassed) || 0),
          Math.round(Number(totalTests) || 0),
          code || "",
        ]
      );

      res.status(201).json({ id: rows[0].id, submittedAt: rows[0].submitted_at });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get("/:id/leaderboard", authMiddleware, async (req, res) => {
    try {
      const now = new Date();
      const contestRes = await pool.query(
        `SELECT c.*, u.username AS creator_username
         FROM contests c
         LEFT JOIN users u ON u.id = c.created_by
         WHERE c.id = $1`,
        [req.params.id]
      );
      const contest = contestRes.rows[0];
      if (!contest) return res.status(404).json({ error: "Contest not found" });

      const [probRes, partRes, subRes] = await Promise.all([
        pool.query(
          `SELECT cp.problem_id, cp.order_index, cp.points, p.title, p.difficulty
           FROM contest_problems cp
           JOIN problems p ON p.id = cp.problem_id
           WHERE cp.contest_id = $1
           ORDER BY cp.order_index ASC`,
          [contest.id]
        ),
        pool.query(
          `SELECT u.id AS user_id, u.username, u.display_name, cp.joined_at
           FROM contest_participants cp
           JOIN users u ON u.id = cp.user_id
           WHERE cp.contest_id = $1`,
          [contest.id]
        ),
        pool.query(
          `SELECT user_id, problem_id, verdict, submitted_at
           FROM contest_submissions
           WHERE contest_id = $1
           ORDER BY submitted_at ASC`,
          [contest.id]
        ),
      ]);

      const { leaderboard, problemStats } = buildLeaderboard(
        contest,
        probRes.rows,
        partRes.rows,
        subRes.rows
      );

      res.json({
        now: now.toISOString(),
        contest: {
          id: contest.id,
          title: contest.title,
          startTime: contest.start_time,
          endTime: contest.end_time,
          wrongPenaltyMinutes: Number(contest.wrong_penalty_minutes || 0),
          wrongPointDeduction: Number(contest.wrong_point_deduction || 0),
          createdBy: contest.created_by,
          creatorUsername: contest.creator_username || null,
          participantCount: partRes.rows.length,
          status: getContestStatus(contest.start_time, contest.end_time, now),
        },
        problems: probRes.rows.map((p) => {
          const st = problemStats.get(p.problem_id);
          return {
            id: p.problem_id,
            orderIndex: p.order_index,
            points: p.points,
            title: p.title,
            difficulty: p.difficulty,
            solvedCount: st ? st.solvedUsers.size : 0,
            attemptedCount: st ? st.attemptedUsers.size : 0,
          };
        }),
        leaderboard,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get("/:id/submissions", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const contestRes = await pool.query("SELECT id FROM contests WHERE id = $1", [req.params.id]);
      if (!contestRes.rows[0]) return res.status(404).json({ error: "Contest not found" });

      const { rows } = await pool.query(
        `SELECT
           cs.id,
           cs.user_id,
           u.username,
           u.display_name,
           cs.problem_id,
           p.title AS problem_title,
           cp.order_index,
           cs.language,
           cs.verdict,
           cs.execution_time,
           cs.tests_passed,
           cs.total_tests,
           cs.code,
           cs.submitted_at
         FROM contest_submissions cs
         JOIN users u ON u.id = cs.user_id
         JOIN problems p ON p.id = cs.problem_id
         LEFT JOIN contest_problems cp ON cp.contest_id = cs.contest_id AND cp.problem_id = cs.problem_id
         WHERE cs.contest_id = $1
         ORDER BY cs.submitted_at DESC
         LIMIT 200`,
        [req.params.id]
      );

      res.json({
        submissions: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          username: r.username,
          displayName: r.display_name || "",
          problemId: r.problem_id,
          problemTitle: r.problem_title,
          orderIndex: r.order_index,
          language: r.language,
          verdict: r.verdict,
          executionTime: r.execution_time,
          testsPassed: r.tests_passed,
          totalTests: r.total_tests,
          code: r.code,
          submittedAt: r.submitted_at,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
