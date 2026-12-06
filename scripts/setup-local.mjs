import { randomBytes } from 'node:crypto';
import { writeFile, access } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const targets = ['.env','judge-backend/.env','judge-server/.env','judge-frontend/.env'];
for (const file of targets) {
  try { await access(path.join(root,file)); throw new Error(`Existing ${file}; configure the templates manually to preserve settings.`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
const password=randomBytes(24).toString('hex');
const jwt=randomBytes(32).toString('hex');
const token=randomBytes(32).toString('hex');
const files = {
  '.env': `POSTGRES_PASSWORD=${password}\n`,
  'judge-backend/.env': `PORT=4000\nFRONTEND_URL=http://localhost:5173\nDATABASE_URL=postgresql://codeforge:${password}@localhost:5432/codeforge_dev\nDATABASE_SSL=false\nJWT_SECRET=${jwt}\nJUDGE_URL=http://127.0.0.1:3000\nJUDGE_SERVICE_TOKEN=${token}\nWORKER_CONCURRENCY=2\n`,
  'judge-server/.env': `PORT=3000\nHOST=127.0.0.1\nDOCKER_IMAGE=codeforge-runner:local\nJUDGE_SERVICE_TOKEN=${token}\nJUDGE_CONCURRENCY=2\n`,
  'judge-frontend/.env': 'VITE_API_URL=http://localhost:4000\n'
};
for (const [file, content] of Object.entries(files)) await writeFile(path.join(root,file),content,{flag:'wx',mode:0o600});
console.log('Local environment files created with random credentials. Next start PostgreSQL and build the runner image.');
