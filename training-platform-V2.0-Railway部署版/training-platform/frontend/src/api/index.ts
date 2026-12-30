import { get, post, put, del } from './http';
import type {
  User, ClassItem, StudentItem, Paged, CourseItem, TaskItem, SubmissionItem,
  ApprovalItem, Announcement, UserItem, AuditLog, Dashboard, ResourceItem, SectionItem,
} from '@/types';

export const authApi = {
  login: (username: string, password: string) => post<{ token: string; user: User }>('/auth/login', { username, password }),
  me: () => get<User>('/auth/me'),
  logout: () => post<null>('/auth/logout'),
};
export const classApi = {
  list: () => get<ClassItem[]>('/classes'),
  create: (b: { name: string; major?: string; head_teacher_id?: number }) => post<{ id: number }>('/classes', b),
  update: (id: number, b: { name?: string; major?: string }) => put<{ id: number }>(`/classes/${id}`, b),
  remove: (id: number) => del<{ id: number }>(`/classes/${id}`),
};
export const studentApi = {
  list: (p: Record<string, unknown>) => get<Paged<StudentItem>>('/students', p),
  create: (b: { no: string; name: string; class_id: number; direction?: string }) => post<{ id: number }>('/students', b),
  update: (id: number, b: Partial<StudentItem>) => put<{ id: number }>(`/students/${id}`, b),
  remove: (id: number) => del<{ id: number }>(`/students/${id}`),
  profile: (id: number) => get<{ student: StudentItem; grades: SubmissionItem[]; logs: Omit<AuditLog, 'id' | 'role'>[] }>(`/students/${id}/profile`),
};
export const courseApi = {
  list: () => get<CourseItem[]>('/courses'),
  create: (b: { name: string; category?: string; class_id: number; due_at?: string }) => post<{ id: number }>('/courses', b),
  publish: (id: number) => post<{ id: number; code: string; sections: number; students: number }>(`/courses/${id}/publish`),
};
export const resourceApi = {
  list: () => get<ResourceItem[]>('/resources'),
  upload: (b: { name: string; type: string; content: string; size?: string }) => post<{ id: number; url: string }>('/resources', b),
  remove: (id: number) => del<{ id: number }>(`/resources/${id}`),
  fileUrl: (id: number) => `/api/resources/file/${id}`,
};
export const sectionApi = {
  list: (course_id: number) => get<SectionItem[]>('/sections', { course_id }),
  create: (b: { course_id: number; name: string; minutes?: number; type?: string; resource_id?: number | null }) => post<{ id: number; seq: number }>('/sections', b),
  update: (id: number, b: Partial<SectionItem>) => put<{ id: number }>(`/sections/${id}`, b),
  move: (id: number, dir: 'up' | 'down') => put<{ id: number }>(`/sections/${id}/move`, { dir }),
  remove: (id: number) => del<{ id: number }>(`/sections/${id}`),
  compose: (course_id: number) => post<{ count: number; minutes: number }>('/sections/compose', { course_id }),
};
export const taskApi = {
  list: () => get<TaskItem[]>('/tasks'),
  create: (b: { title: string; type?: string; class_id: number; course_id?: number; due_at?: string }) => post<{ id: number; todo: number }>('/tasks', b),
  my: () => get<TaskItem[]>('/my-tasks'),
};
export const submissionApi = {
  list: (status?: string) => get<SubmissionItem[]>('/submissions', status ? { status } : undefined),
  submit: (b: { task_id: number; content: string }) => post<{ id: number }>('/submissions', b),
  grade: (id: number, b: { dims?: number[]; redline?: boolean }) => put<{ id: number; score: number; redline: boolean }>(`/submissions/${id}/grade`, b),
};
export const approvalApi = {
  list: () => get<ApprovalItem[]>('/approvals'),
  handle: (id: number, decision: 'approved' | 'rejected', reason?: string) => post<{ id: number; status: string }>(`/approvals/${id}/handle`, { decision, reason }),
};
export const announcementApi = {
  list: () => get<Announcement[]>('/announcements'),
  publish: (content: string) => post<{ id: number }>('/announcements', { content }),
};
export const userApi = { list: () => get<UserItem[]>('/users') };
export const auditApi = { list: () => get<AuditLog[]>('/audit-logs') };
export const dashboardApi = {
  get: () => get<Dashboard>('/dashboard'),
  health: () => get<{ service: string; db: string }>('/health'),
};


export interface MajorItem { id: number; code: string; name: string; description: string; status: string; sort_order: number }
export const platformApi = { majors: () => get<MajorItem[]>('/v1/majors') };
export interface AIModelItem { code: string; provider: string; model: string; enabled: boolean; isDefault: boolean; capabilities: string[] }
export const aiApi = {
  models: () => get<AIModelItem[]>('/v1/ai/models'),
  generateLesson: (body: { topic: string; major_code: string; duration_minutes: number; model?: string; requirements?: string }) => post<{ task_id: number; status: string; model: string; lesson: any }>('/v1/ai/lesson/generate', body),
  saveLessonDraft: (body: { title: string; major_code: string; content: unknown }) => post<{ id: number; version_no: number; status: string }>('/v1/ai/lesson/drafts', body),
  drafts: () => get<Array<{ id: number; title: string; version_no: number; status: string; created_at: string }>>('/v1/ai/lesson/drafts'),
};
