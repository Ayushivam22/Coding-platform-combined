import { Router } from "express";
import bcrypt from "bcryptjs";
import { authMiddleware, issueAuthSession } from "../middleware/auth.js";

export function createAuthRouter(pool) {
  const router = Router();

  router.post("/login", async (req, res) => {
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

  router.post("/signup", async (req, res) => {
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

  router.post("/logout", (_req, res) => {
    res.clearCookie("pxj_token", { path: "/" });
    res.json({ ok: true });
  });

  router.get("/me", authMiddleware, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
