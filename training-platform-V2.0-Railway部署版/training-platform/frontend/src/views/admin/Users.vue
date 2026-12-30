<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { userApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import type { UserItem } from '@/types';
const users = ref<UserItem[]>([]);
const ROLE: Record<string, string> = { teacher: '授课教师', student: '学员', admin: '管理员' };
onMounted(async () => { users.value = await userApi.list(); });
</script>

<template>
  <div>
    <div class="page-head"><h2>组织与权限</h2><span class="sub">账号 / 角色 / 组织 / 状态（服务端 users 表）</span></div>
    <div class="panel">
      <div class="panel-h">用户清单<span class="sp">共 {{ users.length }} 个账号</span></div>
      <el-table :data="users" size="small">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="username" label="账号" width="140" />
        <el-table-column prop="name" label="姓名" width="110" />
        <el-table-column label="角色" width="120"><template #default="{ row }"><el-tag size="small" effect="plain">{{ ROLE[row.role] }}</el-tag></template></el-table-column>
        <el-table-column prop="org" label="组织" />
        <el-table-column label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="180" />
      </el-table>
      <div class="note">角色由服务端 JWT 载荷与 users 表共同决定；前端仅按角色渲染菜单，越权请求由后端 403 拦截。</div>
    </div>
  </div>
</template>
