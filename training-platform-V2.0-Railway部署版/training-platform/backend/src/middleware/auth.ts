import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { q1, q } from '../db.js';

export type Role = 'teacher' | 'student' | 'admin';
export interface AuthUser { uid: number; username: string; name: string; role: Role; org: string; avatar: string }
export interface Scope { role: Role; uid: number; classIds: number[]; studentId: number | null }

declare global {
  namespace Express { interface Request { user?: AuthUser } }
}

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
export const TOKEN_TTL = '8h';

/** 鉴权中间件：解析 Bearer Token，校验账号状态 */
export function auth(req: Request, res: Response, next: NextFunction) {
  const raw = req.headers.authorization || '';
  const token = raw.startsWith('Bearer ') ? raw.slice(7) : '';
  if (!token) return res.status(401).json({ code: 401, message: '未登录或登录已过期', data: null });
  try {
    const p = jwt.verify(token, JWT_SECRET) as { uid: number };
    const u = q1<AuthUser>('SELECT id uid,username,name,role,org,avatar FROM users WHERE id=? AND status=?', p.uid, 'active');
    if (!u) return res.status(401).json({ code: 401, message: '账号不存在或已停用', data: null });
    req.user = u;
    next();
  } catch {
    return res.status(401).json({ code: 401, message: '登录凭证无效', data: null });
  }
}

/** 角色中间件：服务端 RBAC（前端守卫只做体验，真正拦截在这里） */
export function roles(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ code: 401, message: '未登录', data: null });
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ code: 403, message: `权限不足：${req.user.role} 不可执行该操作`, data: null });
    }
    next();
  };
}

/** 数据范围：教师限本人所带班级，学员限本人，管理员全校 */
export function scope(req: Request): Scope {
  const u = req.user!;
  const classIds = u.role === 'teacher'
    ? q<{ id: number }>('SELECT id FROM classes WHERE head_teacher_id=?', u.uid).map((x) => x.id)
    : [];
  const studentId = u.role === 'student'
    ? (q1<{ id: number }>('SELECT id FROM students WHERE user_id=?', u.uid)?.id ?? null)
    : null;
  return { role: u.role, uid: u.uid, classIds, studentId };
}

/** 生成 IN (?,?,...) 占位符；教师无班级时返回 FALSE 条件 */
export function inClasses(s: Scope, col = 'class_id'): { sql: string; params: number[] } {
  if (s.role === 'admin') return { sql: '1=1', params: [] };
  if (!s.classIds.length) return { sql: '1=0', params: [] };
  return { sql: `${col} IN (${s.classIds.map(() => '?').join(',')})`, params: s.classIds };
}

export function ok<T>(res: Response, data: T, message = 'ok') { return res.json({ code: 0, message, data }); }
export function fail(res: Response, message: string, code = 400) { return res.status(code).json({ code, message, data: null }); }
