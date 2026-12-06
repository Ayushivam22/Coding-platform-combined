import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});

const INITIAL_PROBLEMS = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    description:
      "Given two integers a and b from standard input, output their sum a + b.",
    starterCode: {
      cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b;\n    return 0;\n}\n`,
      python: `a, b = map(int, input().split())\nprint(a + b)\n`,
      javascript: `const fs = require("fs");\nconst [a, b] = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);\nconsole.log(a + b);\n`,
      java: `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int a = sc.nextInt(), b = sc.nextInt();\n        System.out.println(a + b);\n    }\n}\n`,
    },
    testcases: [
      { input: "2 3", expectedOutput: "5" },
      { input: "20 25", expectedOutput: "45" },
      { input: "-5 12", expectedOutput: "7" },
    ],
  },
];

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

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

  // Seed initial problems if empty
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM problems");
  if (rows[0].count === 0) {
    for (const p of INITIAL_PROBLEMS) {
      await pool.query(
        `INSERT INTO problems (id, title, difficulty, description, starter_code, testcases)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
        [
          p.id,
          p.title,
          p.difficulty,
          p.description,
          JSON.stringify(p.starterCode),
          JSON.stringify(p.testcases),
        ]
      );
    }
  }
}
