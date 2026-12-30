/* 源码交付打包：生成 training-platform-源码工程.zip
   仅打包源码与配置，排除依赖、构建产物、数据库文件与本地环境配置。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, '..', 'training-platform-源码工程.zip');
const TMP = path.join(ROOT, '_pack');
const DEST = path.join(TMP, 'training-platform');
const SKIP_DIR = new Set(['node_modules', 'dist', 'data', '.git', '_pack']);
const SKIP_FILE = /(\.db$|\.db-(wal|shm)$|^\.env$|\.log$)/i;

function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) continue;
      out.push(...walk(path.join(dir, e.name), rel ? rel + '/' + e.name : e.name));
    } else if (e.isFile() && !SKIP_FILE.test(e.name)) {
      out.push(rel ? rel + '/' + e.name : e.name);
    }
  }
  return out;
}

fs.rmSync(TMP, { recursive: true, force: true });
const files = walk(ROOT);
for (const rel of files) {
  const to = path.join(DEST, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(ROOT, rel), to);
}
console.log(`待打包源码文件：${files.length} 个`);

let ok = false;
const ps = spawnSync('powershell', [
  '-NoProfile', '-NonInteractive', '-Command',
  `Compress-Archive -LiteralPath '${DEST}' -DestinationPath '${OUT}' -Force`,
], { encoding: 'utf8' });
if (ps.status === 0) ok = true;
else {
  // 降级：Windows 10+ 自带 bsdtar 支持 zip
  const tar = spawnSync('tar', ['-a', '-cf', OUT, '-C', TMP, 'training-platform'], { encoding: 'utf8' });
  ok = tar.status === 0;
  if (!ok) console.error('压缩失败：' + (ps.stderr || '') + (tar.stderr || ''));
}
fs.rmSync(TMP, { recursive: true, force: true });
if (!ok) process.exit(1);
console.log(`交付包已生成：${OUT}（${(fs.statSync(OUT).size / 1024).toFixed(1)} KB）`);
