<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useRouter } from 'vue-router';
import { courseApi, resourceApi, sectionApi, classApi } from '@/api';
import FlowSteps from '@/components/FlowSteps.vue';
import type { CourseItem, ResourceItem, SectionItem } from '@/types';

const router = useRouter();
const courses = ref<CourseItem[]>([]), classes = ref<{ id: number; name: string }[]>([]);
const sections = ref<SectionItem[]>([]), resources = ref<ResourceItem[]>([]);
const courseId = ref<number | null>(null), activeId = ref<number | null>(null);
const previewDlg = ref(false), addDlg = ref(false);
const form = reactive({ name: '', minutes: 10, type: 'PPT讲解', resource_id: null as number | null });
const addForm = reactive({ name: '', minutes: 10, type: 'PPT讲解' });
const TYPES = ['PPT讲解', '3D动画', '仿真实训', '随堂测验', '课后练习', '微课'];

const current = computed(() => courses.value.find((c) => c.id === courseId.value) || null);
const active = computed(() => sections.value.find((s) => s.id === activeId.value) || null);
const totalMinutes = computed(() => sections.value.reduce((a, s) => a + s.minutes, 0));

async function loadCourses() {
  const [c, cl] = await Promise.all([courseApi.list(), classApi.list()]);
  courses.value = c as CourseItem[]; classes.value = cl;
  if (!courseId.value && c.length) courseId.value = (c[0] as CourseItem).id;
}
async function loadSections() {
  if (!courseId.value) { sections.value = []; return; }
  sections.value = await sectionApi.list(courseId.value);
  if (!active.value) activeId.value = sections.value[0]?.id ?? null;
  syncForm();
}
async function loadResources() { resources.value = await resourceApi.list(); }
async function reload() { await Promise.all([loadSections(), loadResources()]); }
function syncForm() {
  const s = active.value;
  if (!s) return;
  form.name = s.name; form.minutes = s.minutes; form.type = s.type; form.resource_id = s.resource_id;
}
function select(id: number) { activeId.value = id; syncForm(); }

async function saveSection() {
  if (!active.value) return;
  await sectionApi.update(active.value.id, { name: form.name, minutes: form.minutes, type: form.type, resource_id: form.resource_id });
  ElMessage.success('环节配置已保存，课程结构已刷新');
  await reload();
}
async function bindResource(r: ResourceItem) {
  if (!active.value) return ElMessage.warning('请先选择左侧一个环节');
  form.resource_id = r.id;
  await sectionApi.update(active.value.id, { ...form });
  ElMessage.success(`已绑定素材「${r.name}」到当前环节`);
  await reload();
}
async function unbind() {
  if (!active.value) return;
  form.resource_id = null;
  await sectionApi.update(active.value.id, { ...form });
  ElMessage.success('已解除素材绑定');
  await reload();
}
async function move(dir: 'up' | 'down') {
  if (!active.value) return;
  await sectionApi.move(active.value.id, dir);
  await reload();
}
async function removeSection() {
  if (!active.value) return;
  await ElMessageBox.confirm(`确认删除环节「${active.value.name}」？`, '删除环节', { type: 'warning' });
  await sectionApi.remove(active.value.id);
  ElMessage.success('环节已删除，结构自动重排');
  activeId.value = null;
  await reload();
}
async function addSection() {
  if (!courseId.value || !addForm.name) return ElMessage.warning('请填写环节名称');
  await sectionApi.create({ course_id: courseId.value, ...addForm });
  ElMessage.success('环节已新增'); addDlg.value = false; addForm.name = '';
  await reload();
}
async function compose() {
  if (!courseId.value) return;
  await ElMessageBox.confirm('按标准模板重建本课程 6 个环节，现有环节将被替换。继续？', '标准模板组课', { type: 'warning' });
  const r = await sectionApi.compose(courseId.value);
  ElMessage.success(`已生成 ${r.count} 环节 / ${r.minutes} 分钟（内置标准模板）`);
  activeId.value = null;
  await reload();
}
async function publish() {
  if (!courseId.value) return;
  const r = await courseApi.publish(courseId.value);
  ElMessage.success(`已发布到班级：授课码 ${r.code}，${r.sections} 环节，覆盖 ${r.students} 名学员`);
  await loadCourses();
}
function showCode() {
  const code = (current.value as unknown as { lesson_code?: string })?.lesson_code;
  ElMessage.info(code ? `当前授课码：${code}` : '尚未生成授课码，请先点击「发布到班级」');
}
async function customUpload(opt: any) {
  const f: File = opt.file;
  if (f.size > 15 * 1024 * 1024) { ElMessage.error('单文件不得超过 15MB'); return opt.onError?.('too large'); }
  const ext = f.name.split('.').pop()?.toLowerCase() || '';
  const type = ['ppt', 'pptx'].includes(ext) ? 'PPT' : ['doc', 'docx', 'pdf', 'xls', 'xlsx'].includes(ext) ? '文档'
    : ['mp4', 'avi', 'mov', 'webm'].includes(ext) ? '视频' : ['png', 'jpg', 'jpeg', 'gif'].includes(ext) ? '图片' : '其他';
  const content: string = await new Promise((resolve, reject) => {
    const rd = new FileReader(); rd.onload = () => resolve(String(rd.result)); rd.onerror = reject; rd.readAsDataURL(f);
  });
  try {
    await resourceApi.upload({ name: f.name, type, content, size: `${(f.size / 1024 / 1024).toFixed(1)} MB` });
    ElMessage.success('素材已上传，可在下方素材库绑定'); opt.onSuccess?.({});
    await loadResources();
  } catch (e) { opt.onError?.(e); }
}
onMounted(async () => { await loadCourses(); await reload(); });
</script>

