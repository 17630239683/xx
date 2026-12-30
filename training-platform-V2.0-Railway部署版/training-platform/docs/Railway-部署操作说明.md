# Railway 部署操作说明

## 部署架构

- Railway 单服务、Dockerfile 构建。
- Node.js 22 运行 Express API 与 Vue 静态页面。
- HTTP 端口由 `process.env.PORT` 提供；Railway 负责 HTTPS 域名和入口转发。
- SQLite 文件固定为 `/data/training.db`，必须挂载 Railway Volume 到 `/data`。
- 健康检查：`GET /api/health`。

## 操作步骤

1. 将 `training-platform` 目录下的全部文件推送到 GitHub（建议私有仓库）。
2. Railway Project `electric-school-training-platform` → `New` → `GitHub Repo` → 选择仓库。
3. 等待 Docker 构建和部署。
4. 服务 `Settings` → `Volumes` → Add Volume → Mount Path `/data`。
5. `Variables` 中设置 `DB_PATH=/data/training.db`、`FRONT_DIST=/app/frontend/dist`。`PORT` 由 Railway 自动注入；Docker 默认值为 3001。
6. `Settings` → `Networking` → Generate Domain。
7. 验证 `/api/health` 和平台登录页面。

## 注意事项

- 不需要单独部署前端服务；前端通过 Express 同源托管。
- 不要把 SQLite 放在未挂载的容器文件系统中，否则重建/替换实例时数据不保证保留。
- 当前演示账号默认密码 `123456`，公开分享域名前必须更换密码或禁用演示账号。
- 当前 SQLite 方案只建议单实例测试，不建议多副本并发写入。
- 真实 AI 备课需要在 Railway Variables 中配置可访问的模型服务地址、模型名和 API Key；未配置时 AI 接口会返回未配置提示，不会伪造生成结果。
