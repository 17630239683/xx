import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { q1, hashPassword, audit, now } from '../db.js';
import { auth, ok, fail, JWT_SECRET, TOKEN_TTL, type AuthUser } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return fail(res, '请输入账号与密码');
  const u = q1<any>('SELECT * FROM users WHERE username=? AND status=?', String(username).trim(), 'active');
  if (!u || hashPassword(String(password), u.salt) !== u.password_hash) return fail(res, '账号或密码不正确');
  const payload: AuthUser = { uid: u.id, username: u.username, name: u.name, role: u.role, org: u.org, avatar: u.avatar };
  const token = jwt.sign({ uid: u.id }, JWT_SECRET, { expiresIn: TOKEN_TTL });
  audit(u.name, u.role, '登录', u.username, '签发 Token，有效期 8 小时');
  return ok(res, { token, user: payload }, '登录成功');
});

authRouter.get('/me', auth, (req, res) => ok(res, req.user));
authRouter.post('/logout', auth, (req, res) => {
  audit(req.user!.name, req.user!.role, '退出登录', req.user!.username, `会话结束于 ${now()}`);
  return ok(res, null, '已退出');
});
