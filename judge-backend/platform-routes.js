import bcrypt from 'bcryptjs';
import { LANGUAGES } from './domain.js';

export function registerPlatformRoutes(app, pool, auth, admin) {
  app.get('/api/solved', auth, async (req, res) => {
    try {
      const result = await pool.query("SELECT DISTINCT problem_id FROM submissions WHERE user_id=$1 AND verified AND verdict='ACCEPTED'", [req.user.id]);
      res.json(result.rows.map(r => r.problem_id));
    } catch { res.status(500).json({ error: 'Unable to load solved problems' }); }
  });
  app.get('/api/leaderboard', auth, async (req, res) => {
    try {
      const offset = Math.max(0, Math.min(100000, Number(req.query.offset) || 0));
      const result = await pool.query(`WITH scores AS (
        SELECT u.id, u.username, COUNT(DISTINCT s.problem_id)::int AS solved
        FROM users u LEFT JOIN submissions s ON s.user_id=u.id AND s.verified AND s.verdict='ACCEPTED'
        WHERE u.active AND u.role='user' GROUP BY u.id
      ) SELECT *, DENSE_RANK() OVER (ORDER BY solved DESC)::int AS rank FROM scores
      ORDER BY solved DESC, username ASC LIMIT 50 OFFSET $1`, [offset]);
      res.json(result.rows);
    } catch { res.status(500).json({ error: 'Unable to load leaderboard' }); }
  });
  app.get('/api/drafts/:problemId/:language', auth, async (req, res) => {
    try {
      const result = await pool.query('SELECT code, updated_at FROM code_drafts WHERE user_id=$1 AND problem_id=$2 AND language=$3', [req.user.id, req.params.problemId, req.params.language]);
      res.json(result.rows[0] || { code: null });
    } catch { res.status(500).json({ error: 'Unable to load draft' }); }
  });
  app.put('/api/drafts/:problemId/:language', auth, async (req, res) => {
    if (!LANGUAGES.includes(req.params.language) || req.params.problemId.length > 200 || typeof req.body?.code !== 'string' || Buffer.byteLength(req.body.code) > 65536) return res.status(400).json({ error: 'Invalid draft' });
    try {
      await pool.query(`INSERT INTO code_drafts(user_id,problem_id,language,code) VALUES ($1,$2,$3,$4)
        ON CONFLICT(user_id,problem_id,language) DO UPDATE SET code=EXCLUDED.code,updated_at=NOW()`, [req.user.id, req.params.problemId, req.params.language, req.body.code]);
      res.json({ saved: true });
    } catch { res.status(500).json({ error: 'Unable to save draft' }); }
  });
  app.post('/api/auth/password', auth, async (req, res) => {
    const { currentPassword, password } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) return res.status(400).json({ error: 'Password must have at least 12 characters and at most 72 bytes' });
    try {
      const account = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
      if (!await bcrypt.compare(currentPassword, account.rows[0].password_hash)) return res.status(403).json({ error: 'Current password is incorrect' });
      await pool.query('UPDATE users SET password_hash=$2,token_version=token_version+1 WHERE id=$1', [req.user.id, await bcrypt.hash(password, 12)]);
      res.clearCookie('pxj_token', { path: '/' });
      res.json({ changed: true, loginRequired: true });
    } catch { res.status(500).json({ error: 'Unable to change password' }); }
  });
  app.get('/api/admin/queue', auth, admin, async (_req, res) => {
    try {
      const result = await pool.query(`SELECT id,user_id,problem_id,verdict,attempts,created_at,lease_until
        FROM submissions WHERE completed_at IS NULL AND judge_payload IS NOT NULL ORDER BY id LIMIT 100`);
      res.json(result.rows);
    } catch { res.status(500).json({ error: 'Unable to load queue' }); }
  });
}
