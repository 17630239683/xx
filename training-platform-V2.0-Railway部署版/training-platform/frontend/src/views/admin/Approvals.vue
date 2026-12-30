<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { approvalApi, announcementApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { ApprovalItem, Announcement } from '@/types';

const approvals = ref<ApprovalItem[]>([]), notices = ref<Announcement[]>([]);
const announceText = ref(''), loading = ref(false);
async function load() {
  loading.value = true;
  try { [approvals.value, notices.value] = await Promise.all([approvalApi.list(), announcementApi.list()]); }
  finally { loading.value = false; }
}
async function handle(a: ApprovalItem, decision: 'approved' | 'rejected') {
  let reason = '';
  if (decision === 'rejected') {
    const r = await ElMessageBox.prompt('驳回理由必填，将通知申请人', '驳回申请', { inputPlaceholder: '填写驳回理由', inputValidator: (v) => !!String(v || '').trim() || '理由不能为空' });
    reason = r.value;
  } else {
    await ElMessageBox.confirm(`确认通过「${a.title}」？`, '审批确认', { type: 'info' });
  }
  await approvalApi.handle(a.id, decision, reason);
  ElMessage.success(decision === 'approved' ? '已通过并通知申请人' : '已驳回并通知申请人');
  await load();
}
async function publish() {
  if (!announceText.value.trim()) return ElMessage.warning('公告内容必填');
  await announcementApi.publish(announceText.value);
  ElMessage.success('公告已发布，教师与学员工作台同步可见');
  announceText.value = ''; await load();
}
onMounted(load);
</script>

<template>
  <div>
    <div class="page-head"><h2>审批中心与公告</h2><span class="sub">链路三：审批 / 驳回 → 全校公告 → 三端横幅联动</span></div>
    <FlowSteps query="读取待审批单据与公告列表" action="审批（驳回理由必填）或发布公告，服务端 RBAC 校验" result="状态更新 / 横幅同步 + 审计留痕" />
    <div class="panel">
      <div class="panel-h">审批单<span class="sp"><el-button size="small" @click="load">刷新</el-button></span></div>
      <el-table :data="approvals" size="small" v-loading="loading" empty-text="暂无审批单">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="title" label="事项" />
        <el-table-column prop="type" label="类型" width="120" />
        <el-table-column prop="applicant" label="申请人" width="130" />
        <el-table-column prop="created_at" label="提交时间" width="170" />
        <el-table-column label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="reason" label="驳回理由" width="160" show-overflow-tooltip />
        <el-table-column label="操作" width="160">
          <template #default="{ row }">
            <template v-if="row.status === 'pending'">
              <el-button link type="primary" @click="handle(row, 'approved')">通过</el-button>
              <el-button link type="danger" @click="handle(row, 'rejected')">驳回</el-button>
            </template><span v-else>已处理</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
    <div class="panel">
      <div class="panel-h">全校公告</div>
      <div class="bar"><el-input v-model="announceText" placeholder="输入公告内容" /><el-button type="primary" @click="publish">发布公告</el-button></div>
      <el-table :data="notices" size="small" empty-text="暂无公告">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="content" label="内容" />
        <el-table-column prop="publisher" label="发布人" width="110" />
        <el-table-column prop="created_at" label="时间" width="170" />
      </el-table>
    </div>
  </div>
</template>
