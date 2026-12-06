import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

// Dependency-free syntax checks and transpilation for unit tests. This does not type-check.
const root = path.resolve(import.meta.dirname, '..');
async function check(directory, typescript = false) {
  let count = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', '.checks', 'dist'].includes(entry.name)) continue;
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) { count += await check(filename, typescript); continue; }
    if (typescript && entry.name.endsWith('.ts')) {
      const source = await readFile(filename, 'utf8');
      const output = stripTypeScriptTypes(source, { mode: 'transform' });
      const destination = path.join(root, 'judge-server/.checks', path.relative(path.join(root, 'judge-server/src'), filename)).replace(/\.ts$/, '.js');
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, output);
      count++;
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      const result = spawnSync(process.execPath, ['--check', filename], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr);
      count++;
    }
  }
  return count;
}
console.log('Backend JS syntax files', await check(path.join(root, 'judge-backend')));
console.log('Judge TS syntax/transpile files', await check(path.join(root, 'judge-server/src'), true));
