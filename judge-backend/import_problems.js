import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool, initDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.resolve(__dirname, "..", "coding_platform_100_problems.json");

async function main() {
  await initDb();

  const raw = fs.readFileSync(jsonPath, "utf8");
  const parsed = JSON.parse(raw);
  const problems = parsed.problems || [];

  let count = 0;
  for (const p of problems) {
    await pool.query(
      `INSERT INTO problems (id, title, difficulty, description, starter_code, testcases)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         difficulty = EXCLUDED.difficulty,
         description = EXCLUDED.description,
         starter_code = EXCLUDED.starter_code,
         testcases = EXCLUDED.testcases,
         updated_at = NOW()`,
      [
        p.id,
        p.title,
        p.difficulty || "Easy",
        p.description,
        JSON.stringify(p.starterCode || {}),
        JSON.stringify(p.testcases || []),
      ]
    );
    count++;
  }

  const { rows } = await pool.query("SELECT COUNT(*)::int AS total FROM problems");
  console.log(`Imported/updated ${count} problems. Total in DB: ${rows[0].total}`);
  await pool.end();
}

main().catch((err) => {
  console.error("Import failed:", err);
  process.exit(1);
});
