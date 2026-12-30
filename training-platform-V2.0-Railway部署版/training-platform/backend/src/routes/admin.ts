import { Router } from 'express';
import { q, q1, run, audit, now } from '../db.js';
import { auth, roles, scope, inClasses, ok, fail } from '../middleware/auth.js';

export const adminRouter = Router();
adminRouter.use(auth);

/** 查询：审批列表 */
adminRouter.get('/approvals', (req, res) => {
  const rows = q("SELECT * FROM approvals ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC");
  return ok(res, rows);
});

/** 操作：审批通过 / 驳回（驳回理由必填） */
adminRouter.post('/approvals/:id/handle', roles('admin'), (req, res) => {
  const id = Number(req.params.id), { decision, reason } = req.body || {};
  const a = q1<any>('SELECT * FROM approvals WHERE id=?', id);
  if (!a) return fail(res, '审批单不存在', 404);
  if (a.status !== 'pending') return fail(res, '该审批单已处理', 409);
  if (decision !== 'approved' && decision !== 'rejected') return fail(res, 'decision 必须为 approved 或 rejected');
  if (decision === 'rejected' && !String(reason || '').trim()) return fail(res, '驳回理由必填');
  run('UPDATE approvals SET status=?,reason=?,handled_by=?,handled_at=? WHERE id=?',
    decision, String(reason || ''), req.user!.uid, now(), id);
  audit(req.user!.name, 'admin', decision === 'approved' ? '审批通过' : '审批驳回', a.title,
    decision === 'approved' ? '已通知申请人' : `理由：${reason}`);
  return ok(res, { id, status: decision }, decision === 'approved' ? '已通过并通知申请人' : '已驳回并通知申请人');
});

/** 查询 / 操作：全校公告 */
adminRouter.get('/announcements', (_req, res) => ok(res, q('SELECT * FROM announcements ORDER BY id DESC LIMIT 10')));
adminRouter.post('/announcements', roles('admin'), (req, res) => {
  const { content } = req.body || {};
  if (!String(content || '').trim()) return fail(res, '公告内容必填');
  const r = run('INSERT INTO announcements (content,publisher,created_at) VALUES (?,?,?)', content, req.user!.name, now());
  audit(req.user!.name, 'admin', '发布公告', String(content).slice(0, 40), '教师与学员工作台横幅同步可见');
  return ok(res, { id: Number(r.lastInsertRowid) }, '公告已发布');
});

/** 查询：用户与角色（组织与权限） */
adminRouter.get('/users', roles('admin'), (_req, res) =>
  ok(res, q('SELECT id,username,name,role,org,avatar,status,created_at FROM users ORDER BY id')));

/** 查询：流程留痕（管理员全校 / 其他角色限本人） */
adminRouter.get('/audit-logs', (req, res) => {
  const s = scope(req);
  const rows = s.role === 'admin'
    ? q('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100')
    : q('SELECT * FROM audit_logs WHERE actor=? ORDER BY id DESC LIMIT 100', req.user!.name);
  return ok(res, rows);
});

/** 查询：工作台统计（按角色口径，不跨权限取数） */
adminRouter.get('/dashboard', (req, res) => {
  const s = scope(req), cond = inClasses(s, 'class_id');
  const pick = (sql: string, ...p: unknown[]) => q1<{ n: number }>(sql, ...p)?.n ?? 0;
  if (s.role === 'student') {
    const st = q1<{ class_id: number }>('SELECT class_id FROM students WHERE id=?', s.studentId ?? -1);
    const cid = st?.class_id ?? -1;
    return ok(res, {
      role: 'student',
      cards: [
        { label: '我的任务', value: pick('SELECT COUNT(*) n FROM tasks WHERE class_id=?', cid), unit: '项', hint: '本班发布的任务' },
        { label: '已提交', value: pick('SELECT COUNT(*) n FROM submissions WHERE student_id=?', s.studentId ?? -1), unit: '份', hint: '含已批阅与待批阅' },
        { label: '已批阅', value: pick('SELECT COUNT(*) n FROM submissions WHERE student_id=? AND graded=1', s.studentId ?? -1), unit: '份', hint: '成绩已入档' },
        { label: '平均分', value: pick('SELECT CAST(AVG(score) AS INTEGER) n FROM submissions WHERE student_id=? AND graded=1', s.studentId ?? -1), unit: '分', hint: '仅统计已批阅' },
      ],
    });
  }
  if (s.role === 'teacher') {
    return ok(res, {
      role: 'teacher',
      cards: [
        { label: '所带班级', value: s.classIds.length, unit: '个', hint: '按 head_teacher_id 口径' },
        { label: '学员', value: pick(`SELECT COUNT(*) n FROM students WHERE ${cond.sql}`, ...cond.params), unit: '人', hint: '本人所带班级' },
        { label: '课程', value: pick(`SELECT COUNT(*) n FROM courses WHERE ${cond.sql}`, ...cond.params), unit: '门', hint: '含已发布' },
        { label: '待批阅', value: pick(`SELECT COUNT(*) n FROM submissions s JOIN tasks t ON t.id=s.task_id WHERE s.graded=0 AND ${inClasses(s, 't.class_id').sql}`, ...inClasses(s, 't.class_id').params), unit: '份', hint: '实时队列' },
      ],
    });
  }
  return ok(res, {
    role: 'admin',
    cards: [
      { label: '全校班级', value: pick('SELECT COUNT(*) n FROM classes'), unit: '个', hint: '全部教研室' },
      { label: '全校学员', value: pick('SELECT COUNT(*) n FROM students'), unit: '人', hint: '在册名单' },
      { label: '待审批', value: pick("SELECT COUNT(*) n FROM approvals WHERE status='pending'"), unit: '项', hint: '审批中心' },
      { label: '平均完成度', value: pick('SELECT CAST(AVG(progress) AS INTEGER) n FROM students'), unit: '%', hint: '学员进度均值' },
    ],
  });
});
