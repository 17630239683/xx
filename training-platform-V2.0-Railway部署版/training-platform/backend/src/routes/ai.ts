import { Router } from 'express';
import { auth, roles, ok, fail } from '../middleware/auth.js';
import { audit, now, q, q1, run } from '../db.js';
import { modelRegistry } from '../modules/ai/model-registry.js';

export const aiRouter = Router();
aiRouter.use(auth);

aiRouter.get('/models', roles('teacher', 'admin'), (_req, res) => ok(res, modelRegistry.list().map(({ code, provider, model, enabled, isDefault, capabilities }) => ({ code, provider, model, enabled, isDefault, capabilities }))));

aiRouter.post('/lesson/generate', roles('teacher', 'admin'), async (req, res) => {
  const { topic, major_code, duration_minutes, course_id, model: modelCode, requirements } = req.body || {};
  if (!topic || typeof topic !== 'string' || topic.trim().length < 2) return fail(res, '请填写具体课程主题');
  const duration = Math.min(480, Math.max(10, Number(duration_minutes) || 90));
  const major = major_code ? q1<{ code: string; name: string }>('SELECT code,name FROM majors WHERE code=? AND status=?', String(major_code), 'active') : undefined;
  if (major_code && !major) return fail(res, '所选专业不存在或已停用');
  if (course_id) {
    const course = q1<{ id: number; teacher_id: number }>('SELECT id,teacher_id FROM courses WHERE id=?', Number(course_id));
    if (!course || (req.user!.role === 'teacher' && course.teacher_id !== req.user!.uid)) return fail(res, '课程不存在或无权操作', 403);
  }

  let provider;
  try { provider = modelRegistry.get(typeof modelCode === 'string' ? modelCode : undefined); }
  catch (e: any) { return fail(res, e.message, 503); }

  const input = { topic: topic.trim(), major_code: major?.code || '', major_name: major?.name || '', duration_minutes: duration, course_id: course_id ? Number(course_id) : null, requirements: String(requirements || '').slice(0, 3000) };
  const createdAt = now();
  const task = run(`INSERT INTO ai_tasks(task_type,user_id,status,input_json,model_code,created_at)
    VALUES(?,?,?,?,?,?)`, 'lesson_generate', req.user!.uid, 'running', JSON.stringify(input), provider.descriptor.code, createdAt);
  const taskId = Number(task.lastInsertRowid);
  try {
    const result = await provider.chat({
      model: provider.descriptor.model,
      temperature: 0.25,
      maxTokens: 5000,
      messages: [
        { role: 'system', content: '你是电力职业院校资深教研员。请用中文输出严谨、可编辑的教学设计。不要编造规程条款或标准编号；涉及安全操作时提示以学校现行有效规程和教师审核为准。必须只输出合法 JSON，不要 Markdown 代码围栏。JSON结构：{"title":"","major":"","duration_minutes":90,"objectives":[""],"key_points":[""],"difficult_points":[""],"sections":[{"name":"","minutes":10,"teaching_method":"","teacher_actions":"","student_actions":"","resources":[]}],"practice":{"name":"","objectives":[""],"steps":[""],"safety_notes":[""]},"quiz":[{"question":"","options":[""],"answer":"","explanation":""}],"homework":[""]}。时间分配总和应等于课时分钟数。' },
        { role: 'user', content: `请生成教学设计。专业：${input.major_name || '电力职业教育'}；主题：${input.topic}；课时：${duration}分钟；补充要求：${input.requirements || '兼顾理论讲解、案例分析、实训任务和课堂测验。'}` },
      ],
    });
    const cleaned = result.content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    let lesson: unknown;
    try { lesson = JSON.parse(cleaned); } catch { lesson = { title: input.topic, raw_content: result.content, parse_warning: '模型输出不是标准 JSON，可在编辑器中整理' }; }
    run('UPDATE ai_tasks SET status=?,result_json=?,completed_at=? WHERE id=?', 'completed', JSON.stringify(lesson), now(), taskId);
    audit(req.user!.name, req.user!.role, 'AI生成教案', input.topic, `task_id=${taskId}; model=${provider.descriptor.code}`);
    return ok(res, { task_id: taskId, status: 'completed', model: provider.descriptor.code, lesson }, '教案生成完成，请教师审核后保存或发布');
  } catch (e: any) {
    run('UPDATE ai_tasks SET status=?,error_message=?,completed_at=? WHERE id=?', 'failed', String(e?.message || '模型调用失败').slice(0, 1000), now(), taskId);
    audit(req.user!.name, req.user!.role, 'AI生成教案失败', input.topic, `task_id=${taskId}; ${String(e?.message || '')}`);
    return fail(res, `AI 生成失败：${e?.message || '模型服务异常'}`, 502);
  }
});

aiRouter.get('/tasks/:id', roles('teacher', 'admin'), (req, res) => {
  const task = q1<any>('SELECT * FROM ai_tasks WHERE id=?', Number(req.params.id));
  if (!task || (req.user!.role === 'teacher' && task.user_id !== req.user!.uid)) return fail(res, '任务不存在或无权查看', 404);
  return ok(res, { ...task, input: JSON.parse(task.input_json || '{}'), result: task.result_json ? JSON.parse(task.result_json) : null });
});


aiRouter.post('/lesson/drafts', roles('teacher', 'admin'), (req, res) => {
  const { title, major_code, course_id, content } = req.body || {};
  if (!title || !content || typeof content !== 'object') return fail(res, '教案标题和结构化内容必填');
  const major = major_code ? q1<{ id: number }>('SELECT id FROM majors WHERE code=?', String(major_code)) : undefined;
  if (major_code && !major) return fail(res, '专业不存在');
  if (course_id) {
    const course = q1<{ id: number; teacher_id: number }>('SELECT id,teacher_id FROM courses WHERE id=?', Number(course_id));
    if (!course || (req.user!.role === 'teacher' && course.teacher_id !== req.user!.uid)) return fail(res, '课程不存在或无权操作', 403);
  }
  const version = q1<{ n: number }>('SELECT COALESCE(MAX(version_no),0)+1 n FROM lesson_versions WHERE title=? AND created_by=?', String(title), req.user!.uid)?.n ?? 1;
  const r = run(`INSERT INTO lesson_versions(course_id,major_id,title,version_no,status,content_json,created_by,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?)`, course_id ? Number(course_id) : null, major?.id ?? null, String(title).slice(0,200), version, 'draft', JSON.stringify(content), req.user!.uid, now(), now());
  audit(req.user!.name, req.user!.role, '保存AI教案草稿', String(title), `lesson_version_id=${r.lastInsertRowid}`);
  return ok(res, { id: Number(r.lastInsertRowid), version_no: version, status: 'draft' }, '教案草稿已保存');
});

aiRouter.get('/lesson/drafts', roles('teacher', 'admin'), (req, res) => {
  const rows = req.user!.role === 'admin'
    ? q('SELECT id,title,version_no,status,created_at,updated_at FROM lesson_versions ORDER BY id DESC LIMIT 100')
    : q('SELECT id,title,version_no,status,created_at,updated_at FROM lesson_versions WHERE created_by=? ORDER BY id DESC LIMIT 100', req.user!.uid);
  return ok(res, rows);
});
