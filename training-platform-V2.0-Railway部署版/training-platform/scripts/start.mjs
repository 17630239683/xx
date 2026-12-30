/* 生产模式：确保前后端已构建，单端口 3001 由 Express 托管前端 + API */
import { spawnSync, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
/* 发布沙箱会复用上次的构建产物；每次启动都按当前源码重建，避免线上跑旧构建 */
console.log('按当前源码重建前后端产物…');
const r = spawnSync(npm, ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
if (r.status !== 0) process.exit(r.status || 1);
const child = spawn(npm, ['--prefix', path.join(ROOT, 'backend'), 'start'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
process.on('SIGINT', () => { child.kill(); process.exit(0); });
