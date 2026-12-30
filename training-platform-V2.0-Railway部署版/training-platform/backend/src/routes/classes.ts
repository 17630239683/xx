import { Router } from 'express';
import { q, q1, run, audit, now } from '../db.js';
import { auth, roles, scope, inClasses, ok, fail } from '../middleware/auth.js';

export const classRouter = Router();
classRouter.use(auth);

const CLASS_SQL = `SELECT c.*, u.name head_name,
  (SELECT COUNT(*) FROM students s WHERE s.class_id=c.id) student_count
  FROM classes c JOIN users u ON u.id=c.head_teacher_id`;

/** 查询：班级列表（按数据范围过滤） */
classRouter.get('/classes', (req, res) => {
  const s = scope(req);
  const cond = inClasses(s, 'c.id');
  const rows = q(`${CLASS_SQL} WHERE ${cond.sql} ORDER BY c.id`, ...cond.params);
  return ok(res, rows);
});

/** 操作：新建班级（教师只能建在自己名下） */
classRouter.post('/classes', roles('teacher', 'admin'), (req, res) => {
  const { name, major, head_teacher_id } = req.body || {};
  if (!name) return fail(res, '班级名称必填');
  if (q1('SELECT id FROM classes WHERE name=?', name)) return fail(res, '班级名称已存在');
  const hid = req.user!.role === 'teacher' ? req.user!.uid : Number(head_teacher_id || req.user!.uid);
  const r = run('INSERT INTO classes (name,major,head_teacher_id,created_at) VALUES (?,?,?,?)', name, major || '', hid, now());
  audit(req.user!.name, req.user!.role, '新建班级', String(name), `id=${r.lastInsertRowid}`);
  return ok(res, { id: Number(r.lastInsertRowid), name, major: major || '', head_teacher_id: hid }, '班级已创建');
});

classRouter.put('/classes/:id', roles('teacher', 'admin'), (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const c = q1<any>('SELECT * FROM classes WHERE id=?', id);
  if (!c) return fail(res, '班级不存在', 404);
  if (s.role === 'teacher' && c.head_teacher_id !== s.uid) return fail(res, '只能修改本人所带班级', 403);
  const { name, major } = req.body || {};
  run('UPDATE classes SET name=?, major=? WHERE id=?', name || c.name, major ?? c.major, id);
  audit(req.user!.name, s.role, '编辑班级', name || c.name, `id=${id}`);
  return ok(res, { id }, '班级已更新');
});

classRouter.delete('/classes/:id', roles('teacher', 'admin'), (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const c = q1<any>('SELECT * FROM classes WHERE id=?', id);
  if (!c) return fail(res, '班级不存在', 404);
  if (s.role === 'teacher' && c.head_teacher_id !== s.uid) return fail(res, '只能删除本人所带班级', 403);
  const n = q1<{ n: number }>('SELECT COUNT(*) n FROM students WHERE class_id=?', id)?.n ?? 0;
  if (n) return fail(res, `班级下仍有 ${n} 名学员，请先移除学员`, 409);
  run('DELETE FROM classes WHERE id=?', id);
  audit(req.user!.name, s.role, '删除班级', c.name, `id=${id}`);
  return ok(res, { id }, '班级已删除');
});

