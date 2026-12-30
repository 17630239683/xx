<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { useUserStore } from '@/stores/user';
import { authApi } from '@/api';

const router = useRouter();
const store = useUserStore();
const username = ref('teacher');
const password = ref('123456');
const loading = ref(false);
const err = ref('');
const accounts = [
  { role: '授课教师', user: 'teacher', desc: '建班 / 发布 / 批阅', color: '#2563EB' },
  { role: '学员', user: 'student', desc: '学习 / 提交 / 档案', color: '#16A34A' },
  { role: '管理员', user: 'admin', desc: '审批 / 公告 / 治理', color: '#7C3AED' },
];
function pick(u: string) { username.value = u; password.value = '123456'; err.value = ''; }
async function submit() {
  err.value = '';
  if (!username.value || !password.value) { err.value = '请输入账号与密码'; return; }
  loading.value = true;
  try {
    const u = await store.login(username.value.trim(), password.value);
    // 校验服务端返回的身份，前端守卫与后端 RBAC 同源
    const me = await authApi.me();
    if (me.role !== u.role) throw new Error('身份校验异常');
    ElMessage.success(`登录成功：${me.name}（${me.org}）`);
    router.replace('/dashboard');
  } catch (e: any) { err.value = e?.message || '登录失败'; }
  finally { loading.value = false; }
}
</script>

<template>
  <div class="shell">
    <section class="brand">
      <div class="blogo"><span>⚡</span> 电力数智化培训平台</div>
      <div class="bmain">
        <div class="kicker">SOURCE EDITION · V1.0</div>
        <h1>营配技能虚实联动<br>教学与考核一体化</h1>
        <p>Vue3 + TypeScript 前端 · Node + Express 服务端 · SQLite 持久化<br>服务端 RBAC 鉴权，三角色数据范围隔离</p>
        <div class="bstats">
          <div><b>3</b><span>类权限角色</span></div><div><b>9</b><span>张数据表</span></div><div><b>3</b><span>条代表链路</span></div>
        </div>
      </div>
      <svg class="art" viewBox="0 0 250 220" fill="none" stroke="#fff" stroke-width="2">
        <path d="M10 200h230M40 200 62 40h18l22 160M40 200l44-160M120 200l-58-160M62 40h18M52 90h38M46 140h50M42 175h58"/>
        <path d="M62 40 125 200M80 40 125 200M150 200l18-120h16l18 120M150 200l34-120M202 200l-34-120M168 80h16M160 130h32M155 170h42"/>
        <path d="M0 62h250M0 62q62 28 125 0T250 62" opacity=".7"/>
      </svg>
      <div class="bfoot">演示环境 · 本地 SQLite 数据库 · 账号密码仅用于原型演示</div>
    </section>
    <section class="form-side">
      <div class="card">
        <h2>账号登录</h2>
        <p class="sub">服务端校验账号与角色，按角色加载菜单与数据范围</p>
        <div class="roles">
          <div v-for="a in accounts" :key="a.user" class="role" :class="{ on: username === a.user }" @click="pick(a.user)">
            <i :style="{ background: a.color }"></i><b>{{ a.role }}</b><small>{{ a.desc }}</small>
          </div>
        </div>
        <el-form label-position="top" @keyup.enter="submit">
          <el-form-item label="账号"><el-input v-model="username" placeholder="请输入账号" size="large" /></el-form-item>
          <el-form-item label="密码"><el-input v-model="password" type="password" show-password placeholder="请输入密码" size="large" /></el-form-item>
          <el-button type="primary" size="large" class="btn" :loading="loading" @click="submit">登 录</el-button>
        </el-form>
        <div class="err">{{ err }}</div>
        <div class="hint">
          <b>演示账号（密码统一 123456）</b><br>
          <code>teacher</code> 授课教师 · <code>student</code> 学员 · <code>admin</code> 管理员<br>
          另有 <code>teacher2</code> / <code>student2</code> 用于验证同角色数据隔离。
        </div>
      </div>
      <div class="foot">电力数智化培训平台 · 源码工程版 | 前端 Vue3+TS+Vite · 后端 Express+SQLite</div>
    </section>
  </div>
</template>

<style scoped>
.shell{display:flex;min-height:100vh}
.brand{width:46%;background:linear-gradient(150deg,#10275B,#1D4ED8 62%,#3B82F6);color:#fff;padding:48px 54px;display:flex;flex-direction:column;position:relative;overflow:hidden}
.brand::after{content:"";position:absolute;right:-140px;bottom:-180px;width:520px;height:520px;border-radius:50%;background:rgba(255,255,255,.055)}
.blogo{font-weight:700;font-size:16px;position:relative;z-index:1}
.blogo span{color:#FDE68A}
.bmain{margin:auto 0;position:relative;z-index:1;max-width:480px}
.kicker{font-size:12px;letter-spacing:3px;color:#BFDBFE;margin-bottom:18px}
.bmain h1{font-size:36px;line-height:1.35}
.bmain p{color:#DBEAFE;font-size:14px;margin-top:16px;line-height:2}
.bstats{display:flex;gap:30px;margin-top:36px;padding-top:22px;border-top:1px solid rgba(255,255,255,.18)}
.bstats b{display:block;font-size:24px}.bstats span{font-size:12px;color:#BFDBFE}
.art{position:absolute;right:40px;bottom:80px;width:250px;height:220px;opacity:.2}
.bfoot{font-size:12px;color:#BFDBFE;position:relative;z-index:1}
.form-side{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 24px}
.card{width:400px;max-width:100%}
.card h2{font-size:24px}.sub{color:var(--t2);font-size:13px;margin:8px 0 24px}
.roles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:24px}
.role{border:1px solid var(--line);border-radius:9px;padding:12px 8px;text-align:center;cursor:pointer;background:#fff}
.role.on{border-color:var(--theme);background:var(--theme-light)}
.role i{display:block;width:20px;height:4px;border-radius:2px;margin:0 auto 8px}
.role b{display:block;font-size:13px}.role small{display:block;color:var(--t3);font-size:11px;margin-top:3px}
.btn{width:100%;margin-top:4px}
.err{min-height:20px;color:var(--red);font-size:12.5px;margin-top:8px}
.hint{margin-top:16px;padding:12px 14px;background:var(--theme-light);border:1px solid #DBE7FF;border-radius:9px;font-size:12px;color:#3B5BDB;line-height:2}
code{background:#fff;border-radius:4px;padding:1px 5px;font-family:Consolas,monospace}
.foot{margin-top:30px;font-size:11.5px;color:var(--t3);text-align:center;line-height:1.9}
@media(max-width:900px){.brand{display:none}.form-side{min-height:100vh}}
</style>
