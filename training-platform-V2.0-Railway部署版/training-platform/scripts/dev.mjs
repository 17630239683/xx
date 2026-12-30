/* 开发模式：并行启动 API(3001) 与 Vite(5173)，Vite 代理 /api */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const jobs = [
  { tag: 'API ', color: '\x1b[36m', args: ['--prefix', path.join(ROOT, 'backend'), 'run', 'dev'] },
  { tag: 'WEB ', color: '\x1b[35m', args: ['--prefix', path.join(ROOT, 'frontend'), 'run', 'dev'] },
];
const children = jobs.map((j) => {
  const c = spawn(npm, j.args, { cwd: ROOT, shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (s) => String(s).split('\n').filter(Boolean).forEach((l) => console.log(`${j.color}[${j.tag}]\x1b[0m ${l}`));
  c.stdout.on('data', prefix); c.stderr.on('data', prefix);
  return c;
});
console.log('开发模式：API http://127.0.0.1:3001 · 前端 http://127.0.0.1:5173（/api 已代理）');
process.on('SIGINT', () => { children.forEach((c) => c.kill()); process.exit(0); });
