import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { initDb, DB_PATH } from './db.js';
import { authRouter } from './routes/auth.js';
import { classRouter } from './routes/classes.js';
import { teachingRouter } from './routes/teaching.js';
import { adminRouter } from './routes/admin.js';
import { builderRouter } from './routes/builder.js';
import { aiRouter } from './routes/ai.js';
import { platformRouter } from './routes/platform.js';

initDb();
const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '20mb' }));

app.get('/api/health', (_req, res) => res.json({ code: 0, message: 'ok', data: { service: 'training-platform-api', db: DB_PATH } }));
app.use('/api/auth', authRouter);
app.use('/api', classRouter);
app.use('/api', teachingRouter);
app.use('/api', adminRouter);
app.use('/api', builderRouter);
app.use('/api/v1/ai', aiRouter);
app.use('/api/v1', platformRouter);

/** 生产模式：由 Express 单端口托管前端构建产物，前后端同源，无需反向代理 */
const FRONT_DIST = process.env.FRONT_DIST || path.resolve(process.cwd(), '../frontend/dist');
if (fs.existsSync(path.join(FRONT_DIST, 'index.html'))) {
  app.use(express.static(FRONT_DIST));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(FRONT_DIST, 'index.html')));
  console.log(`前端静态资源：${FRONT_DIST}`);
}

app.use((_req, res) => res.status(404).json({ code: 404, message: '接口不存在', data: null }));
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API ERROR]', err?.message || err);
  res.status(500).json({ code: 500, message: '服务端异常：' + (err?.message || '未知错误'), data: null });
});

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, '0.0.0.0', () => console.log(`API 已启动： http://0.0.0.0:${PORT}/api/health`));
