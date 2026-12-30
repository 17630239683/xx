export type Role = 'teacher' | 'student' | 'admin';

export interface User {
  uid: number; username: string; name: string; role: Role; org: string; avatar: string;
}
export interface ApiResult<T> { code: number; message: string; data: T }
export interface Paged<T> { list: T[]; total: number; page: number; size: number }
export interface ClassItem { id: number; name: string; major: string; head_teacher_id: number; head_name: string; student_count: number; created_at: string }
export interface StudentItem {
  id: number; no: string; name: string; class_id: number; class_name: string; user_id: number | null;
  direction: string; progress: number; status: string; last_study: string;
}
export interface CourseItem { id: number; name: string; category: string; teacher_id: number; teacher_name: string; class_id: number; class_name: string; status: string; due_at: string; task_count: number }
export interface TaskItem { id: number; title: string; type: string; class_id: number; class_name: string; course_id: number | null; course_name: string | null; due_at: string; status: string; submit_count?: number; sub_id?: number | null; graded?: number; score?: number | null }
export interface SubmissionItem {
  id: number; task_id: number; student_id: number; student_name: string; student_no: string;
  class_name: string; task_title: string; task_type: string; content: string;
  score: number | null; dims: string; graded: number; redline: number; submitted_at: string; graded_at: string;
}
export interface ApprovalItem { id: number; title: string; type: string; applicant: string; status: 'pending' | 'approved' | 'rejected'; reason: string; created_at: string; handled_at: string }
export interface Announcement { id: number; content: string; publisher: string; created_at: string }
export interface UserItem { id: number; username: string; name: string; role: Role; org: string; status: string; created_at: string }
export interface AuditLog { id: number; ts: string; actor: string; role: string; action: string; target: string; result: string }
export interface ResourceItem {
  id: number; name: string; type: string; size: string; file_path: string;
  owner_id: number; owner_name: string; created_at: string; bind_count: number;
}
export interface SectionItem {
  id: number; course_id: number; seq: number; name: string; minutes: number;
  type: string; resource_id: number | null; resource_name: string | null; resource_type: string | null;
}
export interface Card { label: string; value: number; unit: string; hint: string }
export interface Dashboard { role: Role; cards: Card[] }
