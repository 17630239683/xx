# 电力数智化培训平台 · 源码工程

> 结论：这是可编译、可运行、可继续开发的全栈源码工程，不是原型页面。
> 权限校验在服务端（JWT + RBAC），数据落 SQLite 文件，前端为 Vue3 组件层。

## 1. 工程定位

| 维度 | 本工程 | 原型（teacher-training-platform，端口 8080） |
|---|---|---|
| 视图 | 13 个 Vue SFC + TS 类型 | innerHTML 字符串拼页 |
| 路由 | vue-router + `meta.roles` 守卫 | `go(id)` 字符串分发 |
| 状态 | Pinia + 服务端 API | 全局变量 + localStorage |
| 权限 | 服务端 `auth` / `roles()` / `scope()` | 前端白名单 |
| 数据 | SQLite 9 张表 + schema/seed | 内置样例常量 |
| 构建 | `tsc` + `vue-tsc` + `vite build` | 无 |
| 运行 | Express 单端口 3001 托管前端 + REST API | 静态服务 |

## 2. 技术栈与版本

| 层 | 选型 | 版本 |
|---|---|---|
| 前端 | Vue3 / TypeScript / Vite / Pinia / vue-router / Element Plus / axios | 3.5 / 5.x / 6.x / 3.0 / 4.5 / 2.9 / 1.7 |
| 后端 | Express / TypeScript / jsonwebtoken / `node:sqlite` | 5.x / 5.x / 9.x / Node 22 内置 |
| 工程 | 根 package.json + scripts/*.mjs（原生 Node，无额外构建工具） | — |

环境要求：Node ≥ 22（`node:sqlite` 为实验特性，启动已带 `--no-warnings`）。无需 MySQL、无需 Docker。

## 3. 目录结构

```
training-platform/
├─ README.md                      # 本文件：工程说明
├─ package.json                   # 工程级命令入口
├─ .gitignore / .env 示例
├─ scripts/
│   ├─ dev.mjs                    # 开发并行启动（API 3001 + Vite 5173）
│   ├─ start.mjs                  # 生产构建 + 单端口启动
│   ├─ verify.mjs                 # 14 项交付自检（含真实 API 冒烟）
│   └─ pack.mjs                   # 源码交付打包（排除依赖与产物）
├─ backend/
│   ├─ scripts/schema.sql         # 9 张表建表语句
│   ├─ scripts/seed.sql           # 种子数据
│   ├─ src/index.ts               # Express 装配、API 汇总、前端静态托管
│   ├─ src/db.ts / db-init.ts     # 连接、q/q1/run/audit、初始化
│   ├─ src/middleware/auth.ts     # JWT 解析 + roles() + scope() 数据范围
│   ├─ src/routes/                # auth / classes / teaching / admin / builder（备课建课与素材库）
│   └─ src/types/sqlite.d.ts      # 内置模块类型声明
├─ frontend/
│   ├─ vite.config.ts / tsconfig.json / index.html
│   └─ src/  api/ router/ stores/ views/（teacher/CourseBuilder.vue、teacher/Resources.vue、AiAssistant.vue 等）components/ layout/ types/ styles/
└─ docs/运行与接口说明.html        # 面向评审的运行、接口与权限说明
```

## 4. 一键命令

| 命令 | 作用 |
|---|---|
| `npm run setup` | 装前后端依赖 + 初始化数据库（幂等） |
| `npm run dev` | 开发模式：API 3001，Vite 5173，`/api` 已代理 |
| `npm run build` | 后端 `tsc` + 前端 `vue-tsc` 与 `vite build` |
| `npm start` | 生产模式：构建后单端口 3001 |
| `npm run verify` | 14 项交付自检（需服务已启动） |
| `npm run pack` | 生成 `training-platform-源码工程.zip` 交付包 |

首次部署顺序：`npm run setup` → `npm run build` → `npm start` → `npm run verify`。

## 5. 账号与权限控制点

| 角色 | 账号 | 密码 | 菜单 | 数据范围 |
|---|---|---|---|---|
| 授课教师 | teacher / teacher2 | 123456 | 5 项 | 仅 `head_teacher_id` 本班 |
| 学员 | student / student2 | 123456 | 3 项 | 仅 `user_id` 本人 |
| 管理员 | admin | 123456 | 7 项 | 全校 |

| 控制层 | 实现 | 拦截结果 |
|---|---|---|
| 认证 | `auth` 中间件解析 Bearer Token | 401 未登录 |
| 角色 | `roles('teacher','admin')` | 403 角色越权 |
| 数据范围 | `scope()` 注入 `class_id` / `user_id` 条件 | 查不到他人数据 |
| 前端 | 路由 `meta.roles` + 菜单过滤 | 体验层，不作为安全边界 |

写操作统一 `{code,message,data}` 响应，全部落 `audit_logs`，字段口径固定：时间 / 操作人 / 角色 / 环节 / 对象 / 结果。

## 6. 数据库与接口

11 张表：`users` `classes` `students` `courses` `tasks` `submissions` `approvals` `announcements` `audit_logs` `resources` `course_sections`（`courses.lesson_code` 为老库升级字段）。

| 模块 | 接口 | 角色约束 |
|---|---|---|
| 认证 | POST `/api/auth/login`、`/logout`；GET `/me` | 公开 / 登录 |
| 班级 | GET/POST `/api/classes`；PUT/DELETE `/api/classes/:id` | 写：teacher、admin |
| 学员 | GET/POST `/api/students`；PUT/DELETE `/api/students/:id`；GET `/api/students/:id/profile` | 写：teacher、admin |
| 教学 | GET/POST `/api/courses`、`/api/tasks`；GET `/api/my-tasks` | my-tasks：student |
| 提交批阅 | GET/POST `/api/submissions`；PUT `/api/submissions/:id/grade` | 提交：student；批阅：teacher、admin |
| 审批公告 | GET/POST `/api/approvals`；POST `/api/approvals/:id/handle`；GET/POST `/api/announcements` | 处理/发布：admin |
| 备课建课 | GET/POST/DELETE `/api/resources`、`GET /api/resources/file/:id`；GET/POST/PUT/DELETE `/api/sections`、`PUT /api/sections/:id/move`、`POST /api/sections/compose`；POST `/api/courses/:id/publish` | 写：teacher、admin；学员整组不开放 |
| 管理 | GET `/api/users`；GET `/api/audit-logs`；GET `/api/dashboard` | users：admin |

四条代表链路：① 建班 → 学员 CRUD → 名单刷新与留痕；② 发布课程/任务 → 学员提交（重复提交 409）→ 四维加权批阅（红线一票否决）；③ 审批通过/驳回（理由必填）→ 全校公告 → 三端工作台联动；④ 上传素材 → 备课绑定 6 环节（上移下移/AI 一键组课）→ 发布到班级生成授课码 → 三段式留痕。

## 7. 交付自检结果

`npm run verify` 覆盖：源码结构、编译产物、无原型残留依赖、健康检查、401 / 403 / 409 / 400 拦截、三角色 JWT、教师 2 班 vs 管理员 4 班的数据范围隔离、班级 CRUD 闭环、驳回理由必填、KPI 与审计留痕、备课建课与素材库结构、素材上传与环节 CRUD 闭环、前端静态托管。当前 16 项全通过。

## 8. 扩展点与需核实

| 项 | 现状 | 需核实 / 处理方式 |
|---|---|---|
| 统一认证 | 本地账号 + JWT | 接入统一认证 / 国网目录的方式；`JWT_SECRET` 用开发默认值 |
| 数据库 | SQLite 文件 | 迁移 MySQL / 达梦需调整 `schema.sql` 与 `db.ts` 占位符 |
| 页面范围 | 14 个业务页面 + 登录/工作台；侧栏按「教学准备/教学实施/考核评价/智能辅助/系统管理」分组 | 其余页面按同一 `api → router → views` 模式扩展 |
| AI 一键组课 | 内置标准模板拆分 6 环节（演示逻辑） | 生产接入垂类大模型与题库的方式需核实 |
| 素材上传 | base64 落 `backend/data/uploads`，单文件 15MB 上限 | 生产对象存储 / 断点续传 / 病毒扫描方案需核实 |
| 配置 | `backend/.env.example` | 复制为 `.env` 后按环境调整端口与密钥 |

生产部署前须修改 `JWT_SECRET`、配置 HTTPS 与反向代理、明确数据库备份策略。


## V2.0 源码升级说明

本分支增加数据库迁移框架、五大专业初始化、多模型 AI Provider、三端角色工作台和 AI 智能备课草稿。

### 数据库迁移

执行 `npm --prefix backend run db:init` 会先确保原有 SQLite schema 存在，再按 `backend/scripts/migrations/*.sql` 顺序执行未应用迁移，并记录到 `schema_migrations`。迁移文件按版本追加，不要修改已经在学校环境执行过的历史迁移。升级前请备份 `backend/data/training.db`。

### AI 模型配置

复制 `backend/.env.example` 的 AI 配置到实际服务端环境。单模型配置使用 `AI_BASE_URL`、`AI_MODEL`、`AI_API_KEY`；多模型可设置 `AI_MODELS_JSON`。当前 Provider 支持 OpenAI Chat Completions 兼容协议，模型密钥仅保留在服务端。没有配置模型时，AI 生成接口会明确返回 503，不会使用模板伪装真实生成。

### AI 备课

教师/管理员进入「AI 智能备课中心」，选择专业、课时和模型后生成结构化教案。内容可编辑 JSON 并保存为草稿；正式发布流程仍需教师审核。安全操作内容必须以学校现行有效规程为准。

### 新增 API

- `GET /api/v1/majors`：五大专业列表
- `GET /api/v1/ai/models`：已配置模型列表（不返回密钥）
- `POST /api/v1/ai/lesson/generate`：AI 教案生成
- `POST /api/v1/ai/lesson/drafts`：保存教案草稿
- `GET /api/v1/ai/lesson/drafts`：查询我的教案草稿
- `GET /api/v1/ai/tasks/:id`：查询 AI 任务

### 当前边界

本轮建立的是可运行的第一版 Provider 与 AI 备课闭环。知识库文档解析、Embedding/RAG、真正的可视化教案编辑器、第三方仿真协议、PostgreSQL 生产迁移及完整组织级数据隔离仍属于后续迭代，不应视为已经完成。

## Railway 公网测试部署（V2.0）

本仓库已提供 `Dockerfile`、`railway.json` 和 `.dockerignore`。采用单容器部署：Express 提供 `/api/*` 接口并托管 Vue `frontend/dist`，浏览器通过同源 `/api` 访问后端。

### Railway 配置步骤

1. 将本项目完整源码推送到 GitHub 仓库（建议 Private），在 Railway 的 `electric-school-training-platform` Project 中选择 `New` → `GitHub Repo`，授权并选择该仓库。
2. Railway 会读取仓库根目录的 `railway.json` 和 `Dockerfile` 自动构建。无需分别创建前端、后端服务。
3. 在服务的 `Settings` → `Volumes` 新建 Volume，挂载路径填写 **`/data`**。数据库路径已设置为 `/data/training.db`；不要把数据库放在容器临时文件系统。
4. 在服务 `Variables` 中确认 `NODE_ENV=production`、`DB_PATH=/data/training.db`、`FRONT_DIST=/app/frontend/dist`、`PORT=3001`（Railway 会注入 PORT；应用会优先读取注入值）。如需 AI 备课，再按下方 AI 模型配置设置模型变量。
5. 在 `Settings` → `Networking` → `Public Networking` 生成域名。部署健康检查地址为 `/api/health`。
6. 部署完成后访问 `https://你的域名/api/health`，应返回 JSON 且 `code` 为 `0`；再打开根域名进入平台。

### AI 模型环境变量

可在 Railway Variables 中设置 `AI_MODELS_JSON`（多模型配置）或按 `.env.example` 设置单模型环境变量。密钥只在 Railway Variables 中填写，不要提交到 Git 仓库或发到聊天中。

### 重要安全提示

- 当前演示种子账号默认密码为 `123456`（teacher、student、admin 等）。**公网开放前必须修改/禁用演示账号并设置强密码**；当前版本的演示种子账号由数据库初始化逻辑创建，若要用于真实公网演示，建议先在受控环境完成账号口令更换，再开放域名。
- SQLite 适合小规模测试和单实例部署；不要横向扩展多个副本共用同一个 SQLite 文件。正式生产建议评估 PostgreSQL 等数据库迁移。
- Railway 免费额度/试用余额和服务休眠策略由 Railway 账户套餐决定。
- 迁移前请备份现有数据库。Volume 首次挂载为空时应用会初始化表结构和演示数据；后续部署会复用 Volume 中的数据库。
