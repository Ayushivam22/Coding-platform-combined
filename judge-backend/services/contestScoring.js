export function getContestStatus(startTime, endTime, now = new Date()) {
  const s = new Date(startTime).getTime();
  const e = new Date(endTime).getTime();
  const n = now.getTime();
  if (n < s) return "UPCOMING";
  if (n > e) return "ENDED";
  return "LIVE";
}

export function computeProblemScore(basePoints, wrongAttempts, deduction) {
  const raw = basePoints - wrongAttempts * deduction;
  const floor = Math.round(basePoints * 0.3 * 100) / 100;
  return Math.round(Math.max(floor, raw) * 100) / 100;
}

export function buildContestProblemProgress(probRows, subRows, deduction) {
  const subsByProb = new Map();
  for (const s of subRows) {
    if (!subsByProb.has(s.problem_id)) subsByProb.set(s.problem_id, []);
    subsByProb.get(s.problem_id).push(s);
  }

  return probRows.map((p) => {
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
}

export function buildLeaderboard(contest, probRows, partRows, subRows) {
  const startMs = new Date(contest.start_time).getTime();
  const penaltyMinutes = Number(contest.wrong_penalty_minutes || 0);
  const deduction = Number(contest.wrong_point_deduction || 0);

  const subsByUser = new Map();
  const problemStats = new Map();
  for (const p of probRows) {
    problemStats.set(p.problem_id, { solvedUsers: new Set(), attemptedUsers: new Set() });
  }
  for (const s of subRows) {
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

  const rows = partRows.map((u) => {
    const probMap = subsByUser.get(u.user_id) || new Map();
    let totalScore = 0;
    let problemsSolved = 0;
    let totalWrongAttempts = 0;
    let maxSolveSeconds = 0;
    let lastAcceptedAt = null;

    const problemResults = probRows.map((p) => {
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

  return { leaderboard, problemStats };
}
