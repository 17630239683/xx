<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  DataAnalysis, User, Reading, EditPen, Tickets, Document, Stamp, UserFilled, List,
  SwitchButton, Folder, Notebook, MagicStick,
} from '@element-plus/icons-vue';
import { useUserStore, ROLE_LABEL } from '@/stores/user';
import type { Role } from '@/types';

const route = useRoute();
const router = useRouter();
const store = useUserStore();
const icons: Record<string, unknown> = {
  DataAnalysis, User, Reading, EditPen, Tickets, Document, Stamp, UserFilled, List,
  Folder, Notebook, MagicStick,
};
const GROUP_ORDER = ['教学准备', '教学实施', '考核评价', '智能辅助', '系统管理'];

const visible = computed(() => router.options.routes
  .find((r) => r.path === '/')?.children
  ?.filter((c) => !c.meta?.roles || (c.meta.roles as Role[]).includes(store.role as Role)) ?? []);
const topMenus = computed(() => visible.value.filter((m) => !m.meta?.group));
const groups = computed(() => GROUP_ORDER
  .map((name) => ({ name, items: visible.value.filter((m) => m.meta?.group === name) }))
  .filter((g) => g.items.length));
const title = computed(() => (route.meta.title as string) || '工作台');
const scopeText = computed(() => store.role === 'admin' ? '全校数据' : store.role === 'teacher' ? '本人所带班级' : '仅本人数据');

async function logout() {
  await ElMessageBox.confirm('确认退出当前账号？', '退出登录', { type: 'warning', confirmButtonText: '退出', cancelButtonText: '取消' });
  await store.logout();
  ElMessage.success('已退出');
  router.replace('/login');
}
</script>

<template>
  <el-container style="height:100%">
    <el-aside width="208px" class="side">
      <div class="logo"><span class="bolt">⚡</span><div><b>电校 AI 智慧教学平台</b><small>虚拟仿真 · 实训 · 能力成长</small></div></div>
      <el-menu :default-active="route.path" router class="menu" background-color="#fff" text-color="#6B7280" active-text-color="#2563EB">
        <el-menu-item v-for="m in topMenus" :key="m.path" :index="'/' + m.path">
          <el-icon><component :is="icons[m.meta?.icon as string] || DataAnalysis" /></el-icon>
          <span>{{ m.meta?.title }}</span>
        </el-menu-item>
        <el-menu-item-group v-for="g in groups" :key="g.name">
          <template #title><span class="group-title">{{ g.name }}</span></template>
          <el-menu-item v-for="m in g.items" :key="m.path" :index="'/' + m.path">
            <el-icon><component :is="icons[m.meta?.icon as string] || DataAnalysis" /></el-icon>
            <span>{{ m.meta?.title }}</span>
          </el-menu-item>
        </el-menu-item-group>
      </el-menu>
      <div class="side-foot">
        <span class="who-avatar">{{ store.user?.avatar }}</span>
        <div class="who-txt"><b>{{ store.user?.name }}</b><small>{{ ROLE_LABEL[store.role!] }} · {{ store.user?.org }}</small></div>
        <span class="scope">数据范围：{{ scopeText }}</span>
      </div>
    </el-aside>
    <el-container>
      <el-header class="top">
        <div class="crumb">{{ ROLE_LABEL[store.role!] }}中心 / <b>{{ title }}</b></div>
        <el-tag size="small" effect="plain" type="primary">{{ ROLE_LABEL[store.role!] }}</el-tag>
        <span class="org">{{ store.user?.org }}</span>
        <el-button size="small" :icon="SwitchButton" class="sp" @click="logout">退出登录</el-button>
        <span class="avatar">{{ store.user?.avatar }}</span>
      </el-header>
      <el-main class="main"><router-view v-slot="{ Component }"><component :is="Component" /></router-view></el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.side{background:#fff;border-right:1px solid var(--line);display:flex;flex-direction:column;overflow:auto}
.logo{display:flex;align-items:center;gap:9px;padding:14px 16px;border-bottom:1px solid var(--line)}
.logo .bolt{font-size:20px;color:var(--theme)}
.logo b{display:block;font-size:13.5px;line-height:1.3}
.logo small{display:block;font-size:11px;color:var(--t3)}
.menu{border-right:none;flex:1;padding:8px 0 12px}
.menu :deep(.el-menu-item){height:38px;line-height:38px;font-size:13px;margin:2px 8px;border-radius:7px;padding-left:12px!important}
.menu :deep(.el-menu-item .el-icon){font-size:15px;margin-right:8px}
.menu :deep(.el-menu-item.is-active){background:var(--theme-light);color:var(--theme);font-weight:600}
.menu :deep(.el-menu-item-group__title){padding:10px 18px 4px;line-height:20px}
.group-title{font-size:11px;color:var(--t3);letter-spacing:.5px}
.side-foot{margin-top:auto;padding:12px 14px;border-top:1px solid var(--line);display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.who-avatar{width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,var(--theme),#60A5FA);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;flex:none}
.who-txt{display:flex;flex-direction:column;line-height:1.35;overflow:hidden}
.who-txt b{font-size:12.5px}
.who-txt small{font-size:10.5px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:135px}
.scope{width:100%;font-size:10.5px;color:var(--t3);margin-top:4px}
.top{height:56px;background:#fff;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:10px}
.crumb{font-size:13px;color:var(--t3)}.crumb b{color:var(--t1);font-size:14px}
.org{font-size:12px;color:var(--t2)}
.sp{margin-left:auto}
.avatar{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,var(--theme),#60A5FA);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px}
.main{padding:16px 20px 40px;overflow:auto}
</style>
