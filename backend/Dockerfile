# ---------- build ----------
# ใช้ node:20-slim (Debian) ไม่ใช่ alpine เพราะ bcrypt มี prebuilt binary ให้ glibc
# ส่วน alpine (musl) ต้อง compile จาก source ซึ่งช้าและพังง่าย
FROM node:22-slim AS builder

# Prisma ต้องใช้ openssl ในการสร้าง query engine
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

# prisma generate + tsc (คอมไพล์ทั้ง src และ prisma/seed.ts)
RUN npm run build

# ---------- runtime ----------
FROM node:22-slim AS runner

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production

WORKDIR /app

# ติดตั้งเฉพาะ dependencies ที่ใช้ตอนรัน (prisma CLI อยู่ใน dependencies เพราะต้องใช้ migrate deploy)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma ./prisma
# สร้าง Prisma Client ใหม่ในอิมเมจนี้ ให้ตรงกับ node_modules ชุดที่จะใช้จริง
RUN npx prisma generate

COPY --from=builder /app/dist ./dist
COPY docker-entrypoint.sh ./
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

# รันด้วยผู้ใช้ที่ไม่ใช่ root
USER node

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/src/main.js"]