<template>
  <div>
    <div class="page-head"><h2>备课建课</h2><span class="sub">新建课程 → 配置 6 环节 → 绑定素材 → 发布到班级</span></div>
    <FlowSteps query="读取本人课程、环节结构与素材库" action="环节增删改 / 绑定素材 / 标准模板组课 / 发布" result="课程结构刷新 + 授课码 + 审计留痕" />

    <div class="panel course-bar">
      <div class="cb-left">
        <b>《新建课程》· 待编辑</b>
        <el-select v-model="courseId" size="small" style="width:230px" @change="activeId = null; reload()">
          <el-option v-for="c in courses" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
        <span class="kv">章 <b>{{ sections.length }}</b> 环节</span>
        <span class="kv">计划课时 <b>{{ totalMinutes }}</b> 分钟</span>
        <span class="kv">适用范围 <b>{{ current?.category || '配网运检' }}</b></span>
      </div>
      <div class="cb-right">
        <el-button size="small" @click="previewDlg = true">预览授课</el-button>
        <el-button size="small" @click="showCode">生成授课码</el-button>
        <el-button size="small" type="primary" @click="publish">发布到班级</el-button>
      </div>
    </div>

    <div class="grid3">
      <!-- 左：课程结构 -->
      <div class="panel col">
        <div class="panel-h">课程结构 · {{ sections.length }} 环节<span class="sp"><el-button size="small" text type="primary" @click="addDlg = true">+ 添加环节</el-button></span></div>
        <div class="sec" v-for="s in sections" :key="s.id" :class="{ on: s.id === activeId }" @click="select(s.id)">
          <span class="no">{{ String(s.seq).padStart(2, '0') }}</span>
          <div class="sec-txt"><b>{{ s.name }}</b><small>{{ s.minutes }} 分钟 · {{ s.type }}</small></div>
          <span class="tag" :class="{ done: s.resource_id }">{{ s.resource_id ? '已配置' : '未绑定' }}</span>
        </div>
        <div class="sum">课内合计 {{ totalMinutes }} 分钟 · 计划课时 90 分钟 <span v-if="totalMinutes !== 90">（差额 {{ totalMinutes - 90 }} 分钟）</span></div>
        <div class="tip">草稿自动保存 · 版本历史</div>
      </div>

      <!-- 中：环节配置 -->
      <div class="panel col">
        <div class="panel-h">环节配置<span class="sp"><el-button size="small" text @click="unbind">移除素材绑定</el-button></span></div>
        <div class="blue-card" v-if="active">
          <small>{{ current?.name }} · 第 {{ active.seq }} 环节 · 预览</small>
          <h3>{{ active.name }}</h3>
          <ul><li>带电体电位最高，先建立主绝缘屏障</li><li>遮蔽范围超出人体活动范围 0.4m 以上</li><li>三相导线逐一遮蔽，不得留有裸露间隙</li></ul>
          <span class="bc-foot">PPT 32 页 · 授课 10.3.2 条款配套讲解</span>
        </div>
        <el-form label-width="88px" size="small" v-if="active" class="cfg">
          <el-form-item label="环节名称"><el-input v-model="form.name" /></el-form-item>
          <el-form-item label="环节时长"><el-input-number v-model="form.minutes" :min="1" :max="480" /> <span class="unit">分钟</span></el-form-item>
          <el-form-item label="环节类型"><el-select v-model="form.type" style="width:100%"><el-option v-for="t in TYPES" :key="t" :label="t" :value="t" /></el-select></el-form-item>
          <el-form-item label="绑定素材"><el-select v-model="form.resource_id" clearable placeholder="选择素材库资源" style="width:100%"><el-option v-for="r in resources" :key="r.id" :label="`${r.name}（${r.type}）`" :value="r.id" /></el-select></el-form-item>
        </el-form>
        <div class="ops" v-if="active">
          <el-button size="small" @click="move('up')">上移</el-button>
          <el-button size="small" @click="move('down')">下移</el-button>
          <el-button size="small" text type="danger" @click="removeSection">删除环节</el-button>
          <el-button size="small" type="primary" class="sp" @click="saveSection">保存配置</el-button>
        </div>
        <el-empty v-else description="请先选择左侧环节" :image-size="60" />
      </div>

      <!-- 右：AI 与素材库 -->
      <div class="panel col">
        <div class="ai-box">
          <div class="panel-h">✦ AI 智能备课<span class="sp"><small>真实模型生成</small></span></div>
          <p>根据专业、主题和课时生成结构化教案，教师可编辑并保存草稿。</p>
          <el-button size="small" type="primary" style="width:100%" @click="router.push('/ai')">进入 AI 智能备课</el-button>
          <el-button size="small" plain style="width:100%;margin:8px 0 0" @click="compose">使用六环节标准模板</el-button>
          <small class="ai-note">标准模板仅用于快速搭建环节，不调用大模型。</small>
        </div>
        <div class="panel-h" style="margin-top:14px">素材库 · 点素材绑定当前环节</div>
        <div class="res" v-for="r in resources" :key="r.id" @click="bindResource(r)">
          <span class="ri" :class="r.type">{{ r.type.slice(0, 2) }}</span>
          <div class="rt"><b>{{ r.name }}</b><small>{{ r.size || r.type }}</small></div>
          <span class="rlink">绑定 ›</span>
        </div>
        <el-upload class="up" :http-request="customUpload" :show-file-list="false" accept=".ppt,.pptx,.doc,.docx,.pdf,.mp4,.png,.jpg,.xls,.xlsx">
          <el-button size="small" style="width:100%">↑ 上传新素材</el-button>
        </el-upload>
        <div class="tip">发布后自动沉淀：课程包 · 学习任务 · 随堂测验，学员端当天可见。</div>
      </div>
    </div>

    <el-dialog v-model="addDlg" title="新增环节" width="420">
      <el-form label-width="88px" size="small">
        <el-form-item label="环节名称"><el-input v-model="addForm.name" /></el-form-item>
        <el-form-item label="时长"><el-input-number v-model="addForm.minutes" :min="1" :max="480" /></el-form-item>
        <el-form-item label="类型"><el-select v-model="addForm.type" style="width:100%"><el-option v-for="t in TYPES" :key="t" :label="t" :value="t" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="addDlg = false">取消</el-button><el-button type="primary" @click="addSection">新增</el-button></template>
    </el-dialog>
    <el-dialog v-model="previewDlg" title="预览授课" width="460">
      <p class="pv-h">{{ current?.name }} · {{ sections.length }} 环节 / {{ totalMinutes }} 分钟</p>
      <div class="pv" v-for="s in sections" :key="s.id">{{ String(s.seq).padStart(2, '0') }} · {{ s.name }} <span>{{ s.minutes }} 分钟 · {{ s.resource_name || '未绑定素材' }}</span></div>
    </el-dialog>
  </div>
