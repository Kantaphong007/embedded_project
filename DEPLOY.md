# การ Deploy ขึ้น VPS

Deploy ทั้งระบบด้วย Docker Compose บน VPS เครื่องเดียว: PostgreSQL + backend + หน้าเว็บ + HTTPS อัตโนมัติ
ESP32 จะคุยกับ backend ผ่าน `https://<โดเมนของคุณ>/api/device/*`

```text
                 อินเทอร์เน็ต
                      |
              :80 / :443 (Caddy)
                      |
        +-------------+--------------+
        |                            |
   /api/* -> backend:3000       ที่เหลือ -> ไฟล์ static ของหน้าเว็บ
                      |
                   db:5432  (ไม่เปิด port ออกนอกเครื่อง)
```

> **จะ deploy บน Google Cloud?** ขั้นตอนเฉพาะของ GCP (สร้าง VM, static IP, firewall,
> swap สำหรับ e2-micro และการคุมค่าใช้จ่าย) อยู่ใน [DEPLOY_GCP.md](DEPLOY_GCP.md)
> ส่วนไฟล์ compose และการตั้งค่าทั้งหมดใช้ชุดเดียวกันกับเอกสารนี้

## สิ่งที่ต้องมีก่อน

- VPS ที่ลง Docker Engine + Docker Compose plugin แล้ว (RAM 1 GB ก็พอ)
- โดเมนที่ชี้ **A record** มาที่ IP ของ VPS เรียบร้อยแล้ว
- เปิด port `80` และ `443` ทั้ง TCP และ UDP (Caddy ใช้ HTTP/3)

ต้องตั้ง DNS ให้เสร็จ **ก่อน** รัน compose ไม่อย่างนั้น Let's Encrypt จะออกใบรับรองให้ไม่ผ่าน

## ขั้นตอน

```bash
git clone <repo> && cd embedded_project
cp .env.example .env
```

แก้ `.env` ให้ครบทุกค่า โดยเฉพาะ 3 ค่านี้ที่ห้ามใช้ค่าตัวอย่าง:

```bash
# สร้างรหัสผ่านฐานข้อมูลและกุญแจ JWT แบบสุ่ม
openssl rand -base64 32   # -> POSTGRES_PASSWORD
openssl rand -base64 48   # -> JWT_SECRET
```

`DOMAIN` และ `ACME_EMAIL` ต้องเป็นค่าจริง แล้วจึงสั่ง:

```bash
docker compose up -d --build
```

ตอนเริ่ม container backend จะรัน `prisma migrate deploy` ให้เองก่อนเปิดรับ request
(รันซ้ำได้ทุกครั้งที่ deploy เพราะ migration ที่เคยรันแล้วจะถูกข้าม)

ตรวจว่าขึ้นครบ:

```bash
docker compose ps
curl https://<โดเมนของคุณ>/api/health
# {"ok":true,"database":"up","timestamp":"..."}
```

## สร้างผู้ใช้และอุปกรณ์ชุดแรก

ผู้ใช้สมัครบัญชี PATIENT ได้จากหน้า login รวมถึงเมื่อสแกน QR ของกล่อง
รายการยา ตารางยา ประวัติ และคำสั่งถูกจำกัดตามเจ้าของบัญชี บัญชี ADMIN ยังคงสร้างโดยผู้ดูแล
ต้องรัน migrations ทั้ง device_setup และ account_commands ก่อนเปิด backend ใหม่
หน้าเว็บ production ไม่แสดงบัญชี demo และไม่ใช้ข้อมูลจำลองเมื่อ API ล้มเหลว

Compose ตั้ง `TZ=Asia/Bangkok` ให้ backend เพื่อให้ตารางยารายวันตรงกับเวลาไทย
API ประวัติการจ่ายยาต้องใช้ JWT ส่วนการส่งผลจากอุปกรณ์ต้องใช้ API key
เมื่อฐานข้อมูลไม่พร้อม `/api/health` จะตอบ HTTP 503

