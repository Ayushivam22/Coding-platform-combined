import 'dotenv/config';
import { pool, initDb } from './db.js';
import { demoProblems } from './demo-problems.js';
if(process.env.ALLOW_DEMO_SEED !== 'true' || !new URL(process.env.DATABASE_URL).pathname.endsWith('_dev')) throw new Error('Set ALLOW_DEMO_SEED=true and use a database name ending _dev');
try {
  await initDb();
  for(const p of demoProblems) await pool.query(`INSERT INTO problems(id,title,difficulty,description,starter_code,testcases) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb) ON CONFLICT(id) DO NOTHING`,[p.id,p.title,p.difficulty,p.description,JSON.stringify(p.starterCode),JSON.stringify(p.testcases)]);
  console.log('Three original demonstration problems seeded. Existing rows preserved.');
} finally { await pool.end(); }
