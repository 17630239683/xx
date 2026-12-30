<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { studentApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import type { StudentItem, SubmissionItem } from '@/types';

const student = ref<StudentItem | null>(null);
const grades = ref<SubmissionItem[]>([]);
const logs = ref<any[]>([]);
const avg = ref(0);
onMounted(async () => {
  try {
    const r = await studentApi.list({ page: 1, size: 1 });
    if (!r.list.length) { ElMessage.warning('当前账号未绑定学员档案'); return; }
    const p = await studentApi.profile(r.list[0].id);
    student.value = p.student; grades.value = p.grades; logs.value = p.logs;
    const scored = p.grades.filter((g) => g.score != null);
    avg.value = scored.length ? Math.round(scored.reduce((a, g) => a + (g.score || 0), 0) / scored.length) : 0;
  } catch (e: any) { ElMessage.error(e?.message || '档案加载失败'); }
});
</script>

<template>
  <div>
    <div class="page-head"><h2>我的成绩与档案</h2><span class="sub">一人一档：成绩、进度与访问留痕同源</span></div>
    <div class="cards" v-if="student">
      <div class="stat"><div class="lb">课程进度</div><div class="vl">{{ student.progress }}<small>%</small></div><div class="sb">{{ student.class_name }}</div></div>
      <div class="stat"><div class="lb">已批阅</div><div class="vl">{{ grades.length }}<small>份</small></div><div class="sb">成绩已入档</div></div>
      <div class="stat"><div class="lb">平均分</div><div class="vl">{{ avg }}<small>分</small></div><div class="sb">仅统计已批阅</div></div>
      <div class="stat"><div class="lb">学习状态</div><div class="vl" style="font-size:18px;padding-top:8px"><StatusTag :value="student.status" /></div><div class="sb">最近 {{ student.last_study }}</div></div>
    </div>
    <div class="panel">
      <div class="panel-h">成绩明细</div>
      <el-table :data="grades" size="small" empty-text="暂无成绩">
        <el-table-column prop="task_title" label="任务" />
        <el-table-column prop="task_type" label="类型" width="120" />
        <el-table-column prop="score" label="综合分" width="100" />
        <el-table-column label="红线" width="100"><template #default="{ row }"><StatusTag :value="row.redline ? '红线' : '正常'" /></template></el-table-column>
        <el-table-column prop="graded_at" label="批阅时间" width="170" />
      </el-table>
    </div>
    <div class="panel">
      <div class="panel-h">档案访问留痕</div>
      <el-table :data="logs" size="small" empty-text="暂无留痕">
        <el-table-column prop="ts" label="时间" width="160" />
        <el-table-column prop="actor" label="操作人" width="110" />
        <el-table-column prop="action" label="环节" width="130" />
        <el-table-column prop="target" label="对象" />
        <el-table-column prop="result" label="结果" />
      </el-table>
    </div>
  </div>
</template>
