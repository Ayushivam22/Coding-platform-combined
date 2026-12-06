import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      display_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';

    CREATE TABLE IF NOT EXISTS problems (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'Easy',
      description TEXT NOT NULL,
      starter_code JSONB NOT NULL DEFAULT '{}'::jsonb,
      testcases JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id BIGSERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      problem_id TEXT NOT NULL,
      problem_title TEXT NOT NULL,
      language TEXT NOT NULL,
      verdict TEXT NOT NULL,
      execution_time INTEGER DEFAULT 0,
      tests_passed INTEGER DEFAULT 0,
      total_tests INTEGER DEFAULT 0,
      code TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Seed default simple user & admin user
  const userHash = await bcrypt.hash("user123", 10);
  const adminHash = await bcrypt.hash("admin123", 10);

  await pool.query(
    `INSERT INTO users (username, password_hash, role)
     VALUES ($1, $2, 'user')
     ON CONFLICT (username) DO NOTHING`,
    ["user", userHash]
  );

  await pool.query(
    `INSERT INTO users (username, password_hash, role)
     VALUES ($1, $2, 'admin')
     ON CONFLICT (username) DO NOTHING`,
    ["admin", adminHash]
  );
}
