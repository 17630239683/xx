import { Router } from 'express';
import { q, q1, run, audit, now } from '../db.js';
import { auth, roles, scope, inClasses, ok, fail } from '../middleware/auth.js';

export const teachingRouter = Router();
teachingRouter.use(auth);

/** 查询：课程列表 */
teachingRouter.get('/courses', (req, res) => {
  const s = scope(req), cond = inClasses(s, 'c.class_id');
  const rows = q(`SELECT c.*, cl.name class_name, u.name teacher_name,
    (SELECT COUNT(*) FROM tasks t WHERE t.course_id=c.id) task_count
    FROM courses c JOIN classes cl ON cl.id=c.class_id JOIN users u ON u.id=c.teacher_id
    WHERE ${cond.sql} ORDER BY c.id`, ...cond.params);
  return ok(res, rows);
});

/** 操作：发布课程 */
teachingRouter.post('/courses', roles('teacher', 'admin'), (req, res) => {
  const { name, category, class_id, due_at } = req.body || {};
  if (!name || !class_id) return fail(res, '课程名称与所属班级必填');
  const s = scope(req);
  if (s.role === 'teacher' && !s.classIds.includes(Number(class_id))) return fail(res, '只能向本人所带班级发布课程', 403);
  const r = run('INSERT INTO courses (name,category,teacher_id,class_id,status,due_at,created_at) VALUES (?,?,?,?,?,?,?)',
    name, category || '配网运检', s.uid, Number(class_id), '进行中', due_at || '', now());
  audit(req.user!.name, s.role, '发布课程', String(name), `class_id=${class_id} · 学员端可见`);
  return ok(res, { id: Number(r.lastInsertRowid) }, '课程已发布');
});

/** 查询：任务列表（教师限本班、学员限本班、管理员全校） */
teachingRouter.get('/tasks', (req, res) => {
  const s = scope(req);
  let cond = inClasses(s, 't.class_id');
  if (s.role === 'student') {
    const st = q1<{ class_id: number }>('SELECT class_id FROM students WHERE id=?', s.studentId ?? -1);
    cond = st ? { sql: 't.class_id=?', params: [st.class_id] } : { sql: '1=0', params: [] };
  }
  const rows = q(`SELECT t.*, c.name class_name, co.name course_name,
    (SELECT COUNT(*) FROM submissions s WHERE s.task_id=t.id) submit_count
    FROM tasks t JOIN classes c ON c.id=t.class_id LEFT JOIN courses co ON co.id=t.course_id
    WHERE ${cond.sql} ORDER BY t.id`, ...cond.params);
  return ok(res, rows);
});

/** 操作：发布教学任务（生成学员端待办） */
teachingRouter.post('/tasks', roles('teacher', 'admin'), (req, res) => {
  const { title, type, class_id, course_id, due_at } = req.body || {};
  if (!title || !class_id) return fail(res, '任务标题与对象班级必填');
  const s = scope(req);
  if (s.role === 'teacher' && !s.classIds.includes(Number(class_id))) return fail(res, '只能向本人所带班级布置任务', 403);
  const n = q1<{ n: number }>('SELECT COUNT(*) n FROM students WHERE class_id=?', Number(class_id))?.n ?? 0;
  const r = run('INSERT INTO tasks (course_id,title,type,class_id,due_at,status,created_at) VALUES (?,?,?,?,?,?,?)',
    course_id || null, title, type || '学习任务', Number(class_id), due_at || '', '进行中', now());
  audit(req.user!.name, s.role, '发布任务', String(title), `class_id=${class_id} · 生成 ${n} 条学员待办`);
  return ok(res, { id: Number(r.lastInsertRowid), todo: n }, `任务已发布，生成 ${n} 条学员待办`);
});

/** 查询：学员我的任务（带本人提交状态） */
teachingRouter.get('/my-tasks', roles('student'), (req, res) => {
  const s = scope(req);
  const st = q1<{ class_id: number }>('SELECT class_id FROM students WHERE id=?', s.studentId ?? -1);
  if (!st) return ok(res, []);
  const rows = q(`SELECT t.*, c.name class_name,
    (SELECT s.id FROM submissions s WHERE s.task_id=t.id AND s.student_id=?) sub_id,
    (SELECT s.graded FROM submissions s WHERE s.task_id=t.id AND s.student_id=?) graded,
    (SELECT s.score FROM submissions s WHERE s.task_id=t.id AND s.student_id=?) score
    FROM tasks t JOIN classes c ON c.id=t.class_id WHERE t.class_id=? ORDER BY t.id`,
    s.studentId, s.studentId, s.studentId, st.class_id);
  return ok(res, rows);
});

