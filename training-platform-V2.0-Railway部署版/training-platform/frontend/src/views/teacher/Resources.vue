<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { resourceApi } from '@/api';
import { shareCode, TOKEN_KEY } from '@/api/http';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { ResourceItem } from '@/types';

const list = ref<ResourceItem[]>([]), keyword = ref(''), typeFilter = ref('');
const dlg = ref(false), uploading = ref(false);
const form = reactive({ name: '', type: 'PPT', size: '', content: '' });
const TYPES = ['PPT', '文档', '视频', '图片', '题库', '其他'];

const filtered = computed(() => list.value.filter((r) =>
  (!typeFilter.value || r.type === typeFilter.value) && (!keyword.value || r.name.includes(keyword.value))));
const bound = computed(() => list.value.filter((r) => r.bind_count > 0).length);
const cards = computed(() => [
  { label: '素材总数', value: list.value.length, unit: '份', hint: '本人上传 / 全校可见范围' },
  { label: '已绑定环节', value: bound.value, unit: '份', hint: '被课程结构引用' },
  { label: 'PPT 课件', value: list.value.filter((r) => r.type === 'PPT').length, unit: '份', hint: '授课讲解类' },
  { label: '视频与题库', value: list.value.filter((r) => ['视频', '题库'].includes(r.type)).length, unit: '份', hint: '案例与测验类' },
]);

async function load() { list.value = await resourceApi.list(); }
function guess(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ['ppt', 'pptx'].includes(ext) ? 'PPT' : ['doc', 'docx', 'pdf', 'xls', 'xlsx'].includes(ext) ? '文档'
    : ['mp4', 'avi', 'mov', 'webm'].includes(ext) ? '视频' : ['png', 'jpg', 'jpeg', 'gif'].includes(ext) ? '图片' : '其他';
}
function pick(f: File) {
  if (f.size > 15 * 1024 * 1024) return ElMessage.error('单文件不得超过 15MB');
  form.name = f.name; form.type = guess(f.name); form.size = `${(f.size / 1024 / 1024).toFixed(1)} MB`;
  const rd = new FileReader(); rd.onload = () => { form.content = String(rd.result); }; rd.readAsDataURL(f);
}
async function upload() {
  if (!form.name || !form.content) return ElMessage.warning('请选择文件并填写素材名称');
  uploading.value = true;
  try {
    await resourceApi.upload({ name: form.name, type: form.type, content: form.content, size: form.size });
    ElMessage.success('素材已上传，备课建课可绑定');
    dlg.value = false; Object.assign(form, { name: '', type: 'PPT', size: '', content: '' });
    await load();
  } finally { uploading.value = false; }
}
async function remove(r: ResourceItem) {
  await ElMessageBox.confirm(`确认删除素材「${r.name}」？`, '删除素材', { type: 'warning' });
  await resourceApi.remove(r.id);
  ElMessage.success('素材已删除');
  await load();
}
async function download(r: ResourceItem) {
  const token = localStorage.getItem(TOKEN_KEY) || '';
  const sc = shareCode();
  const url = resourceApi.fileUrl(r.id) + (sc ? `?sharecode=${encodeURIComponent(sc)}` : '');
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return ElMessage.info('演示素材无实体文件，仅登记元数据');
  const blob = await res.blob(), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = r.name; a.click(); URL.revokeObjectURL(a.href);
  ElMessage.success('已开始下载');
}
onMounted(load);
</script>

<template>
  <div>
    <div class="page-head"><h2>我的资源库</h2><span class="sub">上传素材 → 备课绑定 → 随课程包沉淀</span></div>
    <FlowSteps query="按类型 / 名称检索本人素材" action="上传新素材、下载预览、删除（已绑定先拦截）" result="素材库刷新 + 审计留痕" />
    <div class="cards"><div class="stat" v-for="c in cards" :key="c.label"><div class="lb">{{ c.label }}</div><div class="vl">{{ c.value }}<small>{{ c.unit }}</small></div><div class="sb">{{ c.hint }}</div></div></div>
    <div class="panel">
      <div class="bar">
        <el-select v-model="typeFilter" clearable placeholder="全部类型" size="small" style="width:130px"><el-option v-for="t in TYPES" :key="t" :label="t" :value="t" /></el-select>
        <el-input v-model="keyword" placeholder="搜索素材名称" size="small" clearable style="width:220px" />
        <span class="sp"><el-button size="small" type="primary" @click="dlg = true">+ 上传新素材</el-button></span>
      </div>
      <el-table :data="filtered" size="small" empty-text="暂无素材">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="素材名称" min-width="180" />
        <el-table-column prop="type" label="类型" width="90"><template #default="{ row }"><StatusTag :value="row.type" /></template></el-table-column>
        <el-table-column prop="size" label="规格" width="120" />
        <el-table-column prop="owner_name" label="上传人" width="100" />
        <el-table-column prop="bind_count" label="绑定环节" width="100" />
        <el-table-column prop="created_at" label="上传时间" width="150" />
        <el-table-column label="操作" width="140"><template #default="{ row }"><el-button size="small" text type="primary" @click="download(row)">下载</el-button><el-button size="small" text type="danger" @click="remove(row)">删除</el-button></template></el-table-column>
      </el-table>
      <div class="tbl-foot"><span class="sub">共 {{ filtered.length }} 条 · 素材上限 15MB/文件（需核实生产对象存储方案）</span></div>
    </div>

    <el-dialog v-model="dlg" title="上传新素材" width="460">
      <el-form label-width="88px" size="small">
        <el-form-item label="选择文件"><input type="file" @change="pick(($event.target as HTMLInputElement).files?.[0]!)" /></el-form-item>
        <el-form-item label="素材名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="素材类型"><el-select v-model="form.type" style="width:100%"><el-option v-for="t in TYPES" :key="t" :label="t" :value="t" /></el-select></el-form-item>
        <el-form-item label="规格"><el-input v-model="form.size" placeholder="自动读取文件大小" /></el-form-item>
      </el-form>
      <div class="note">上传后登记元数据并落盘，随后可在「备课建课」中绑定到课程环节。</div>
      <template #footer><el-button @click="dlg = false">取消</el-button><el-button type="primary" :loading="uploading" @click="upload">上传</el-button></template>
    </el-dialog>
  </div>
</template>
