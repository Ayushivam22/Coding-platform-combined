function getContestStatus(startTime, endTime, now = new Date()) {
  const s = new Date(startTime).getTime();
  const e = new Date(endTime).getTime();
  const n = now.getTime();
  if (n < s) return "UPCOMING";
  if (n > e) return "ENDED";
  return "LIVE";
}

function computeProblemScore(basePoints, wrongAttempts, deduction) {
  const raw = basePoints - wrongAttempts * deduction;
  const floor = Math.round(basePoints * 0.3 * 100) / 100;
  return Math.round(Math.max(floor, raw) * 100) / 100;
}

export function registerContestRoutes(app, pool, authMiddleware, adminMiddleware) {
  // List all contests
  app.get("/api/contests", authMiddleware, async (req, res) => {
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

  // Get single contest details + ordered problems + user's solve status
  app.get("/api/contests/:id", authMiddleware, async (req, res) => {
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

      const probRes = await pool.query(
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
      );

      const subRes = await pool.query(
        `SELECT id, problem_id, language, verdict, execution_time, tests_passed, total_tests, submitted_at
         FROM contest_submissions
         WHERE contest_id = $1 AND user_id = $2
         ORDER BY submitted_at ASC`,
        [c.id, req.user.id]
      );

      const subsByProb = new Map();
      for (const s of subRes.rows) {
        if (!subsByProb.has(s.problem_id)) subsByProb.set(s.problem_id, []);
        subsByProb.get(s.problem_id).push(s);
      }

      const problems = probRes.rows.map((p) => {
        const subs = subsByProb.get(p.id) || [];
        const firstAc = subs.find((s) => s.verdict === "ACCEPTED");
        const wrongAttempts = firstAc
          ? subs.filter((s) => s.verdict !== "ACCEPTED" && new Date(s.submitted_at) <= new Date(firstAc.submitted_at)).length
          : subs.filter((s) => s.verdict !== "ACCEPTED").length;
        return {
          id: p.id,
          title: p.title,
          difficulty: p.difficulty,
          description: p.description,
          starterCode: p.starter_code || {},
          testcases: p.testcases || [],
          orderIndex: p.order_index,
          points: p.points,
          solvedCount: p.solved_count,
          attemptedCount: p.attempted_count,
          solved: Boolean(firstAc),
          wrongAttempts,
          earnedPoints: firstAc ? computeProblemScore(p.points, wrongAttempts, deduction) : 0,
          acceptedAt: firstAc ? firstAc.submitted_at : null,
        };
      });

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

  // Admin: Create contest
  app.post("/api/contests", authMiddleware, adminMiddleware, async (req, res) => {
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

  // Admin: Update contest
  app.put("/api/contests/:id", authMiddleware, adminMiddleware, async (req, res) => {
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

  // Admin: Delete contest
  app.delete("/api/contests/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { rowCount } = await pool.query("DELETE FROM contests WHERE id = $1", [req.params.id]);
      if (!rowCount) return res.status(404).json({ error: "Contest not found" });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // User: Register for contest
  app.post("/api/contests/:id/register", authMiddleware, async (req, res) => {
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

  // User: Submit code inside a live contest
  app.post("/api/contests/:id/submit", authMiddleware, async (req, res) => {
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

  // Leaderboard: LeetCode-style ranking
  app.get("/api/contests/:id/leaderboard", authMiddleware, async (req, res) => {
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

      const probRes = await pool.query(
        `SELECT cp.problem_id, cp.order_index, cp.points, p.title, p.difficulty
         FROM contest_problems cp
         JOIN problems p ON p.id = cp.problem_id
         WHERE cp.contest_id = $1
         ORDER BY cp.order_index ASC`,
        [contest.id]
      );

      const partRes = await pool.query(
        `SELECT u.id AS user_id, u.username, u.display_name, cp.joined_at
         FROM contest_participants cp
         JOIN users u ON u.id = cp.user_id
         WHERE cp.contest_id = $1`,
        [contest.id]
      );

      const subRes = await pool.query(
        `SELECT user_id, problem_id, verdict, submitted_at
         FROM contest_submissions
         WHERE contest_id = $1
         ORDER BY submitted_at ASC`,
        [contest.id]
      );

      const startMs = new Date(contest.start_time).getTime();
      const penaltyMinutes = Number(contest.wrong_penalty_minutes || 0);
      const deduction = Number(contest.wrong_point_deduction || 0);

      const subsByUser = new Map();
      const problemStats = new Map();
      for (const p of probRes.rows) {
        problemStats.set(p.problem_id, { solvedUsers: new Set(), attemptedUsers: new Set() });
      }
      for (const s of subRes.rows) {
        if (!subsByUser.has(s.user_id)) subsByUser.set(s.user_id, new Map());
        const probMap = subsByUser.get(s.user_id);
        if (!probMap.has(s.problem_id)) probMap.set(s.problem_id, []);
        probMap.get(s.problem_id).push(s);

        const st = problemStats.get(s.problem_id);
        if (st) {
          st.attemptedUsers.add(s.user_id);
          if (s.verdict === "ACCEPTED") st.solvedUsers.add(s.user_id);
        }
      }

      const rows = partRes.rows.map((u) => {
        const probMap = subsByUser.get(u.user_id) || new Map();
        let totalScore = 0;
        let problemsSolved = 0;
        let totalWrongAttempts = 0;
        let maxSolveSeconds = 0;
        let lastAcceptedAt = null;

        const problemResults = probRes.rows.map((p) => {
          const subs = probMap.get(p.problem_id) || [];
          const firstAc = subs.find((s) => s.verdict === "ACCEPTED");

          if (!firstAc) {
            return {
              problemId: p.problem_id,
              solved: false,
              wrongAttempts: subs.filter((s) => s.verdict !== "ACCEPTED").length,
              earnedPoints: 0,
              solveSeconds: null,
            };
          }

          const acTime = new Date(firstAc.submitted_at);
          const wrongAttempts = subs.filter(
            (s) => s.verdict !== "ACCEPTED" && new Date(s.submitted_at) <= acTime
          ).length;
          const earnedPoints = computeProblemScore(p.points, wrongAttempts, deduction);
          const solveSeconds = Math.max(0, Math.floor((acTime.getTime() - startMs) / 1000));

          totalScore = Math.round((totalScore + earnedPoints) * 100) / 100;
          problemsSolved += 1;
          totalWrongAttempts += wrongAttempts;
          if (solveSeconds > maxSolveSeconds) maxSolveSeconds = solveSeconds;
          if (!lastAcceptedAt || acTime > new Date(lastAcceptedAt)) {
            lastAcceptedAt = firstAc.submitted_at;
          }

          return {
            problemId: p.problem_id,
            solved: true,
            wrongAttempts,
            earnedPoints,
            solveSeconds,
          };
        });

        const finishTimeSeconds =
          problemsSolved > 0
            ? maxSolveSeconds + totalWrongAttempts * penaltyMinutes * 60
            : Number.MAX_SAFE_INTEGER;

        return {
          userId: u.user_id,
          username: u.username,
          displayName: u.display_name || "",
          totalScore,
          problemsSolved,
          totalWrongAttempts,
          finishTimeSeconds: problemsSolved > 0 ? finishTimeSeconds : null,
          lastAcceptedAt,
          _sortFinish: finishTimeSeconds,
          problemResults,
        };
      });

      rows.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (a._sortFinish !== b._sortFinish) return a._sortFinish - b._sortFinish;
        if (a.lastAcceptedAt && b.lastAcceptedAt) {
          const diff = new Date(a.lastAcceptedAt) - new Date(b.lastAcceptedAt);
          if (diff !== 0) return diff;
        }
        return a.username.localeCompare(b.username);
      });

      const leaderboard = rows.map(({ _sortFinish, ...rest }, idx) => ({
        rank: idx + 1,
        ...rest,
      }));

      res.json({
        now: now.toISOString(),
        contest: {
          id: contest.id,
          title: contest.title,
          startTime: contest.start_time,
          endTime: contest.end_time,
          wrongPenaltyMinutes: penaltyMinutes,
          wrongPointDeduction: deduction,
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

  // Admin: View all submissions in a contest
  app.get("/api/contests/:id/submissions", authMiddleware, adminMiddleware, async (req, res) => {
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
}
