import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const services = [
  ['judge-backend','server.js'], ['judge-backend','worker.js'],
  ['judge-server','dist/index.js'], ['judge-frontend','node_modules/vite/bin/vite.js']
];
for (const [directory, file] of services) await access(path.join(root,directory,file));
const children = services.map(([directory,file]) => spawn(process.execPath,[file],{cwd:path.join(root,directory),stdio:'inherit',windowsHide:true}));
let stopping=false;
function stop(code=0) {
  if(stopping) return;
  stopping=true;
  for(const child of children) child.kill();
  process.exitCode=code;
}
for(const child of children) {
  child.on('error',error=>{console.error(error.message);stop(1);});
  child.on('exit',code=>stop(code || 0));
}
process.on('SIGINT',()=>stop());
process.on('SIGTERM',()=>stop());
