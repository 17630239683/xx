<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { courseApi, taskApi, classApi } from '@/api';
import StatusTag from '@/components/StatusTag.vue';
import FlowSteps from '@/components/FlowSteps.vue';
import type { CourseItem, TaskItem, ClassItem } from '@/types';

const courses = ref<CourseItem[]>([]), tasks = ref<TaskItem[]>([]), classes = ref<ClassItem[]>([]);
const courseDlg = ref(false), taskDlg = ref(false);
const courseForm = reactive({ name: '', category: '配网运检', class_id: null as number | null, due_at: '' });
const taskForm = reactive({ title: '', type: '学习任务', class_id: null as number | null, course_id: null as number | null, due_at: '' });

async function load() {
  const [c, t, cl] = await Promise.all([courseApi.list(), taskApi.list(), classApi.list()]);
  courses.value = c; tasks.value = t; classes.value = cl;
}
async function publishCourse() {
  if (!courseForm.name || !courseForm.class_id) return ElMessage.warning('课程名称与班级必填');
  await courseApi.create({ ...courseForm, class_id: courseForm.class_id });
  ElMessage.success('课程已发布，学员端可见'); courseDlg.value = false; await load();
}
async function publishTask() {
  if (!taskForm.title || !taskForm.class_id) return ElMessage.warning('任务标题与对象班级必填');
  const r = await taskApi.create({ ...taskForm, class_id: taskForm.class_id, course_id: taskForm.course_id || undefined });
  ElMessage.success(`任务已发布，生成 ${r.todo} 条学员待办`); taskDlg.value = false; await load();
}
onMounted(load);
</script>

<template>
  <div>
    <div class="page-head"><h2>课程与任务</h2><span class="sub">链路二：组课发布 → 学员端待办 → 提交 → 批阅入档</span></div>
    <FlowSteps query="读取本人所带班级与已有课程" action="发布课程 / 任务，服务端校验班级归属" result="生成学员待办 + 审计留痕" />
    <div class="panel">
      <div class="panel-h">课程列表<span class="sp"><el-button type="primary" size="small" @click="courseDlg = true">+ 发布课程</el-button></span></div>
      <el-table :data="courses" size="small" empty-text="暂无课程">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="课程名称" />
        <el-table-column prop="category" label="分类" width="120" />
        <el-table-column prop="class_name" label="对象班级" width="120" />
        <el-table-column prop="teacher_name" label="授课教师" width="110" />
        <el-table-column prop="task_count" label="任务数" width="90" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
        <el-table-column prop="due_at" label="截止" width="160" />
      </el-table>
    </div>
    <div class="panel">
      <div class="panel-h">教学任务<span class="sp"><el-button type="primary" size="small" @click="taskDlg = true">+ 布置任务</el-button></span></div>
      <el-table :data="tasks" size="small" empty-text="暂无任务">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="title" label="任务" />
        <el-table-column prop="type" label="类型" width="110" />
        <el-table-column prop="class_name" label="对象班级" width="120" />
        <el-table-column prop="submit_count" label="已提交" width="90" />
        <el-table-column prop="due_at" label="截止" width="160" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><StatusTag :value="row.status" /></template></el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="courseDlg" title="发布课程" width="460">
      <el-form label-width="90px">
        <el-form-item label="课程名称"><el-input v-model="courseForm.name" /></el-form-item>
        <el-form-item label="分类"><el-input v-model="courseForm.category" /></el-form-item>
        <el-form-item label="对象班级"><el-select v-model="courseForm.class_id" style="width:100%"><el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" /></el-select></el-form-item>
        <el-form-item label="截止时间"><el-input v-model="courseForm.due_at" placeholder="YYYY-MM-DD HH:mm" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="courseDlg = false">取消</el-button><el-button type="primary" @click="publishCourse">发布</el-button></template>
    </el-dialog>
    <el-dialog v-model="taskDlg" title="布置教学任务" width="460">
      <el-form label-width="90px">
        <el-form-item label="任务标题"><el-input v-model="taskForm.title" /></el-form-item>
        <el-form-item label="类型"><el-select v-model="taskForm.type" style="width:100%"><el-option v-for="t in ['学习任务', '课后练习', '理论考试', '技能考评']" :key="t" :label="t" :value="t" /></el-select></el-form-item>
        <el-form-item label="对象班级"><el-select v-model="taskForm.class_id" style="width:100%"><el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" /></el-select></el-form-item>
        <el-form-item label="关联课程"><el-select v-model="taskForm.course_id" clearable style="width:100%"><el-option v-for="c in courses" :key="c.id" :label="c.name" :value="c.id" /></el-select></el-form-item>
        <el-form-item label="截止时间"><el-input v-model="taskForm.due_at" placeholder="YYYY-MM-DD HH:mm" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="taskDlg = false">取消</el-button><el-button type="primary" @click="publishTask">发布</el-button></template>
    </el-dialog>
  </div>
</template>
