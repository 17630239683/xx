import { Router } from 'express';
import { auth, roles, ok, fail } from '../middleware/auth.js';
import { q, q1, run, now, audit } from '../db.js';
export const platformRouter = Router();
platformRouter.use(auth);
platformRouter.get('/majors', (_req, res) => ok(res, q('SELECT id,code,name,description,status,sort_order FROM majors WHERE status=\'active\' ORDER BY sort_order')));
platformRouter.post('/majors', roles('admin'), (req, res) => {
  const { code, name, description = '' } = req.body || {};
  if (!code || !name) return fail(res, '专业编码和名称必填');
  try {
    const result = run('INSERT INTO majors(code,name,description,created_at) VALUES(?,?,?,?)', String(code).trim().toUpperCase(), String(name).trim(), String(description), now());
    audit(req.user!.name, req.user!.role, '新增专业', String(name), `major_id=${result.lastInsertRowid}`);
    return ok(res, { id: Number(result.lastInsertRowid) }, '专业已创建');
  } catch { return fail(res, '专业编码已存在或数据不合法', 409); }
});