/** 查询：学员名单（分页 / 搜索 / 状态筛选，权限内数据） */
classRouter.get('/students', (req, res) => {
  const s = scope(req);
  const { class_id, status, q: keyword, page = '1', size = '10' } = req.query as Record<string, string>;
  const where: string[] = [], params: unknown[] = [];
  const cond = inClasses(s, 'st.class_id');
  where.push(cond.sql); params.push(...cond.params);
  if (s.role === 'student') { where.push('st.id=?'); params.push(s.studentId ?? -1); }
  if (class_id) { where.push('st.class_id=?'); params.push(Number(class_id)); }
  if (status && status !== '全部') { where.push('st.status=?'); params.push(status); }
  if (keyword) { where.push('(st.name LIKE ? OR st.no LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`); }
  const w = where.join(' AND ');
  const total = q1<{ n: number }>(`SELECT COUNT(*) n FROM students st WHERE ${w}`, ...params)?.n ?? 0;
  const p = Math.max(1, Number(page)), sz = Math.min(100, Math.max(1, Number(size)));
  const rows = q(`SELECT st.*, c.name class_name FROM students st JOIN classes c ON c.id=st.class_id
    WHERE ${w} ORDER BY st.id LIMIT ? OFFSET ?`, ...params, sz, (p - 1) * sz);
  return ok(res, { list: rows, total, page: p, size: sz });
});

classRouter.post('/students', roles('teacher', 'admin'), (req, res) => {
  const { no, name, class_id, direction } = req.body || {};
  if (!no || !name || !class_id) return fail(res, '学号、姓名、班级为必填项');
  if (q1('SELECT id FROM students WHERE no=?', no)) return fail(res, '学号已存在');
  const s = scope(req);
  if (s.role === 'teacher' && !s.classIds.includes(Number(class_id))) return fail(res, '不能向非本人所带班级添加学员', 403);
  const r = run('INSERT INTO students (no,name,class_id,user_id,direction,progress,status,last_study,created_at) VALUES (?,?,?,?,?,0,?,?,?)',
    no, name, Number(class_id), null, direction || '配网作业', '未开始', '—', now());
  audit(req.user!.name, s.role, '新增学员', `${name}（${no}）`, `class_id=${class_id}`);
  return ok(res, { id: Number(r.lastInsertRowid) }, '学员已添加');
});

classRouter.put('/students/:id', roles('teacher', 'admin'), (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const st = q1<any>('SELECT * FROM students WHERE id=?', id);
  if (!st) return fail(res, '学员不存在', 404);
  if (s.role === 'teacher' && !s.classIds.includes(st.class_id)) return fail(res, '只能编辑本人所带班级学员', 403);
  const { name, direction, progress, status } = req.body || {};
  run('UPDATE students SET name=?,direction=?,progress=?,status=? WHERE id=?',
    name ?? st.name, direction ?? st.direction, progress ?? st.progress, status ?? st.status, id);
  audit(req.user!.name, s.role, '编辑学员', name ?? st.name, `id=${id}`);
  return ok(res, { id }, '学员信息已更新');
});

classRouter.delete('/students/:id', roles('teacher', 'admin'), (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const st = q1<any>('SELECT * FROM students WHERE id=?', id);
  if (!st) return fail(res, '学员不存在', 404);
  if (s.role === 'teacher' && !s.classIds.includes(st.class_id)) return fail(res, '只能移除本人所带班级学员', 403);
  run('DELETE FROM students WHERE id=?', id);
  audit(req.user!.name, s.role, '移除学员', st.name, `id=${id} · 历史成绩随级联删除`);
  return ok(res, { id }, '学员已移除');
});

/** 查询：一人一档（成绩、任务、留痕同源） */
classRouter.get('/students/:id/profile', (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  if (s.role === 'student' && id !== s.studentId) return fail(res, '只能查看本人档案', 403);
  const st = q1<any>('SELECT st.*, c.name class_name FROM students st JOIN classes c ON c.id=st.class_id WHERE st.id=?', id);
  if (!st) return fail(res, '学员不存在', 404);
  if (s.role === 'teacher' && !s.classIds.includes(st.class_id)) return fail(res, '只能查看本人所带班级档案', 403);
  const grades = q(`SELECT s.*, t.title task_title, t.type FROM submissions s JOIN tasks t ON t.id=s.task_id
    WHERE s.student_id=? AND s.graded=1 ORDER BY s.graded_at DESC`, id);
  const logs = q(`SELECT ts,actor,action,target,result FROM audit_logs WHERE target LIKE ? ORDER BY id DESC LIMIT 20`, `%${st.name}%`);
  audit(req.user!.name, s.role, '查看档案', st.name, `id=${id}`);
  return ok(res, { student: st, grades, logs });
});
