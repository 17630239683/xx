import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scryptSync, randomBytes } from 'node:crypto';
import { runMigrations } from './migrations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_DIR = [
  path.resolve(process.cwd(), 'scripts'),
  path.resolve(__dirname, '../scripts'),
  path.resolve(__dirname, '../../scripts'),
].find((p) => fs.existsSync(path.join(p, 'schema.sql')))!;
const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.resolve(process.env.DB_PATH || path.join(DATA_DIR, 'training.db'));

// Railway Volume 等外部挂载目录可能与项目 data 目录不同，确保数据库父目录存在。
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

export function now(): string {
  const d = new Date();
  const p = (n: number) => (n < 10 ? '0' : '') + n;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function hashPassword(pwd: string, salt: string): string {
  return scryptSync(pwd, salt, 32).toString('hex');
}
export function newSalt(): string { return randomBytes(16).toString('hex'); }

export function q<T = any>(sql: string, ...params: unknown[]): T[] { return db.prepare(sql).all(...params) as T[]; }
export function q1<T = any>(sql: string, ...params: unknown[]): T | undefined { return db.prepare(sql).get(...params) as T | undefined; }
export function run(sql: string, ...params: unknown[]) { return db.prepare(sql).run(...params); }

/** 操作留痕：查询—操作—结果三段式的「结果」落库 */
export function audit(actor: string, role: string, action: string, target: string, result = '') {
  run('INSERT INTO audit_logs (ts,actor,role,action,target,result) VALUES (?,?,?,?,?,?)', now(), actor, role, action, target, result);
}

const ACCOUNTS = [
  { username: 'teacher', pwd: '123456', name: '张老师', role: 'teacher', org: '电校 · 配电教研室', avatar: '张' },
  { username: 'student', pwd: '123456', name: '张建军', role: 'student', org: '配电2401 · 学员', avatar: '建' },
  { username: 'admin', pwd: '123456', name: '李主任', role: 'admin', org: '教务处 · 管理员', avatar: '李' },
  { username: 'teacher2', pwd: '123456', name: '李老师', role: 'teacher', org: '电校 · 变电教研室', avatar: '李' },
  { username: 'student2', pwd: '123456', name: '李文博', role: 'student', org: '配电2401 · 学员', avatar: '文' },
];


/** 五大专业基础数据：使用稳定 code 幂等初始化。 */
function seedMajors(): void {
  const majors = [
    ['POWER_MARKETING', '电力营销', '用电业务受理、电能计量、电费核算、营销服务与用电检查', 10],
    ['DISTRIBUTION_OAM', '配电运检', '配电线路、设备运维、故障处理与安全操作', 20],
    ['SUBSTATION_OAM', '变电运检', '变电设备巡视、运行维护、检修与倒闸操作', 30],
    ['TRANSMISSION_OAM', '输电运检', '输电线路巡视、状态监测、缺陷识别与检修', 40],
    ['RELAY_PROTECTION', '继电保护', '继电保护原理、装置调试、二次回路与故障分析', 50],
  ] as const;
  const stmt = db.prepare(`INSERT INTO majors(code,name,description,sort_order,created_at)
    VALUES(?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET name=excluded.name, description=excluded.description, sort_order=excluded.sort_order`);
  for (const m of majors) stmt.run(...m, now());
  // 专业主数据写入后，再把旧版文本专业映射到规范 major_id。
  db.exec(`UPDATE classes SET major_id = (SELECT id FROM majors WHERE name = classes.major OR code = classes.major
    OR (classes.major IN ('配网运检','配电运维') AND code='DISTRIBUTION_OAM')
    OR (classes.major IN ('变电运维','变电运检') AND code='SUBSTATION_OAM')
    OR (classes.major IN ('营销计量','电力营销') AND code='POWER_MARKETING') LIMIT 1) WHERE major_id IS NULL;
    UPDATE courses SET major_id = (SELECT id FROM majors WHERE name = courses.category OR code = courses.category
    OR (courses.category IN ('配网运检','配电运检') AND code='DISTRIBUTION_OAM')
    OR (courses.category IN ('变电运维','变电运检') AND code='SUBSTATION_OAM')
    OR (courses.category IN ('营销计量','电力营销') AND code='POWER_MARKETING') LIMIT 1) WHERE major_id IS NULL;`);
}

/** 幂等初始化：建表 → 迁移 → 专业数据 → 账号 → 业务种子数据 */
export function initDb(): void {
  db.exec(fs.readFileSync(path.join(SCRIPT_DIR, 'schema.sql'), 'utf8'));
  runMigrations(db, now);
  seedMajors();
  /* 老库升级：补备课建课所需字段（幂等，重复启动不报错） */
  const cols = q<{ name: string }>('PRAGMA table_info(courses)').map((c) => c.name);
  if (!cols.includes('lesson_code')) db.exec("ALTER TABLE courses ADD COLUMN lesson_code TEXT NOT NULL DEFAULT ''");
  if ((q1<{ n: number }>('SELECT COUNT(*) n FROM users')?.n ?? 0) === 0) {
    const stmt = db.prepare('INSERT INTO users (username,password_hash,salt,name,role,org,avatar,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
    for (const a of ACCOUNTS) {
      const salt = newSalt();
      stmt.run(a.username, hashPassword(a.pwd, salt), salt, a.name, a.role, a.org, a.avatar, 'active', now());
    }
  }
  if ((q1<{ n: number }>('SELECT COUNT(*) n FROM classes')?.n ?? 0) === 0) {
    db.exec(fs.readFileSync(path.join(SCRIPT_DIR, 'seed.sql'), 'utf8'));
  }
  /* 备课建课演示数据：幂等补充，老库升级后同样具备 6 环节与素材库 */
  if ((q1<{ n: number }>('SELECT COUNT(*) n FROM resources')?.n ?? 0) === 0) {
    const stmt = db.prepare('INSERT INTO resources (name,type,size,file_path,owner_id,owner_name,created_at) VALUES (?,?,?,?,?,?,?)');
    const demo = [
      ['绝缘遮蔽要点微课', '视频', '38.2 MB', '', 1, '张老师'],
      ['配电安规培训课件', 'PPT', 'PPT 32 页', '', 1, '张老师'],
      ['遮蔽顺序3D演示', '其他', '动画 2 分钟', '', 1, '张老师'],
      ['安规判定题库', '题库', '120 题', '', 1, '张老师'],
      ['典型事故案例集', '视频', '视频 18 分', '', 1, '张老师'],
    ];
    for (const d of demo) stmt.run(...d, now());
  }
  if ((q1<{ n: number }>('SELECT COUNT(*) n FROM course_sections')?.n ?? 0) === 0) {
    const cid = q1<{ id: number }>('SELECT id FROM courses ORDER BY id LIMIT 1')?.id;
    if (cid) {
      const stmt = db.prepare('INSERT INTO course_sections (course_id,seq,name,minutes,type,resource_id,created_at) VALUES (?,?,?,?,?,?,?)');
      const secs = [
        [1, '课程导入·事故案例视频', 5, 'PPT讲解', 5],
        [2, '绝缘遮蔽·PPT 讲解', 25, 'PPT讲解', 2],
        [3, '遮蔽顺序·3D 动画', 5, '3D动画', 3],
        [4, '仿真实训·任务 8', 40, '仿真实训', null],
        [5, '随堂测验·5 题', 15, '随堂测验', 4],
        [6, '课后练习·10 题', 10, '课后练习', null],
      ];
      for (const s of secs) stmt.run(cid, ...s, now());
    }
  }
}
