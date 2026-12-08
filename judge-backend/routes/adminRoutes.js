import { Router } from "express";
import { authMiddleware, adminMiddleware } from "../middleware/auth.js";

export function createAdminRouter(pool) {
  const router = Router();
  router.use(authMiddleware, adminMiddleware);

  router.get("/overview", async (_req, res) => {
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

  router.get("/users", async (_req, res) => {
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

  router.get("/users/:id", async (req, res) => {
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

  return router;
}
