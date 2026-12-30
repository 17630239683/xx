<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { dashboardApi, announcementApi, auditApi } from '@/api';
import { useUserStore, ROLE_LABEL } from '@/stores/user';
import FlowSteps from '@/components/FlowSteps.vue';
import type { Card, Announcement, AuditLog, Role } from '@/types';

const router = useRouter();
const store = useUserStore();
const cards = ref<Card[]>([]);
const notices = ref<Announcement[]>([]);
const logs = ref<AuditLog[]>([]);
const loading = ref(false);
const workspace = computed(() => ({
  teacher: { title: '教师教学工作台', desc: '从 AI 备课、课程组织到课堂实施与实训评价，集中完成日常教学工作。', actions: [{ label: 'AI 智能备课', path: '/ai', icon: '✦' }, { label: '课程与资源', path: '/courses', icon: '▤' }, { label: '班级与学员', path: '/classes', icon: '♧' }, { label: '批阅与评价', path: '/grading', icon: '✓' }] },
  student: { title: '学员学习中心', desc: '查看今日学习任务、课程进度和考核结果，逐步建立个人技能成长档案。', actions: [{ label: '我的学习任务', path: '/my-tasks', icon: '▣' }, { label: '学情与成长档案', path: '/profile', icon: '▤' }] },
  admin: { title: '学校教学管理中心', desc: '统筹专业、师资、班级、教学资源与过程质量，掌握全校教学运行情况。', actions: [{ label: '组织与权限', path: '/users', icon: '♧' }, { label: '审批中心', path: '/approvals', icon: '✓' }, { label: '教学流程留痕', path: '/audit', icon: '≡' }] },
}[store.role || 'teacher']));

const shortcuts = computed(() => {
  const map: Record<Role, { label: string; path: string }[]> = {
    teacher: [{ label: '班级与学员管理', path: '/classes' }, { label: '发布课程与任务', path: '/courses' }, { label: '批阅工作台', path: '/grading' }],
    student: [{ label: '我的任务与考试', path: '/my-tasks' }, { label: '我的成绩与档案', path: '/profile' }],
    admin: [{ label: '审批中心', path: '/approvals' }, { label: '组织与权限', path: '/users' }, { label: '流程留痕', path: '/audit' }],
  };
  return map[store.role || 'teacher'];
});

onMounted(async () => {
  loading.value = true;
  try {
    const [d, a, l] = await Promise.all([dashboardApi.get(), announcementApi.list(), auditApi.list()]);
    cards.value = d.cards; notices.value = a; logs.value = l.slice(0, 6);
  } catch (e: any) { ElMessage.error(e?.message || '工作台加载失败'); }
  finally { loading.value = false; }
});
</script>

<template>
  <div v-loading="loading">
    <div class="page-head"><h2>{{ workspace.title }}</h2><span class="sub">{{ ROLE_LABEL[store.role!] }} · {{ store.user?.org }}</span></div>
    <div class="workspace-intro"><div><b>{{ workspace.title }}</b><p>{{ workspace.desc }}</p></div><div class="workspace-actions"><el-button v-for="a in workspace.actions" :key="a.path" type="primary" plain @click="router.push(a.path)">{{ a.icon }} {{ a.label }}</el-button></div></div>
    <el-alert v-for="n in notices.slice(0, 1)" :key="n.id" :title="n.content" type="warning" :closable="false" show-icon style="margin-bottom:14px" />
    <div class="cards">
      <div v-for="c in cards" :key="c.label" class="stat">
        <div class="lb">{{ c.label }}</div><div class="vl">{{ c.value }}<small>{{ c.unit }}</small></div><div class="sb">{{ c.hint }}</div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-h">流程闭环规范<span class="sp"></span></div>
      <FlowSteps />
      <div class="note">所有写操作经服务端鉴权与数据范围校验后落库，并写入 audit_logs；前端路由守卫仅做体验层拦截。</div>
    </div>
    <div class="panel">
      <div class="panel-h">快捷入口</div>
      <el-button v-for="s in shortcuts" :key="s.path" @click="router.push(s.path)">{{ s.label }} ›</el-button>
    </div>
    <div class="panel">
      <div class="panel-h">最近流程留痕<span class="sp"><el-button link type="primary" @click="router.push('/audit')" v-if="store.role !== 'student'">查看全部 ›</el-button></span></div>
      <el-table :data="logs" size="small" empty-text="暂无留痕">
        <el-table-column prop="ts" label="时间" width="140" />
        <el-table-column prop="actor" label="操作人" width="100" />
        <el-table-column prop="action" label="环节" width="130" />
        <el-table-column prop="target" label="对象" />
        <el-table-column prop="result" label="结果" />
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.workspace-intro{display:flex;align-items:center;justify-content:space-between;gap:18px;background:linear-gradient(120deg,#eff6ff,#f8fbff);border:1px solid #dbeafe;border-radius:12px;padding:18px 20px;margin-bottom:14px}.workspace-intro b{font-size:16px;color:#1e3a8a}.workspace-intro p{font-size:12px;color:#64748b;margin:6px 0 0;line-height:1.6}.workspace-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}@media(max-width:850px){.workspace-intro{align-items:flex-start;flex-direction:column}.workspace-actions{justify-content:flex-start}}
</style>
