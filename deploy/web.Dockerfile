# อิมเมจเดียวทำสองหน้าที่: build หน้าเว็บ แล้วให้ Caddy เสิร์ฟ static + proxy /api ไป backend
# build context คือโฟลเดอร์ embedded_project (ดู docker-compose.yml)

FROM node:20-slim AS builder

WORKDIR /app

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./

# ปล่อยว่างไว้ = หน้าเว็บเรียก /api บนโดเมนเดียวกัน จึงไม่ต้องตั้งค่า CORS เลย
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build

# ---------- runtime ----------
FROM caddy:2-alpine

COPY --from=builder /app/dist /srv
COPY deploy/Caddyfile /etc/caddy/Caddyfile
