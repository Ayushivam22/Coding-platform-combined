import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, initDb } from './db.js';
const [username, role = 'user'] = process.argv.slice(2);
const password = process.env.PROVISION_PASSWORD;
if (!username || !['user', 'admin'].includes(role) || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
  throw new Error('Set PROVISION_PASSWORD (12+ characters, <=72 bytes), then node provision-user.js USERNAME [user|admin]');
}
try {
  await initDb();
  await pool.query('INSERT INTO users(username,password_hash,role) VALUES ($1,$2,$3)', [username, await bcrypt.hash(password, 12), role]);
  console.log('Account created. Existing accounts are never overwritten.');
} finally { await pool.end(); }
