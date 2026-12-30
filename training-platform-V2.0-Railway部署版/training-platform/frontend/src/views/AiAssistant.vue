<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { aiApi, platformApi, type AIModelItem, type MajorItem } from '@/api';

const models = ref<AIModelItem[]>([]);
const majors = ref<MajorItem[]>([]);
const drafts = ref<Array<{ id: number; title: string; version_no: number; status: string; created_at: string }>>([]);
const topic = ref('10kV配电线路故障处理');
const majorCode = ref('DISTRIBUTION_OAM');
const duration = ref(90);
const modelCode = ref('');
const requirements = ref('兼顾理论讲解、典型案例、虚拟仿真实训和课堂测验；安全操作内容需提示教师依据现行规程审核。');
const loading = ref(false);
const saving = ref(false);
const lessonJson = ref('');
const taskId = ref<number | null>(null);
const selectedMajor = computed(() => majors.value.find((m) => m.code === majorCode.value));
const lessonTitle = computed(() => {
  try { return JSON.parse(lessonJson.value)?.title || topic.value; } catch { return topic.value; }
});

async function load() {
  try {
    const [m, p, d] = await Promise.all([aiApi.models(), platformApi.majors(), aiApi.drafts()]);
    models.value = m; majors.value = p; drafts.value = d;
    if (!modelCode.value) modelCode.value = m.find((x) => x.isDefault)?.code || m[0]?.code || '';
    if (!p.some((x) => x.code === majorCode.value) && p.length) majorCode.value = p[0].code;
  } catch (e: any) { ElMessage.warning(e?.message || 'AI配置或基础数据加载失败'); }
}
async function generate() {
  if (!topic.value.trim()) return ElMessage.warning('请填写课程主题');
  loading.value = true; taskId.value = null;
  try {
    const result = await aiApi.generateLesson({ topic: topic.value, major_code: majorCode.value, duration_minutes: duration.value, model: modelCode.value || undefined, requirements: requirements.value });
    lessonJson.value = JSON.stringify(result.lesson, null, 2);
    taskId.value = result.task_id;
    ElMessage.success(`已生成教案草稿（任务 ${result.task_id}），请审核编辑`);
  } catch (e: any) { ElMessage.error(e?.message || '教案生成失败'); }
  finally { loading.value = false; }
}
async function saveDraft() {
  let content: unknown;
  try { content = JSON.parse(lessonJson.value); }
  catch { return ElMessage.error('当前编辑内容不是有效 JSON，请检查后再保存'); }
  saving.value = true;
  try {
    const result = await aiApi.saveLessonDraft({ title: String((content as any)?.title || topic.value), major_code: majorCode.value, content });
    ElMessage.success(`已保存草稿，版本 V${result.version_no}`);
    drafts.value = await aiApi.drafts();
  } catch (e: any) { ElMessage.error(e?.message || '保存失败'); }
  finally { saving.value = false; }
}
onMounted(load);
</script>

<template>
  <div class="ai-page">
    <div class="page-head"><h2>AI 智能备课中心</h2><span class="sub">多模型兼容 · 专业知识驱动 · 教师审核编辑</span></div>
    <el-alert title="AI生成内容默认保存为草稿。涉及电力安全、规程条款和操作步骤的内容，必须由教师依据学校现行有效标准审核后使用。" type="warning" :closable="false" show-icon class="mb" />
    <div class="grid">
      <section class="panel form-panel">
        <div class="panel-h">教学需求</div>
        <el-form label-position="top">
          <el-form-item label="课程主题"><el-input v-model="topic" placeholder="例如：10kV配电线路故障处理" /></el-form-item>
          <el-form-item label="所属专业">
            <el-select v-model="majorCode" style="width:100%" placeholder="选择专业">
              <el-option v-for="m in majors" :key="m.code" :label="m.name" :value="m.code" />
            </el-select>
          </el-form-item>
          <el-form-item label="课时（分钟）"><el-input-number v-model="duration" :min="10" :max="480" :step="5" style="width:100%" /></el-form-item>
          <el-form-item label="模型">
            <el-select v-model="modelCode" style="width:100%" placeholder="默认模型">
              <el-option v-for="m in models" :key="m.code" :label="`${m.code} · ${m.model}`" :value="m.code" />
            </el-select>
            <div v-if="!models.length" class="hint">尚未配置模型。请在后端 .env 中设置 AI_BASE_URL、AI_MODEL、AI_API_KEY，或 AI_MODELS_JSON。</div>
          </el-form-item>
          <el-form-item label="教学要求"><el-input v-model="requirements" type="textarea" :rows="4" maxlength="3000" show-word-limit /></el-form-item>
          <el-button type="primary" :loading="loading" :disabled="!models.length" @click="generate">✦ AI 生成教学设计</el-button>
        </el-form>
        <div class="hint mt">{{ selectedMajor?.description || '专业资料可在知识库模块持续扩充。' }}</div>
      </section>
      <section class="panel result-panel">
        <div class="panel-h">教案编辑区 <span class="sp"><el-tag v-if="taskId" type="success" effect="plain">任务 #{{ taskId }}</el-tag></span></div>
        <el-input v-model="lessonJson" type="textarea" :rows="25" resize="vertical" placeholder="AI生成的结构化教案将在这里显示；也可以直接编辑 JSON 内容。" />
        <div class="actions">
          <el-button type="primary" :disabled="!lessonJson" :loading="saving" @click="saveDraft">保存为教案草稿</el-button>
          <el-button :disabled="!lessonJson" @click="lessonJson = ''">清空编辑区</el-button>
        </div>
        <div class="hint">当前编辑器保存结构化 JSON，后续可升级为可视化章节编辑器和课程环节拖拽编辑。</div>
      </section>
    </div>
    <section class="panel drafts">
      <div class="panel-h">我的 AI 教案草稿 <span class="sp"><el-button link type="primary" @click="load">刷新</el-button></span></div>
      <el-table :data="drafts" size="small" empty-text="暂无已保存草稿">
        <el-table-column prop="title" label="教案名称" min-width="220" />
        <el-table-column label="版本" width="90"><template #default="s">V{{ s.row.version_no }}</template></el-table-column>
        <el-table-column prop="status" label="状态" width="100" />
        <el-table-column prop="created_at" label="创建时间" min-width="160" />
      </el-table>
    </section>
  </div>
</template>

<style scoped>
.grid{display:grid;grid-template-columns:minmax(300px,0.8fr) minmax(420px,1.2fr);gap:14px;align-items:start}.panel{min-width:0}.mb{margin-bottom:14px}.mt{margin-top:12px}.hint{font-size:12px;color:var(--t3);line-height:1.7;margin-top:6px}.actions{display:flex;gap:8px;margin:12px 0}.drafts{margin-top:14px}
@media(max-width:900px){.grid{grid-template-columns:1fr}}
</style>
