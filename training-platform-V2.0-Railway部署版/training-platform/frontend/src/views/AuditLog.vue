<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { auditApi } from '@/api';
import type { AuditLog } from '@/types';
const logs = ref<AuditLog[]>([]);
const keyword = ref('');
onMounted(async () => { logs.value = await auditApi.list(); });
</script>

<template>
  <div>
    <div class="page-head"><h2>流程留痕</h2><span class="sub">字段口径：时间 / 操作人 / 角色 / 环节 / 对象 / 结果</span></div>
    <div class="panel">
      <div class="panel-h">操作日志<span class="sp"><el-input v-model="keyword" placeholder="筛选环节 / 对象" style="width:220px" clearable /></span></div>
      <el-table :data="logs.filter(l => !keyword || (l.action + l.target + l.actor).includes(keyword))" size="small" empty-text="暂无日志">
        <el-table-column prop="ts" label="时间" width="160" />
        <el-table-column prop="actor" label="操作人" width="110" />
        <el-table-column prop="role" label="角色" width="100" />
        <el-table-column prop="action" label="环节" width="150" />
        <el-table-column prop="target" label="对象" />
        <el-table-column prop="result" label="结果" />
      </el-table>
    </div>
  </div>
</template>
