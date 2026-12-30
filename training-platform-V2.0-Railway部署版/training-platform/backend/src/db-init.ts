/* 独立初始化入口：npm run db:init */
import { initDb, DB_PATH, q1 } from './db.js';
initDb();
const counts = ['users', 'classes', 'students', 'courses', 'tasks', 'submissions', 'approvals']
  .map((t) => `${t}=${q1<{ n: number }>(`SELECT COUNT(*) n FROM ${t}`)?.n ?? 0}`);
console.log(`数据库初始化完成：${DB_PATH}\n${counts.join('  ')}`);