</template>

<style scoped>
.course-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px}
.cb-left{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.cb-left b{font-size:14px}.cb-right{margin-left:auto;display:flex;gap:8px}
.kv{font-size:12px;color:var(--t2)}.kv b{color:var(--theme)}
.grid3{display:grid;grid-template-columns:250px minmax(360px,1fr) 260px;gap:12px;align-items:start}
.col{margin-bottom:0;min-height:420px}
.sec{display:flex;align-items:center;gap:8px;padding:9px 8px;border:1px solid var(--line);border-radius:8px;margin-bottom:7px;cursor:pointer;background:#fff}
.sec:hover{border-color:#93B4FB}.sec.on{border-color:var(--theme);background:var(--theme-light)}
.no{font-size:11px;color:var(--t3);width:22px;flex:none}
.sec-txt{flex:1;min-width:0}.sec-txt b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sec-txt small{font-size:10.5px;color:var(--t3)}
.tag{font-size:10px;color:var(--orange);flex:none}.tag.done{color:var(--green)}
.sum{background:#F0FDF4;border:1px solid #BBF7D0;color:#15803D;border-radius:7px;padding:8px 10px;font-size:12px;margin-top:10px}
.tip{font-size:10.5px;color:var(--t3);margin-top:10px;line-height:1.6}
.blue-card{background:linear-gradient(135deg,#1D4ED8,#2563EB);color:#fff;border-radius:10px;padding:16px;margin-bottom:14px}
.blue-card small{font-size:11px;opacity:.8}.blue-card h3{font-size:18px;margin:6px 0 10px}
.blue-card ul{padding-left:18px;font-size:12px;line-height:1.9;opacity:.95}
.bc-foot{display:block;font-size:10.5px;opacity:.75;margin-top:10px}
.cfg{margin-top:4px}.unit{font-size:12px;color:var(--t2);margin-left:6px}
.ops{display:flex;gap:6px;align-items:center;margin-top:10px}.ops .sp{margin-left:auto}
.ai-box{background:var(--theme-light);border:1px solid #DBE7FF;border-radius:9px;padding:12px}
.ai-box p{font-size:11.5px;color:var(--t2);line-height:1.7;margin-bottom:10px}
.ai-note{display:block;font-size:10px;color:var(--t3);margin-top:7px}
.res{display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid var(--line);cursor:pointer}
.res:hover{background:var(--theme-light)}
.ri{width:26px;height:26px;border-radius:6px;background:#E0E7FF;color:#3730A3;font-size:10px;display:flex;align-items:center;justify-content:center;flex:none}
.ri.PPT{background:#E0E7FF;color:#3730A3}.ri.文档{background:#DCFCE7;color:#15803D}.ri.视频{background:#FEF3C7;color:#B45309}.ri.题库{background:#F3E8FF;color:#7C3AED}
.rt{flex:1;min-width:0}.rt b{display:block;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rt small{font-size:10px;color:var(--t3)}
.rlink{font-size:10.5px;color:var(--theme);flex:none}
.up{margin-top:12px}.up :deep(.el-upload){width:100%}
.pv-h{font-size:13px;font-weight:600;margin-bottom:10px}
.pv{display:flex;justify-content:space-between;font-size:12px;padding:7px 0;border-bottom:1px solid var(--line)}
.pv span{color:var(--t3)}
@media(max-width:1100px){.grid3{grid-template-columns:1fr}.col{min-height:auto}}
</style>