ตรวจ build และการยืนยันตัวตนก่อน deploy:

```bash
cd backend
npm run build
node test/deployment-smoke.cjs
```

การทดสอบนี้ใช้ฐานข้อมูลจำลองและเปิด HTTP เฉพาะ localhost ชั่วคราว

```bash
docker compose exec \
  -e SEED_USER_EMAIL=you@example.com \
  -e SEED_USER_PASSWORD='รหัสผ่านที่ตั้งเอง' \
  -e SEED_DEVICE_API_KEY="$(openssl rand -base64 24 | tr -d '/+=')" \
  backend node dist/prisma/seed.js
```

จดค่า **API Key** ที่พิมพ์ออกมา แล้วเอาไปใส่ใน `secrets.h` ของ ESP32

> ถ้าไม่ส่ง env มา ตอน `NODE_ENV=production` สคริปต์จะ**สุ่มรหัสผ่านและ API Key ให้เอง
> แล้วพิมพ์ออกหน้าจอครั้งเดียว** จะไม่ตกไปใช้ค่าตัวอย่างที่อยู่ใน git เด็ดขาด
>
> seed จะสร้างข้อมูลยาตัวอย่างมาด้วย ถ้าไม่ต้องการให้ลบทิ้งจากหน้าเว็บภายหลัง

## ตั้งค่า ESP32 ให้ชี้มาที่ VPS

ใน `smart-pill-dispenser/ESP32_Main/secrets.h`:

```c
#define SERVER_BASE_URL "https://pillbox.example.com"   // ไม่ต้องมี / ปิดท้าย
#define DEVICE_API_KEY  "<API Key ที่ได้จาก seed>"
```

firmware ตรวจใบรับรองด้วย **ISRG Root X1** ของ Let's Encrypt ที่ฝังอยู่ใน `ESP32_Main/certs.h` แล้ว
จึงใช้กับโดเมนที่ออกใบรับรองโดย Let's Encrypt ได้ทันที

**ถ้าใช้ผู้ออกใบรับรองรายอื่น** (เช่นวางหลัง Cloudflare หรือใช้ใบรับรองภายในองค์กร)
ต้องเปลี่ยน `certs.h` เป็น root CA ของรายนั้น ดาวน์โหลด PEM มาแล้วแปลงเป็นรูปแบบเดียวกัน
ไม่อย่างนั้นเครื่องจะเชื่อมต่อไม่ได้และขึ้น `sync ล้มเหลว (HTTP -1)`

### เรื่องนาฬิกากับ TLS

TLS ตรวจอายุใบรับรองจากนาฬิกา ถ้าเวลาเพี้ยนจะเชื่อมต่อไม่ผ่านทุกครั้ง
firmware หาเวลาตามลำดับนี้ให้เองแล้ว: นาฬิการะบบ → DS1307 (มีถ่านสำรอง) → NTP
เครื่องที่ยังไม่เคยตั้ง RTC เลยจะขอเวลาจาก NTP ก่อนหนึ่งครั้ง จึงต้องให้เครื่องออกอินเทอร์เน็ตได้

## อัปเดตเวอร์ชันใหม่

```bash
git pull
docker compose up -d --build
```

migration ใหม่จะถูกรันอัตโนมัติตอน container เริ่ม

## สำรองฐานข้อมูล

ข้อมูลอยู่ใน Docker volume `db_data` การ `docker compose down` **ไม่ลบ** ข้อมูล
แต่ `docker compose down -v` **ลบทั้งหมด** ให้ระวัง

