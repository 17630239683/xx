# syntax=docker/dockerfile:1
# Railway 单容器部署：Express 同时提供 /api 与 Vue 静态页面。
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/
RUN npm ci --prefix backend
RUN npm ci --prefix frontend
COPY backend ./backend
COPY frontend ./frontend
COPY package.json ./
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    DB_PATH=/data/training.db \
    FRONT_DIST=/app/frontend/dist
WORKDIR /app
COPY backend/package*.json ./backend/
RUN npm ci --omit=dev --prefix backend && npm cache clean --force
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/scripts ./backend/scripts
COPY --from=build /app/frontend/dist ./frontend/dist
EXPOSE 3001
CMD ["node", "--no-warnings", "backend/dist/index.js"]
