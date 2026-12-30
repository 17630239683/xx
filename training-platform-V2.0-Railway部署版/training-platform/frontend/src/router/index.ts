import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { ElMessage } from 'element-plus';
import { useUserStore } from '@/stores/user';
import type { Role } from '@/types';
import MainLayout from '@/layout/MainLayout.vue';

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: () => import('@/views/Login.vue'), meta: { title: '账号登录' } },
  {
    path: '/', component: MainLayout, redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '教学工作台', icon: 'DataAnalysis', group: '' } },
      { path: 'builder', name: 'builder', component: () => import('@/views/teacher/CourseBuilder.vue'), meta: { title: '备课建课', icon: 'EditPen', group: '教学准备', roles: ['teacher', 'admin'] } },
      { path: 'resources', name: 'resources', component: () => import('@/views/teacher/Resources.vue'), meta: { title: '我的资源库', icon: 'Folder', group: '教学准备', roles: ['teacher', 'admin'] } },
      { path: 'courses', name: 'courses', component: () => import('@/views/teacher/Courses.vue'), meta: { title: '课程与资源', icon: 'Notebook', group: '教学准备', roles: ['teacher', 'admin'] } },
      { path: 'classes', name: 'classes', component: () => import('@/views/teacher/Classes.vue'), meta: { title: '班级管理', icon: 'User', group: '教学实施', roles: ['teacher', 'admin'] } },
      { path: 'grading', name: 'grading', component: () => import('@/views/teacher/Grading.vue'), meta: { title: '批阅工作台', icon: 'EditPen', group: '教学实施', roles: ['teacher', 'admin'] } },
      { path: 'my-tasks', name: 'my-tasks', component: () => import('@/views/student/MyTasks.vue'), meta: { title: '我的任务与考试', icon: 'Tickets', group: '教学实施', roles: ['student'] } },
      { path: 'profile', name: 'profile', component: () => import('@/views/student/MyProfile.vue'), meta: { title: '学情与档案', icon: 'Document', group: '考核评价', roles: ['student'] } },
      { path: 'ai', name: 'ai', component: () => import('@/views/AiAssistant.vue'), meta: { title: 'AI 助教', icon: 'MagicStick', group: '智能辅助', roles: ['teacher', 'admin'] } },
      { path: 'approvals', name: 'approvals', component: () => import('@/views/admin/Approvals.vue'), meta: { title: '审批中心与公告', icon: 'Stamp', group: '系统管理', roles: ['admin'] } },
      { path: 'users', name: 'users', component: () => import('@/views/admin/Users.vue'), meta: { title: '组织与权限', icon: 'UserFilled', group: '系统管理', roles: ['admin'] } },
      { path: 'audit', name: 'audit', component: () => import('@/views/AuditLog.vue'), meta: { title: '流程留痕', icon: 'List', group: '系统管理', roles: ['admin', 'teacher'] } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const s = useUserStore();
  if (to.path === '/login') return s.isLogin ? '/dashboard' : true;
  if (!s.token) return '/login';
  if (!s.user) { const ok = await s.restore(); if (!ok) return '/login'; }
  const allowed = to.meta.roles as Role[] | undefined;
  if (allowed && s.role && !allowed.includes(s.role)) {
    ElMessage.warning('当前身份无权访问该页面');
    return '/dashboard';
  }
  return true;
});

export default router;