```bash
# สำรอง
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > backup-$(date +%F).sql.gz

# กู้คืน
gunzip -c backup-2026-09-17.sql.gz | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

ตั้ง cron ให้รันคำสั่งสำรองทุกวันและเก็บไฟล์ไว้นอก VPS ด้วย

## ดู log และแก้ปัญหา

```bash
docker compose logs -f backend    # ดู request ที่ ESP32 ยิงเข้ามา
docker compose logs -f web        # ดูการขอใบรับรองของ Caddy
docker compose restart backend
```

| อาการ | สาเหตุที่พบบ่อย |
|---|---|
| Caddy ขอใบรับรองไม่ผ่าน | DNS ยังไม่ชี้มาที่ VPS หรือ port 80 ถูกบล็อก |
| `/api/health` ตอบ `database: down` | `POSTGRES_*` ใน `.env` ไม่ตรงกับที่ container db ใช้ (ลองลบ volume แล้ว seed ใหม่) |
| backend ไม่ยอมเริ่ม | `JWT_SECRET` สั้นกว่า 32 ตัวอักษร หรือยังไม่ได้ตั้ง |
| ESP32 ขึ้น `sync ล้มเหลว (HTTP 401)` | `DEVICE_API_KEY` ไม่ตรงกับในฐานข้อมูล |
| ESP32 ขึ้น `sync ล้มเหลว (HTTP -1)` | ใบรับรองไม่ตรงกับ `certs.h` หรือนาฬิกาเครื่องยังไม่ถูกตั้ง |
| ESP32 ขึ้น `รอตั้งนาฬิกาก่อนเชื่อมต่อ HTTPS` | RTC ยังไม่เคยตั้งเวลาและยังต่อ NTP ไม่ได้ |

## หมายเหตุด้านความปลอดภัย

- `db` และ `backend` ไม่เปิด port ออกนอกเครื่อง เข้าถึงได้ผ่าน Caddy ทางเดียว
- หน้าเว็บกับ API อยู่โดเมนเดียวกัน จึงไม่ต้องเปิด CORS (ค่าเริ่มต้นบน production คือปิด)
- backend รันด้วยผู้ใช้ `node` ไม่ใช่ root
- **API Key ของอุปกรณ์คือสิ่งเดียวที่กั้นไม่ให้คนอื่นสั่งจ่ายยาหรือปลอมประวัติ** —
  ต้องสุ่มใหม่เสมอตอน deploy และห้าม commit `secrets.h` ขึ้น git
- ยังไม่มีการจำกัดจำนวนครั้งการเรียก (rate limit) ที่ `/api/auth/login` —
  ถ้าเปิดใช้งานกับผู้ใช้จริงหลายคน ควรเพิ่ม `@nestjs/throttler` หรือจำกัดที่ Caddy

## บัญชีผู้ใช้ทั่วไปและผู้ดูแลระบบ

- สมัครสมาชิกผ่านเว็บจะได้บัญชี `PATIENT` เสมอ ใช้หน้า **กล่องยาของฉัน** สำหรับกล่องที่จับคู่กับบัญชีตัวเอง ไม่มีปุ่มพิมพ์ QR และเรียก API ฉลากโดยตรงไม่ได้
- บัญชี `ADMIN` เข้าสู่หน้ารวมกล่องทันทีหลัง login และเห็นเฉพาะเมนู **จัดการกล่องทั้งหมด** (`/admin/devices`) ดูทุกกล่องพร้อมเจ้าของ สถานะ และเวลาติดต่อล่าสุด ค้นหา/กรอง ลงทะเบียนกล่องใหม่ แก้ชื่อ ยกเลิกการจับคู่ และพิมพ์ QR ได้ แม้กล่องจะจับคู่กับผู้ใช้คนอื่นอยู่
- กดการ์ดกล่องหรือ **เปิดฉลาก QR** เพื่อเปิด `/admin/devices/:id/label` ของเครื่องนั้น แล้วเลือกพิมพ์สติกเกอร์ / บันทึก PDF หน้าผู้ใช้ทั่วไป เช่น ตารางยาและกล่องยาของฉัน จะพาแอดมินกลับหน้ารวมกล่อง
- การพิมพ์ QR ไม่เปลี่ยนเจ้าของกล่อง การจับคู่จาก QR ยังคงตรวจเจ้าของเดิมตามปกติ

สร้างบัญชีแอดมินแยกจากบัญชีผู้ใช้ทั่วไปบนเซิร์ฟเวอร์ โดยตั้ง environment variables `ADMIN_EMAIL`, `ADMIN_PASSWORD` (อย่างน้อย 12 ตัวอักษร) และ `ADMIN_NAME` (ไม่บังคับ) แล้วรันจากโฟลเดอร์ backend:

```bash
npm run admin:create
# หลัง build / บน production:
npm run admin:create:prod
# Docker Compose โดยส่ง env จาก shell เข้า container:
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD -e ADMIN_NAME backend node dist/prisma/create-admin.js
```

คำสั่งนี้ไม่สร้างข้อมูลยาตัวอย่าง ไม่แก้รหัสผ่านแอดมินเดิม และไม่ยกระดับบัญชีผู้ใช้ทั่วไปที่ใช้อีเมลเดียวกัน ใช้หน้า login เดียวกันสำหรับทั้งสองบทบาท ไม่ต้องแก้ schema หรือเพิ่ม migration สำหรับฟีเจอร์นี้

แอดมินลงทะเบียนกล่องด้วย Station MAC แล้วบันทึก API key ที่แสดงหลังสร้างไปใส่ `DEVICE_API_KEY` ในเฟิร์มแวร์ จากนั้นเปิด **พิมพ์ QR** บนโดเมนจริงและเลือก **พิมพ์สติกเกอร์ / บันทึก PDF** ฉลากใช้ Wi-Fi `PillBox_XXXXXX` และรหัส HMAC เฉพาะเครื่อง ตรงกับเฟิร์มแวร์ที่ตั้ง `SETUP_AP_FIXED_CREDENTIALS = false` ต้องแฟลชเฟิร์มแวร์ดังกล่าวก่อนใช้งานฉลาก

ตรวจสิทธิ์และ setup flow:

```bash
cd backend
node --test test/admin-devices.cjs test/device-setup.cjs test/account-scope.cjs
node test/admin-http.cjs
```


## รูปทรงและขนาดเม็ดยา (Optional)

ฟอร์มเพิ่ม/แก้ไขยามี dropdown ข้างชื่อยา เลือกได้ 4 ประเภท: ทรงกลมขนาดไม่เกิน 8 mm, 13 mm, 15 mm หรือทรงรีขนาดไม่เกิน 25 mm เลือก **ไม่ระบุ** เพื่อเว้นว่างหรือล้างค่าได้ โดยเทียบขนาดกับด้านที่กว้างหรือยาวที่สุดของเม็ดยา

ระบบใช้ `Medication.pill_size_mm` เป็นรหัสหมวด: `8`, `13`, `15` หมายถึงทรงกลมตามขนาดสูงสุด และ `25` หมายถึงทรงรีไม่เกิน 25 mm API รับเฉพาะ 4 ค่านี้หรือ `null` จำนวนเม็ดต่อครั้งและคำสั่งจ่ายยาไม่เปลี่ยน ค่าเก่าที่ไม่ตรงตัวเลือกยังแสดงเป็นขนาดเดิม และต้องเลือกประเภทใหม่หรือไม่ระบุเมื่อแก้ไข

ก่อนเริ่ม backend เวอร์ชันนี้ ให้รัน `npm run prisma:migrate:deploy` ในโฟลเดอร์ backend เพื่อเพิ่มคอลัมน์ nullable `Medication.pill_size_mm` ผ่าน migration `202609210002_medication_size` แล้ว build/deploy ตามปกติ รายการยาเดิมมีค่านี้เป็น `null` การเปลี่ยนช่องตัวเลขเป็น dropdown ใช้คอลัมน์เดิม ไม่ต้องเพิ่ม migration อีก
