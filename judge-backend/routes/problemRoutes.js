import { Router } from "express";
import { authMiddleware, adminMiddleware } from "../middleware/auth.js";

function mapProblem(r) {
  return {
    id: r.id,
    title: r.title,
    difficulty: r.difficulty,
    description: r.description,
    starterCode: r.starter_code || {},
    testcases: r.testcases || [],
  };
}

export function createProblemRouter(pool) {
  const router = Router();

  router.get("/", async (_req, res) => {
    try {
      const { rows } = await pool.query(
        "SELECT id, title, difficulty, description, starter_code, testcases FROM problems ORDER BY created_at ASC"
      );
      res.json(rows.map(mapProblem));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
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
      res.status(201).json(mapProblem(rows[0]));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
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
      res.json(mapProblem(rows[0]));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { rowCount } = await pool.query("DELETE FROM problems WHERE id = $1", [req.params.id]);
      if (!rowCount) return res.status(404).json({ error: "Problem not found" });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
