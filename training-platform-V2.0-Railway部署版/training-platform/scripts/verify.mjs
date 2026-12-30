/* 交付自检：源码结构 + 编译产物 + 真实 API 冒烟（登录 / RBAC / 数据范围 / CRUD / 校验） */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.API_BASE || 'http://127.0.0.1:3001';
const rows = [];
let failed = 0;
function check(name, fn) {
  return Promise.resolve().then(fn).then(
    (d) => rows.push(['通过', name, d || '']),
    (e) => { failed++; rows.push(['失败', name, e.message]); },
  );
}
const exists = (p) => fs.existsSync(path.join(ROOT, p));
async function api(url, { token, method = 'GET', body } = {}) {
  const r = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let j = null; try { j = await r.json(); } catch { /* 非 JSON 响应（静态页） */ }
  return { status: r.status, body: j, data: j?.data };
}
const assert = (c, msg) => { if (!c) throw new Error(msg); };

async function main() {
  await check('源码结构完整', () => {
    const need = ['package.json', 'backend/package.json', 'backend/tsconfig.json', 'backend/scripts/schema.sql', 'backend/scripts/seed.sql',
      'backend/src/index.ts', 'backend/src/db.ts', 'backend/src/middleware/auth.ts',
      'backend/src/routes/auth.ts', 'backend/src/routes/classes.ts', 'backend/src/routes/teaching.ts', 'backend/src/routes/admin.ts',
      'frontend/package.json', 'frontend/vite.config.ts', 'frontend/tsconfig.json', 'frontend/src/main.ts',
      'frontend/src/router/index.ts', 'frontend/src/stores/user.ts', 'frontend/src/api/http.ts', 'frontend/src/api/index.ts',
      'frontend/src/layout/MainLayout.vue', 'frontend/src/views/Login.vue', 'frontend/src/views/Dashboard.vue',
      'frontend/src/views/teacher/Classes.vue', 'frontend/src/views/teacher/Courses.vue', 'frontend/src/views/teacher/Grading.vue',
      'frontend/src/views/student/MyTasks.vue', 'frontend/src/views/student/MyProfile.vue',
      'frontend/src/views/admin/Approvals.vue', 'frontend/src/views/admin/Users.vue', 'frontend/src/views/AuditLog.vue',
      'backend/src/routes/builder.ts', 'backend/src/migrations.ts', 'backend/scripts/migrations/001_platform_foundation.sql',
      'backend/src/modules/ai/model-registry.ts', 'backend/src/modules/ai/providers/openai-compatible.ts',
      'backend/src/routes/ai.ts', 'backend/src/routes/platform.ts', 'frontend/src/views/teacher/CourseBuilder.vue',
      'frontend/src/views/teacher/Resources.vue', 'frontend/src/views/AiAssistant.vue'];
    const miss = need.filter((f) => !exists(f));
    assert(!miss.length, '缺失：' + miss.join(', '));
    return need.length + ' 个关键源码文件';
  });
  await check('编译产物', () => {
    assert(exists('backend/dist/index.js'), '后端未编译');
    assert(exists('frontend/dist/index.html'), '前端未构建');
    assert(exists('backend/data/training.db'), '数据库未初始化');
    return 'backend/dist + frontend/dist + SQLite';
  });
  await check('无原型残留依赖', () => {
    assert(!exists('frontend/src/assets/js/98-workflow.js'), '混入原型模块');
    const pkg = fs.readFileSync(path.join(ROOT, 'frontend/package.json'), 'utf8');
    ['vue', 'vue-router', 'pinia', 'vite', 'element-plus'].forEach((d) => assert(pkg.includes('"' + d + '"'), '缺少依赖 ' + d));
    return 'Vue3 / Router / Pinia / Vite / Element Plus';
  });
  await check('服务健康检查', async () => {
    const r = await api('/api/health');
    assert(r.status === 200 && r.body?.code === 0, 'API 未就绪（先执行 npm start）');
    return r.data.service;
  });
  await check('未登录访问拦截', async () => {
    const r = await api('/api/classes');
    assert(r.status === 401, '应返回 401，实际 ' + r.status);
    return '401 未登录';
  });
  let tToken = '', sToken = '', aToken = '';
  await check('三角色登录 + JWT', async () => {
    for (const [u, role] of [['teacher', 'teacher'], ['student', 'student'], ['admin', 'admin']]) {
      const r = await api('/api/auth/login', { method: 'POST', body: { username: u, password: '123456' } });
      assert(r.status === 200 && r.data?.user?.role === role, u + ' 登录失败');
      if (role === 'teacher') tToken = r.data.token;
      if (role === 'student') sToken = r.data.token;
      if (role === 'admin') aToken = r.data.token;
    }
    return 'teacher / student / admin 均签发 Token';
  });
  await check('五大专业基础数据', async () => {
    const r = await api('/api/v1/majors', { token: aToken });
    assert(r.status === 200 && r.data.length === 5, '专业初始化数量应为 5');
    const codes = r.data.map((x) => x.code);
    ['POWER_MARKETING','DISTRIBUTION_OAM','SUBSTATION_OAM','TRANSMISSION_OAM','RELAY_PROTECTION'].forEach((c) => assert(codes.includes(c), '缺少专业 ' + c));
    return '五大专业编码已初始化';
  });
  await check('AI 模型配置接口', async () => {
    const r = await api('/api/v1/ai/models', { token: tToken });
    assert(r.status === 200 && Array.isArray(r.data), '模型列表接口异常');
    assert(!JSON.stringify(r.data).includes('apiKey'), '模型密钥不应返回前端');
    return `模型配置 ${r.data.length} 个（密钥不下发）`;
  });
  await check('错误密码拒绝', async () => {
    const r = await api('/api/auth/login', { method: 'POST', body: { username: 'teacher', password: 'wrong' } });
    assert(r.status === 400, '应返回 400');
    return '400 账号或密码不正确';
  });
  await check('服务端 RBAC（教师访问用户管理）', async () => {
    const r = await api('/api/users', { token: tToken });
    assert(r.status === 403, '应返回 403，实际 ' + r.status);
    const okAdmin = await api('/api/users', { token: aToken });
    assert(okAdmin.status === 200, '管理员应可访问');
    return '教师 403 / 管理员 200';
  });
  await check('数据范围隔离（教师仅本人所带班级）', async () => {
    const t = await api('/api/classes', { token: tToken });
    const a = await api('/api/classes', { token: aToken });
    assert(t.data.length === 2 && a.data.length >= 4, `教师 ${t.data.length} 班 / 管理员 ${a.data.length} 班`);
    return `教师 ${t.data.length} 班 / 管理员 ${a.data.length} 班`;
  });
  await check('班级 CRUD 闭环（建→查→删）', async () => {
    const name = '验收测试班_' + Date.now();
    const c = await api('/api/classes', { token: tToken, method: 'POST', body: { name, major: '自动化测试' } });
    assert(c.status === 200 && c.data?.id, '新建失败');
    const l = await api('/api/classes', { token: tToken });
    assert(l.data.some((x) => x.name === name), '新建后查不到');
    const d = await api('/api/classes/' + c.data.id, { token: tToken, method: 'DELETE' });
    assert(d.status === 200, '删除失败');
    return '新建 → 列表可见 → 删除';
  });
  await check('学员数据范围与重复提交校验', async () => {
    const my = await api('/api/my-tasks', { token: sToken });
    assert(my.status === 200 && Array.isArray(my.data), '我的任务接口异常');
    const dup = await api('/api/submissions', { token: sToken, method: 'POST', body: { task_id: 1, content: '重复提交测试' } });
    assert(dup.status === 409, '重复提交应返回 409，实际 ' + dup.status);
    const forbidden = await api('/api/tasks', { token: sToken, method: 'POST', body: { title: 'x', class_id: 1 } });
    assert(forbidden.status === 403, '学员发布任务应 403');
    return '我的任务 ' + my.data.length + ' 项 · 重复提交 409 · 发布任务 403';
  });
  await check('审批驳回理由必填', async () => {
    const r = await api('/api/approvals/1/handle', { token: aToken, method: 'POST', body: { decision: 'rejected', reason: '' } });
    assert(r.status === 400, '空理由应返回 400');
    return '400 驳回理由必填';
  });
  await check('工作台统计与审计留痕', async () => {
    const d = await api('/api/dashboard', { token: tToken });
    assert(d.status === 200 && d.data.cards.length === 4, '统计接口异常');
    const l = await api('/api/audit-logs', { token: aToken });
    assert(l.status === 200 && l.data.length > 0, '审计日志为空');
    return `教师 4 项 KPI · 留痕 ${l.data.length} 条`;
  });
  await check('备课建课与素材库结构', async () => {
    ['backend/src/routes/builder.ts', 'backend/src/migrations.ts', 'backend/scripts/migrations/001_platform_foundation.sql',
      'backend/src/modules/ai/model-registry.ts', 'backend/src/modules/ai/providers/openai-compatible.ts',
      'backend/src/routes/ai.ts', 'backend/src/routes/platform.ts', 'frontend/src/views/teacher/CourseBuilder.vue',
      'frontend/src/views/teacher/Resources.vue', 'frontend/src/views/AiAssistant.vue']
      .forEach((f) => assert(exists(f), '缺失 ' + f));
    const r = await api('/api/resources', { token: tToken });
    assert(r.status === 200 && r.data.length >= 5, '素材库接口异常');
    const s = await api('/api/sections?course_id=1', { token: tToken });
    assert(s.status === 200 && s.data.length === 6, '课程结构应为 6 环节');
    const deny = await api('/api/resources', { token: sToken });
    assert(deny.status === 403, '学员不应访问素材库');
    return `素材 ${r.data.length} 份 · 6 环节 · 学员 403`;
  });
  await check('素材上传与环节 CRUD 闭环', async () => {
    const content = 'data:text/plain;base64,' + Buffer.from('verify').toString('base64');
    const up = await api('/api/resources', { token: tToken, method: 'POST', body: { name: '自检素材.txt', type: '文档', content, size: '6 B' } });
    assert(up.status === 200 && up.data.id, '上传素材失败');
    const sec = await api('/api/sections', { token: tToken, method: 'POST', body: { course_id: 1, name: '自检环节', minutes: 5, type: '微课' } });
    assert(sec.status === 200, '新增环节失败');
    await api('/api/sections/' + sec.data.id, { token: tToken, method: 'PUT', body: { name: '自检环节', minutes: 5, type: '微课', resource_id: up.data.id } });
    const conflict = await api('/api/resources/' + up.data.id, { token: tToken, method: 'DELETE' });
    assert(conflict.status === 409, '已绑定素材应拒绝删除');
    await api('/api/sections/' + sec.data.id, { token: tToken, method: 'PUT', body: { name: '自检环节', minutes: 5, type: '微课', resource_id: null } });
    await api('/api/resources/' + up.data.id, { token: tToken, method: 'DELETE' });
    await api('/api/sections/' + sec.data.id, { token: tToken, method: 'DELETE' });
    const pub = await api('/api/courses/1/publish', { token: tToken, method: 'POST' });
    assert(pub.status === 200 && pub.data.code, '发布到班级失败');
    return '上传→绑定→409 拦截→解绑→删除→授课码 ' + pub.data.code;
  });
  await check('前端静态页面托管', async () => {
    const r = await fetch(BASE + '/');
    const html = await r.text();
    assert(r.status === 200 && html.includes('<div id="app">'), '前端未托管');
    return 'GET / 返回 Vue 入口页';
  });

  const w = Math.max(...rows.map((r) => r[1].length)) + 2;
  console.log('\n源码工程交付自检 · ' + (failed ? '不通过' : '全部通过') + `\n目标：${BASE}\n`);
  rows.forEach((r) => console.log('  [' + r[0] + '] ' + r[1].padEnd(w) + r[2]));
  console.log('');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error('自检异常：', e); process.exit(1); });
