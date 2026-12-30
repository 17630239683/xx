/* 备课建课与资源库：资源上传 CRUD、课程 6 环节 CRUD、AI 一键组课、发布到班级
   对象范围：授课教师 / 管理员可写；教师限本人课程与本人上传素材；学员不开放。
   动作统一「查询—操作—结果」：结果写 audit_logs，前端 toast 反馈并刷新列表。 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { q, q1, run, audit, now } from '../db.js';
import { auth, roles, scope, ok, fail } from '../middleware/auth.js';

export const builderRouter = Router();
builderRouter.use(auth);

const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const TYPES = ['PPT', '文档', '视频', '图片', '题库', '其他'];
const SECTION_TYPES = ['PPT讲解', '3D动画', '仿真实训', '随堂测验', '课后练习', '微课'];
const WRITABLE = roles('teacher', 'admin');

/** 课程归属校验：教师限本人课程，管理员全校 */
function ownsCourse(req: any, id: number): boolean {
  const s = scope(req);
  const c = q1<{ teacher_id: number }>('SELECT teacher_id FROM courses WHERE id=?', id);
  if (!c) return false;
  return s.role === 'admin' || c.teacher_id === s.uid;
}

/* ---------------- 资源库 ---------------- */

/** 查询：素材列表（教师限本人上传，管理员全校） */
builderRouter.get('/resources', (req, res) => {
  const s = scope(req);
  if (s.role === 'student') return fail(res, '学员端不开放素材库', 403);
  const cond = s.role === 'admin' ? '1=1' : 'r.owner_id=?';
  const rows = q(`SELECT r.*, (SELECT COUNT(*) FROM course_sections cs WHERE cs.resource_id=r.id) bind_count
    FROM resources r WHERE ${cond} ORDER BY r.id DESC`, ...(s.role === 'admin' ? [] : [s.uid]));
  return ok(res, rows);
});

