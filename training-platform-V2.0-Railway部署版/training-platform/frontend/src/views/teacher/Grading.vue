<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { submissionApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { SubmissionItem } from '@/types';

const tab = ref<'pending' | 'graded'>('pending');
const list = ref<SubmissionItem[]>([]), loading = ref(false);
const dlg = ref(false);
const cur = ref<SubmissionItem | null>(null);
const dims = reactive<number[]>([90, 90, 85, 85]);
const redline = ref(false);
const weighted = computed(() => Math.round(dims.reduce((a, v, i) => a + v * [0.30, 0.25, 0.25, 0.20][i], 0)));

async function load() {
  loading.value = true;
  try { list.value = await submissionApi.list(tab.value); } finally { loading.value = false; }
}
function open(s: SubmissionItem) {
  cur.value = s; redline.value = false;
  [90, 90, 85, 85].forEach((v, i) => { dims[i] = v; });
  dlg.value = true;
}
async function submit() {
  if (!cur.value) return;
  const r = await submissionApi.grade(cur.value.id, { dims: [...dims], redline: redline.value });
  ElMessage.success(redline.value ? '已标记红线：本次不通过，成绩入档' : `批阅完成：${r.score} 分，成绩已入档`);
  dlg.value = false; await load();
}
onMounted(load);
</script>

<template>
  <div>
    <div class="page-head"><h2>批阅工作台</h2><span class="sub">四维加权 30/25/25/20 · 安规红线一票否决</span></div>
    <FlowSteps query="按所带班级过滤提交队列" action="录入四维评分或标记红线，服务端计算综合分" result="成绩写入一人一档 + 审计留痕" />
    <div class="panel">
      <el-radio-group v-model="tab" @change="load"><el-radio-button value="pending">待批阅</el-radio-button><el-radio-button value="graded">已批阅</el-radio-button></el-radio-group>
      <el-table :data="list" size="small" v-loading="loading" style="margin-top:12px" empty-text="暂无提交记录">
        <el-table-column prop="student_name" label="学员" width="100" />
        <el-table-column prop="student_no" label="学号" width="130" />
        <el-table-column prop="class_name" label="班级" width="120" />
        <el-table-column prop="task_title" label="任务" />
        <el-table-column prop="content" label="提交内容" show-overflow-tooltip />
        <el-table-column prop="submitted_at" label="提交时间" width="160" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }"><StatusTag :value="row.redline ? '红线' : row.graded ? '已通过' : '待批阅'" /></template>
        </el-table-column>
        <el-table-column prop="score" label="综合分" width="90" />
        <el-table-column label="操作" width="100">
          <template #default="{ row }"><el-button v-if="!row.graded" link type="primary" @click="open(row)">批阅</el-button><span v-else>—</span></template>
        </el-table-column>
      </el-table>
    </div>
    <el-dialog v-model="dlg" title="批阅评分" width="520">
      <template v-if="cur">
        <div class="note">{{ cur.student_name }} · {{ cur.task_title }}<br>提交内容：{{ cur.content }}</div>
        <el-form label-width="120px">
          <el-form-item v-for="(d, i) in ['规范操作 (30%)', '安全意识 (25%)', '故障处置 (25%)', '理论知识 (20%)']" :key="i" :label="d">
            <el-input-number v-model="dims[i]" :min="0" :max="100" />
          </el-form-item>
          <el-form-item label="综合分"><b style="font-size:18px;color:var(--theme)">{{ redline ? 0 : weighted }}</b></el-form-item>
          <el-form-item label="安规红线"><el-switch v-model="redline" /><span style="margin-left:10px;font-size:12px;color:var(--t3)">命中即一票否决，记 0 分</span></el-form-item>
        </el-form>
      </template>
      <template #footer><el-button @click="dlg = false">取消</el-button><el-button type="primary" @click="submit">提交评分</el-button></template>
    </el-dialog>
  </div>
</template>
