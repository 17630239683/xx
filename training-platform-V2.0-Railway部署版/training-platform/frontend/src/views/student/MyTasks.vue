<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { taskApi, submissionApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { TaskItem } from '@/types';

const tasks = ref<TaskItem[]>([]), loading = ref(false);
const dlg = ref(false), content = ref(''), cur = ref<TaskItem | null>(null);
async function load() { loading.value = true; try { tasks.value = await taskApi.my(); } finally { loading.value = false; } }
function open(t: TaskItem) { cur.value = t; content.value = ''; dlg.value = true; }
async function submit() {
  if (!cur.value || !content.value.trim()) return ElMessage.warning('请填写提交内容');
  await submissionApi.submit({ task_id: cur.value.id, content: content.value });
  ElMessage.success('提交成功，已进入教师批阅队列'); dlg.value = false; await load();
}
onMounted(load);
</script>

<template>
  <div>
    <div class="page-head"><h2>我的任务与考试</h2><span class="sub">链路二学员侧：待办 → 提交 → 批阅结果</span></div>
    <FlowSteps query="按本人所在班级读取任务" action="提交内容，服务端校验任务归属与重复提交" result="进入批阅队列 + 审计留痕" />
    <div class="panel">
      <div class="panel-h">任务列表<span class="sp"><el-button size="small" @click="load">刷新</el-button></span></div>
      <el-table :data="tasks" size="small" v-loading="loading" empty-text="暂无任务">
        <el-table-column prop="title" label="任务" />
        <el-table-column prop="type" label="类型" width="110" />
        <el-table-column prop="class_name" label="班级" width="120" />
        <el-table-column prop="due_at" label="截止" width="160" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column label="提交状态" width="120">
          <template #default="{ row }"><StatusTag :value="row.sub_id ? (row.graded ? '已通过' : '待批阅') : '未开始'" /></template>
        </el-table-column>
        <el-table-column label="成绩" width="80"><template #default="{ row }">{{ row.graded ? row.score : '—' }}</template></el-table-column>
        <el-table-column label="操作" width="100">
          <template #default="{ row }"><el-button v-if="!row.sub_id" link type="primary" @click="open(row)">提交</el-button><span v-else>已提交</span></template>
        </el-table-column>
      </el-table>
    </div>
    <el-dialog v-model="dlg" title="提交任务" width="500">
      <div class="note">{{ cur?.title }} · 截止 {{ cur?.due_at || '—' }}</div>
      <el-input v-model="content" type="textarea" :rows="4" placeholder="填写学习记录 / 作答内容" />
      <template #footer><el-button @click="dlg = false">取消</el-button><el-button type="primary" @click="submit">提交</el-button></template>
    </el-dialog>
  </div>
</template>