/** 操作：上传新素材（base64 内容，落 data/uploads，演示环境单文件上限 15MB） */
builderRouter.post('/resources', WRITABLE, (req, res) => {
  const { name, type, content, size } = req.body || {};
  if (!name || !content) return fail(res, '素材名称与文件内容必填');
  if (TYPES.includes(type) === false) return fail(res, '素材类型不在允许范围');
  if (typeof content !== 'string' || !content.includes(',')) return fail(res, '文件内容格式不正确');
  const b64 = content.slice(content.indexOf(',') + 1);
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length) return fail(res, '文件内容为空');
  if (buf.length > 15 * 1024 * 1024) return fail(res, '单文件不得超过 15MB');
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '_').slice(-60);
  const file = `${Date.now()}-${randomBytes(4).toString('hex')}-${safe}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
  const r = run('INSERT INTO resources (name,type,size,file_path,owner_id,owner_name,created_at) VALUES (?,?,?,?,?,?,?)',
    String(name), type, size || `${(buf.length / 1024 / 1024).toFixed(1)} MB`, file, req.user!.uid, req.user!.name, now());
  audit(req.user!.name, scope(req).role, '上传素材', String(name), `resource_id=${r.lastInsertRowid} · ${type} · 素材库可见`);
  return ok(res, { id: Number(r.lastInsertRowid), url: `/api/resources/file/${r.lastInsertRowid}` }, '素材已上传，可在备课环节绑定');
});

/** 查询：素材文件（走 /api 前缀，开发模式 Vite 代理同样可用） */
builderRouter.get('/resources/file/:id', (req, res) => {
  const s = scope(req);
  if (s.role === 'student') return fail(res, '无权访问', 403);
  const r = q1<{ file_path: string; owner_id: number; name: string }>('SELECT * FROM resources WHERE id=?', Number(req.params.id));
  if (!r) return fail(res, '素材不存在', 404);
  if (s.role !== 'admin' && r.owner_id !== s.uid) return fail(res, '无权访问他人素材', 403);
  const p = path.join(UPLOAD_DIR, r.file_path);
  if (!r.file_path || !fs.existsSync(p)) return fail(res, '文件未落盘（演示素材无实体文件）', 404);
  res.download(p, r.name);
});

/** 操作：删除素材（已绑定环节时先拒绝，保证引用完整） */
builderRouter.delete('/resources/:id', WRITABLE, (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const r = q1<{ name: string; owner_id: number; file_path: string }>('SELECT * FROM resources WHERE id=?', id);
  if (!r) return fail(res, '素材不存在', 404);
  if (s.role !== 'admin' && r.owner_id !== s.uid) return fail(res, '只能删除本人上传的素材', 403);
  const n = q1<{ n: number }>('SELECT COUNT(*) n FROM course_sections WHERE resource_id=?', id)?.n ?? 0;
  if (n) return fail(res, `该素材已绑定 ${n} 个环节，请先解除绑定`, 409);
  run('DELETE FROM resources WHERE id=?', id);
  if (r.file_path && fs.existsSync(path.join(UPLOAD_DIR, r.file_path))) fs.unlinkSync(path.join(UPLOAD_DIR, r.file_path));
  audit(req.user!.name, s.role, '删除素材', r.name, `resource_id=${id} · 已从素材库移除`);
  return ok(res, { id }, '素材已删除');
});

/* ---------------- 课程环节 ---------------- */

/** 查询：课程结构（按 seq 排序，带绑定素材名称） */
builderRouter.get('/sections', (req, res) => {
  const s = scope(req);
  if (s.role === 'student') return fail(res, '学员端不开放备课', 403);
  const cid = Number(req.query.course_id || 0);
  if (!cid || !ownsCourse(req, cid)) return fail(res, '课程不存在或无权查看', 403);
  const rows = q(`SELECT cs.*, r.name resource_name, r.type resource_type FROM course_sections cs
    LEFT JOIN resources r ON r.id=cs.resource_id WHERE cs.course_id=? ORDER BY cs.seq`, cid);
  return ok(res, rows);
});

/** 操作：新增环节 */
builderRouter.post('/sections', WRITABLE, (req, res) => {
  const { course_id, name, minutes, type, resource_id } = req.body || {};
  const cid = Number(course_id);
  if (!cid || !ownsCourse(req, cid)) return fail(res, '课程不存在或无权编辑', 403);
  if (!name) return fail(res, '环节名称必填');
  const seq = (q1<{ n: number }>('SELECT COALESCE(MAX(seq),0)+1 n FROM course_sections WHERE course_id=?', cid)?.n ?? 1);
  const r = run('INSERT INTO course_sections (course_id,seq,name,minutes,type,resource_id,created_at) VALUES (?,?,?,?,?,?,?)',
    cid, seq, String(name), Number(minutes) || 10, SECTION_TYPES.includes(type) ? type : 'PPT讲解', resource_id || null, now());
  audit(req.user!.name, scope(req).role, '新增环节', String(name), `course_id=${cid} · 第 ${seq} 环节`);
  return ok(res, { id: Number(r.lastInsertRowid), seq }, '环节已新增');
});

/** 操作：更新环节（名称/时长/类型/绑定素材） */
builderRouter.put('/sections/:id', WRITABLE, (req, res) => {
  const id = Number(req.params.id);
  const sec = q1<{ course_id: number; name: string }>('SELECT * FROM course_sections WHERE id=?', id);
  if (!sec || !ownsCourse(req, sec.course_id)) return fail(res, '环节不存在或无权编辑', 403);
  const { name, minutes, type, resource_id } = req.body || {};
  run('UPDATE course_sections SET name=?,minutes=?,type=?,resource_id=? WHERE id=?',
    name || sec.name, Number(minutes) || 10, SECTION_TYPES.includes(type) ? type : 'PPT讲解', resource_id || null, id);
  audit(req.user!.name, scope(req).role, '配置环节', name || sec.name, `section_id=${id} · ${resource_id ? '已绑定素材 ' + resource_id : '未绑定素材'}`);
  return ok(res, { id }, '环节配置已保存');
});

/** 操作：上移 / 下移（交换 seq，保持环节顺序连续） */
builderRouter.put('/sections/:id/move', WRITABLE, (req, res) => {
  const id = Number(req.params.id), dir = String(req.body?.dir || '');
  const sec = q1<{ course_id: number; seq: number; name: string }>('SELECT * FROM course_sections WHERE id=?', id);
  if (!sec || !ownsCourse(req, sec.course_id)) return fail(res, '环节不存在或无权编辑', 403);
  const target = q1<{ id: number; seq: number }>('SELECT id,seq FROM course_sections WHERE course_id=? AND seq=?',
    sec.course_id, sec.seq + (dir === 'up' ? -1 : 1));
  if (!target) return fail(res, dir === 'up' ? '已是第一个环节' : '已是最后一个环节');
  run('UPDATE course_sections SET seq=? WHERE id=?', target.seq, id);
  run('UPDATE course_sections SET seq=? WHERE id=?', sec.seq, target.id);
  audit(req.user!.name, scope(req).role, '调整环节顺序', sec.name, `section_id=${id} · ${dir === 'up' ? '上移' : '下移'}`);
  return ok(res, { id }, '顺序已调整');
});

/** 操作：删除环节（对称 CRUD） */
builderRouter.delete('/sections/:id', WRITABLE, (req, res) => {
  const id = Number(req.params.id);
  const sec = q1<{ course_id: number; name: string; seq: number }>('SELECT * FROM course_sections WHERE id=?', id);
  if (!sec || !ownsCourse(req, sec.course_id)) return fail(res, '环节不存在或无权编辑', 403);
  run('DELETE FROM course_sections WHERE id=?', id);
  const rest = q<{ id: number }>('SELECT id FROM course_sections WHERE course_id=? ORDER BY seq', sec.course_id);
  rest.forEach((r, i) => run('UPDATE course_sections SET seq=? WHERE id=?', i + 1, r.id));
  audit(req.user!.name, scope(req).role, '删除环节', sec.name, `course_id=${sec.course_id} · 结构重排为 ${rest.length} 环节`);
  return ok(res, { id }, '环节已删除');
});

/** 操作：AI 一键组课（内置标准模板；生产需接入大模型，需核实） */
const AI_TEMPLATE = [
  ['课程导入·事故案例视频', 5, '微课', null],
  ['要点精讲·PPT 讲解', 25, 'PPT讲解', null],
  ['操作顺序·3D 动画', 5, '3D动画', null],
  ['仿真实训·任务演练', 40, '仿真实训', null],
  ['随堂测验·5 题', 10, '随堂测验', null],
  ['课后练习·10 题', 10, '课后练习', null],
];
builderRouter.post('/sections/compose', WRITABLE, (req, res) => {
  const cid = Number(req.body?.course_id);
  if (!cid || !ownsCourse(req, cid)) return fail(res, '课程不存在或无权编辑', 403);
  run('DELETE FROM course_sections WHERE course_id=?', cid);
  const stmt = 'INSERT INTO course_sections (course_id,seq,name,minutes,type,resource_id,created_at) VALUES (?,?,?,?,?,?,?)';
  AI_TEMPLATE.forEach((t, i) => run(stmt, cid, i + 1, ...t, now()));
  const minutes = AI_TEMPLATE.reduce((a, t) => a + (t[1] as number), 0);
  audit(req.user!.name, scope(req).role, 'AI 一键组课', `course_id=${cid}`, `标准模板 ${AI_TEMPLATE.length} 环节 / ${minutes} 分钟（演示逻辑）`);
  return ok(res, { count: AI_TEMPLATE.length, minutes }, `已按标准模板生成 ${AI_TEMPLATE.length} 环节，合计 ${minutes} 分钟`);
});

/** 操作：发布到班级（生成授课码，三段式结果回传） */
builderRouter.post('/courses/:id/publish', WRITABLE, (req, res) => {
  const id = Number(req.params.id);
  const c = q1<{ name: string; class_id: number; teacher_id: number }>('SELECT * FROM courses WHERE id=?', id);
  if (!c || !ownsCourse(req, id)) return fail(res, '课程不存在或无权发布', 403);
  const n = q1<{ n: number }>('SELECT COUNT(*) n FROM course_sections WHERE course_id=?', id)?.n ?? 0;
  if (!n) return fail(res, '课程尚无环节，请先配置课程结构');
  const code = randomBytes(3).toString('hex').toUpperCase();
  run("UPDATE courses SET status='进行中',lesson_code=? WHERE id=?", code, id);
  const todo = q1<{ n: number }>('SELECT COUNT(*) n FROM students WHERE class_id=?', c.class_id)?.n ?? 0;
  audit(req.user!.name, scope(req).role, '发布到班级', c.name, `lesson_code=${code} · ${n} 环节 · 覆盖 ${todo} 名学员`);
  return ok(res, { id, code, sections: n, students: todo }, `已发布到班级：授课码 ${code}，覆盖 ${todo} 名学员`);
});
