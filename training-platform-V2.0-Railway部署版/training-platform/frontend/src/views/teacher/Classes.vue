<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { classApi, studentApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { ClassItem, StudentItem, SubmissionItem } from '@/types';

const classes = ref<ClassItem[]>([]);
const cur = ref<number | null>(null);
const students = ref<StudentItem[]>([]);
const page = ref(1), size = ref(10), total = ref(0);
const keyword = ref(''), status = ref('全部'), loading = ref(false);
const classDlg = ref(false), stuDlg = ref(false), profileDlg = ref(false);
const editingClass = ref<number | null>(null), editingStu = ref<number | null>(null);
const classForm = reactive({ name: '', major: '' });
const stuForm = reactive({ no: '', name: '', direction: '配网作业', progress: 0, status: '未开始' });
const profile = ref<{ student: StudentItem; grades: SubmissionItem[]; logs: any[] } | null>(null);

async function loadClasses() {
  classes.value = await classApi.list();
  if (!cur.value && classes.value.length) cur.value = classes.value[0].id;
  await loadStudents();
}
async function loadStudents() {
  if (!cur.value) { students.value = []; total.value = 0; return; }
  loading.value = true;
  try {
    const r = await studentApi.list({ class_id: cur.value, q: keyword.value, status: status.value, page: page.value, size: size.value });
    students.value = r.list; total.value = r.total;
  } finally { loading.value = false; }
}
function selectClass(id: number) { cur.value = id; page.value = 1; loadStudents(); }
function openClass(c?: ClassItem) {
  editingClass.value = c?.id ?? null;
  classForm.name = c?.name ?? ''; classForm.major = c?.major ?? '';
  classDlg.value = true;
}
async function saveClass() {
  if (!classForm.name.trim()) return ElMessage.warning('班级名称必填');
  if (editingClass.value) await classApi.update(editingClass.value, { ...classForm });
  else await classApi.create({ ...classForm });
  ElMessage.success(editingClass.value ? '班级已更新' : '班级已创建');
  classDlg.value = false; await loadClasses();
}
async function removeClass(c: ClassItem) {
  await ElMessageBox.confirm(`确认删除班级「${c.name}」？班级下须无学员。`, '删除确认', { type: 'warning' });
  await classApi.remove(c.id);
  ElMessage.success('班级已删除'); cur.value = null; await loadClasses();
}
function openStu(s?: StudentItem) {
  editingStu.value = s?.id ?? null;
  Object.assign(stuForm, s ? { no: s.no, name: s.name, direction: s.direction, progress: s.progress, status: s.status }
    : { no: '', name: '', direction: '配网作业', progress: 0, status: '未开始' });
  stuDlg.value = true;
}
async function saveStu() {
  if (!stuForm.no || !stuForm.name || !cur.value) return ElMessage.warning('学号、姓名、班级必填');
  if (editingStu.value) await studentApi.update(editingStu.value, { ...stuForm });
  else await studentApi.create({ no: stuForm.no, name: stuForm.name, class_id: cur.value, direction: stuForm.direction });
  ElMessage.success(editingStu.value ? '学员信息已更新' : '学员已添加');
  stuDlg.value = false; await loadStudents(); await loadClasses();
}
async function removeStu(s: StudentItem) {
  await ElMessageBox.confirm(`确认移除学员「${s.name}」？`, '移除确认', { type: 'warning' });
  await studentApi.remove(s.id);
  ElMessage.success('学员已移除'); await loadStudents(); await loadClasses();
}
async function openProfile(s: StudentItem) {
  profile.value = await studentApi.profile(s.id);
  profileDlg.value = true;
}
onMounted(loadClasses);
</script>

<template>
  <div>
    <div class="page-head"><h2>班级与学员管理</h2><span class="sub">链路一：建班 → 导入学员 → 增删改查 → 数据范围隔离</span></div>
    <FlowSteps query="按 head_teacher_id 读取所带班级" action="班级 / 学员 CRUD 走服务端鉴权" result="名单分页刷新 + 写入 audit_logs" />
    <div class="panel">
      <div class="panel-h">班级列表<span class="sp"><el-button type="primary" size="small" @click="openClass()">+ 新建班级</el-button></span></div>
      <el-table :data="classes" size="small" highlight-current-row @row-click="(r: ClassItem) => selectClass(r.id)">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="班级" width="140" />
        <el-table-column prop="major" label="专业方向" />
        <el-table-column prop="head_name" label="班主任" width="110" />
        <el-table-column prop="student_count" label="学员数" width="90" />
        <el-table-column prop="created_at" label="创建时间" width="160" />
        <el-table-column label="操作" width="150">
          <template #default="{ row }"><el-button link type="primary" @click.stop="openClass(row)">编辑</el-button><el-button link type="danger" @click.stop="removeClass(row)">删除</el-button></template>
        </el-table-column>
      </el-table>
    </div>
    <div class="panel">
      <div class="panel-h">学员名单<span class="sp">当前班级 ID：{{ cur ?? '—' }}</span></div>
      <div class="bar">
        <el-input v-model="keyword" placeholder="搜索姓名 / 学号" style="width:200px" clearable @keyup.enter="page = 1; loadStudents()" />
        <el-select v-model="status" style="width:130px" @change="page = 1; loadStudents()">
          <el-option v-for="s in ['全部', '正常', '进度偏慢', '需关注', '未开始']" :key="s" :label="s" :value="s" />
        </el-select>
        <el-button @click="page = 1; loadStudents()">查询</el-button>
        <el-button type="primary" class="sp" @click="openStu()">+ 添加学员</el-button>
      </div>
      <el-table :data="students" size="small" v-loading="loading" empty-text="暂无学员">
        <el-table-column prop="no" label="学号" width="130" />
        <el-table-column prop="name" label="姓名" width="100" />
        <el-table-column prop="direction" label="岗位方向" width="130" />
        <el-table-column prop="progress" label="进度" width="80"><template #default="{ row }">{{ row.progress }}%</template></el-table-column>
        <el-table-column prop="status" label="状态" width="110"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="last_study" label="最近学习" width="130" />
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button link type="primary" @click="openStu(row)">编辑</el-button>
            <el-button link type="primary" @click="openProfile(row)">档案</el-button>
            <el-button link type="danger" @click="removeStu(row)">移除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="tbl-foot"><el-pagination background layout="total, prev, pager, next" :total="total" v-model:current-page="page" v-model:page-size="size" @current-change="loadStudents" /></div>
    </div>

    <el-dialog v-model="classDlg" :title="editingClass ? '编辑班级' : '新建班级'" width="440">
      <el-form label-width="90px">
        <el-form-item label="班级名称"><el-input v-model="classForm.name" /></el-form-item>
        <el-form-item label="专业方向"><el-input v-model="classForm.major" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="classDlg = false">取消</el-button><el-button type="primary" @click="saveClass">保存</el-button></template>
    </el-dialog>
    <el-dialog v-model="stuDlg" :title="editingStu ? '编辑学员' : '添加学员'" width="460">
      <el-form label-width="90px">
        <el-form-item label="学号"><el-input v-model="stuForm.no" :disabled="!!editingStu" /></el-form-item>
        <el-form-item label="姓名"><el-input v-model="stuForm.name" /></el-form-item>
        <el-form-item label="岗位方向"><el-input v-model="stuForm.direction" /></el-form-item>
        <el-form-item label="进度"><el-input-number v-model="stuForm.progress" :min="0" :max="100" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="stuForm.status"><el-option v-for="s in ['正常', '进度偏慢', '需关注', '未开始']" :key="s" :label="s" :value="s" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="stuDlg = false">取消</el-button><el-button type="primary" @click="saveStu">保存</el-button></template>
    </el-dialog>
    <el-dialog v-model="profileDlg" title="一人一档" width="640">
      <template v-if="profile">
        <div class="note">{{ profile.student.name }} · {{ profile.student.no }} · {{ profile.student.class_name }} · 进度 {{ profile.student.progress }}%</div>
        <el-table :data="profile.grades" size="small" empty-text="暂无成绩">
          <el-table-column prop="task_title" label="任务" />
          <el-table-column prop="score" label="成绩" width="90" />
          <el-table-column prop="graded_at" label="批阅时间" width="160" />
        </el-table>
      </template>
    </el-dialog>
  </div>
</template>