/** 查询：提交列表（批阅工作台 / 成绩册） */
teachingRouter.get('/submissions', (req, res) => {
  const s = scope(req);
  let cond = inClasses(s, 't.class_id');
  if (s.role === 'student') cond = { sql: 's.student_id=?', params: [s.studentId ?? -1] };
  const status = String(req.query.status || '');
  const extra = status === 'pending' ? ' AND s.graded=0' : status === 'graded' ? ' AND s.graded=1' : '';
  const rows = q(`SELECT s.*, st.name student_name, st.no student_no, c.name class_name, t.title task_title, t.type task_type
    FROM submissions s JOIN students st ON st.id=s.student_id JOIN tasks t ON t.id=s.task_id
    JOIN classes c ON c.id=t.class_id WHERE ${cond.sql}${extra} ORDER BY s.id`, ...cond.params);
  return ok(res, rows);
});

/** 操作：学员提交任务 */
teachingRouter.post('/submissions', roles('student'), (req, res) => {
  const s = scope(req), { task_id, content } = req.body || {};
  if (!task_id || !content) return fail(res, '任务与提交内容必填');
  if (!s.studentId) return fail(res, '当前账号未绑定学员档案', 403);
  const t = q1<any>('SELECT * FROM tasks WHERE id=?', Number(task_id));
  if (!t) return fail(res, '任务不存在', 404);
  const st = q1<{ class_id: number }>('SELECT class_id FROM students WHERE id=?', s.studentId);
  if (st?.class_id !== t.class_id) return fail(res, '该任务不属于你所在班级', 403);
  if (q1('SELECT id FROM submissions WHERE task_id=? AND student_id=?', Number(task_id), s.studentId)) return fail(res, '该任务已提交，不可重复提交', 409);
  const r = run('INSERT INTO submissions (task_id,student_id,content,graded,redline,submitted_at) VALUES (?,?,?,0,0,?)',
    Number(task_id), s.studentId, content, now());
  audit(req.user!.name, s.role, '提交任务', t.title, `submission_id=${r.lastInsertRowid} · 进入批阅队列`);
  return ok(res, { id: Number(r.lastInsertRowid) }, '提交成功，已进入批阅队列');
});

/** 操作：批阅评分（四维加权，红线一票否决） */
teachingRouter.put('/submissions/:id/grade', roles('teacher', 'admin'), (req, res) => {
  const id = Number(req.params.id), s = scope(req);
  const sub = q1<any>(`SELECT s.*, t.class_id, t.title, st.name student_name FROM submissions s
    JOIN tasks t ON t.id=s.task_id JOIN students st ON st.id=s.student_id WHERE s.id=?`, id);
  if (!sub) return fail(res, '提交记录不存在', 404);
  if (s.role === 'teacher' && !s.classIds.includes(sub.class_id)) return fail(res, '只能批阅本人所带班级', 403);
  const { dims, redline } = req.body || {};
  let score = 0;
  if (Array.isArray(dims) && dims.length === 4) {
    const w = [0.30, 0.25, 0.25, 0.20];
    score = Math.round(dims.reduce((a: number, v: number, i: number) => a + Number(v) * w[i], 0));
  }
  if (redline) score = 0;
  run('UPDATE submissions SET score=?,dims=?,graded=1,redline=?,graded_at=?,graded_by=? WHERE id=?',
    score, JSON.stringify(dims || []), redline ? 1 : 0, now(), s.uid, id);
  audit(req.user!.name, s.role, redline ? '标记红线' : '提交批阅', sub.student_name,
    `${sub.title} · ${redline ? '一票否决 0 分' : score + ' 分'} · 成绩写入一人一档`);
  return ok(res, { id, score, redline: !!redline }, redline ? '已标记红线：本次不通过' : `批阅完成：${score} 分，成绩已入档`);
});
