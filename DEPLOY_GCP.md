# Deploy บน Google Cloud (Compute Engine)

สร้าง VM หนึ่งเครื่องแล้วรัน `docker-compose.yml` ชุดเดิม — โครงสร้างและไฟล์ทั้งหมดเหมือน
[DEPLOY.md](DEPLOY.md) ทุกอย่าง เอกสารนี้เพิ่มเฉพาะส่วนที่เป็นของ GCP โดยตรง

ทำได้ทั้งผ่านหน้าเว็บ Console และผ่าน `gcloud` CLI ด้านล่างมีทั้งสองแบบ

## สรุปขั้นตอน

1. จองที่อยู่ IP แบบ static
2. สร้าง VM (Debian 12)
3. เปิด firewall port 80/443
4. ชี้ DNS ของโดเมนมาที่ IP นั้น
5. SSH เข้า VM แล้วรันสคริปต์เตรียมเครื่อง
6. `docker compose up -d --build`

---

## 1. จอง static IP

**สำคัญมาก** IP ที่แถมมากับ VM เป็นแบบ ephemeral จะ**เปลี่ยนทุกครั้งที่ปิด-เปิดเครื่อง**
ถ้า IP เปลี่ยน DNS จะชี้ผิด เว็บล่ม และ ESP32 ต่อไม่ได้

**Console:** VPC network → IP addresses → Reserve external static address
เลือก Region ให้ตรงกับที่จะสร้าง VM, Type = Regional

**gcloud:**

```bash
gcloud compute addresses create pillbox-ip --region=us-central1
gcloud compute addresses describe pillbox-ip --region=us-central1 --format='get(address)'
```

> ที่อยู่ IPv4 ภายนอกมีค่าใช้จ่ายแยกต่างหากจากตัว VM และ **ไม่รวมอยู่ใน free tier**
> ตรวจราคาปัจจุบันที่ [Pricing calculator](https://cloud.google.com/products/calculator) ก่อนสร้าง

## 2. สร้าง VM

**Console:** Compute Engine → VM instances → Create instance
- Region/Zone: ดูหัวข้อ "เลือก region" ด้านล่าง
- Machine type: `e2-micro` (free tier) หรือ `e2-small` ถ้าอยากสบายกว่า
- Boot disk: Debian 12 (bookworm), Standard persistent disk 30 GB
- Firewall: ติ๊ก **Allow HTTP traffic** และ **Allow HTTPS traffic**
- Network interfaces → External IPv4 address: เลือก `pillbox-ip` ที่จองไว้

**gcloud:**

```bash
gcloud compute instances create pillbox \
  --zone=us-central1-a \
  --machine-type=e2-micro \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-standard \
  --address=pillbox-ip \
  --tags=http-server,https-server
```

### เลือก region

| | free tier | ระยะเวลาตอบกลับจากไทย |
|---|---|---|
| `us-central1`, `us-west1`, `us-east1` | ได้ (e2-micro 1 เครื่อง/เดือน) | ~200 ms |
| `asia-southeast1` (สิงคโปร์) | ไม่ได้ | ~30 ms |

ระบบนี้ ESP32 ถามทุก 60 วินาที และหน้าเว็บก็ไม่ได้ใช้ถี่ **ความหน่วงจึงแทบไม่มีผล**
ถ้าเน้นประหยัดให้เลือก region ของ free tier ถ้าอยากให้หน้าเว็บลื่นขึ้นค่อยย้ายไปสิงคโปร์

### เรื่อง RAM ของ e2-micro

`e2-micro` มี RAM ประมาณ 1 GB ซึ่ง **ไม่พอสำหรับ build หน้าเว็บ** (vite คอมไพล์โมดูลกว่า 1,400 ตัว)
ถ้า build ตรงๆ จะโดน OOM killer ฆ่ากลางคัน

สคริปต์เตรียมเครื่องในขั้นตอนที่ 5 **สร้าง swap 2 GB ให้อัตโนมัติ** ซึ่งแก้ปัญหานี้ได้
(build จะช้าลงแต่ผ่าน) ถ้าไม่อยากรอนาน ใช้ `e2-small` (RAM มากกว่า) แล้วจ่ายตามจริงแทน

## 3. เปิด firewall

GCP ปิดทุก port โดยปริยาย การติ๊ก Allow HTTP/HTTPS ตอนสร้าง VM เปิดให้แค่ **TCP** 80/443

Caddy เปิด HTTP/3 ไว้ด้วยซึ่งใช้ **UDP** 443 ถ้าไม่เปิดก็ยังใช้งานได้ปกติเพราะเบราว์เซอร์
จะถอยไปใช้ TCP เอง แต่ถ้าอยากได้ HTTP/3 ให้เพิ่มกฎนี้:

```bash
gcloud compute firewall-rules create allow-http3 \
  --allow=udp:443 \
  --target-tags=https-server \
  --description="HTTP/3 (QUIC) สำหรับ Caddy"
```

ตรวจว่ากฎ TCP มีครบ:

```bash
gcloud compute firewall-rules list --filter="name~'http'"
```

## 4. ชี้ DNS

ที่ผู้ให้บริการโดเมนของคุณ สร้าง **A record** ชี้มาที่ static IP ที่จองไว้

```bash
# ตรวจว่า DNS กระจายแล้วหรือยัง (ต้องได้ IP ของ VM)
dig +short pillbox.example.com
```

**รอจนกว่า `dig` จะตอบ IP ที่ถูกต้องก่อน** แล้วค่อยไปขั้นตอนถัดไป
ถ้ารัน compose ตอน DNS ยังไม่พร้อม Caddy จะขอใบรับรองไม่ผ่าน และ Let's Encrypt มีลิมิต
จำนวนครั้งที่ขอซ้ำได้ต่อสัปดาห์

## 5. เตรียมเครื่อง

```bash
gcloud compute ssh pillbox --zone=us-central1-a
```

(หรือกดปุ่ม SSH ในหน้า Console ก็ได้)

บน VM:

```bash
git clone <repo> && cd <repo>
bash embedded_project/deploy/gcp-vm-setup.sh
```

สคริปต์จะติดตั้ง Docker, สร้าง swap 2 GB, และจำกัดขนาด log ของ container
(ดิสก์มีแค่ 30 GB ถ้าไม่จำกัด log ของ container ที่รันยาวๆ จะกินจนเต็ม)

จากนั้น **logout แล้ว SSH เข้าใหม่** เพื่อให้สิทธิ์กลุ่ม `docker` มีผล

## 6. รันระบบ

```bash
cd embedded_project
cp .env.example .env
nano .env
```

ใส่ค่าให้ครบ โดยเฉพาะ:

```bash
openssl rand -base64 32   # -> POSTGRES_PASSWORD
openssl rand -base64 48   # -> JWT_SECRET
```

แล้วสั่ง:

```bash
docker compose up -d --build
```

ครั้งแรกจะนานหน่อย (build หน้าเว็บบน e2-micro ใช้เวลาหลายนาที) ตรวจผล:

```bash
docker compose ps
docker compose logs -f web      # ดู Caddy ขอใบรับรอง
curl https://pillbox.example.com/api/health
```

## 7. สร้างผู้ใช้และอุปกรณ์

```bash
docker compose exec \
  -e SEED_USER_EMAIL=you@example.com \
  -e SEED_USER_PASSWORD='รหัสผ่านที่ตั้งเอง' \
  -e SEED_DEVICE_API_KEY="$(openssl rand -base64 24 | tr -d '/+=')" \
  backend node dist/prisma/seed.js
```

จด **API Key** ที่พิมพ์ออกมา ไปใส่ใน `secrets.h` ของ ESP32 พร้อมกับโดเมน:

```c
#define SERVER_BASE_URL "https://pillbox.example.com"
#define DEVICE_API_KEY  "<API Key ที่ได้>"
```

`certs.h` ที่มีอยู่ใช้ได้เลย เพราะ Caddy ออกใบรับรองผ่าน Let's Encrypt เหมือนเดิม
(ถ้าย้ายไปใช้ Google-managed certificate หรือ Cloudflare ต้องเปลี่ยน `certs.h` ตามผู้ออกรายนั้น)

---

## ควบคุมค่าใช้จ่าย

สิ่งที่ยืนยันจาก [เอกสาร free tier ของ Google](https://cloud.google.com/free/docs/free-cloud-features):

- e2-micro **1 เครื่องต่อเดือน** เฉพาะ `us-west1`, `us-central1`, `us-east1`
- standard persistent disk **30 GB-month**
- data transfer ขาออกจากอเมริกาเหนือ **1 GB/เดือน** (ไม่รวมจีนและออสเตรเลีย)

สิ่งที่**ไม่**อยู่ใน free tier และต้องจ่ายเพิ่ม: external IPv4, ดิสก์ส่วนที่เกิน 30 GB,
egress ส่วนที่เกิน 1 GB และ snapshot

ระบบนี้ใช้ traffic น้อยมาก (ESP32 ส่ง JSON ไม่กี่ KB ทุก 60 วินาที ≈ ไม่กี่สิบ MB/เดือน)
แต่ควรตั้งกันเหนียวไว้:

```bash
# แจ้งเตือนเมื่อค่าใช้จ่ายเกินที่ตั้งไว้ (ตั้งใน Console: Billing → Budgets & alerts)
```

> Budget alert เป็นแค่การ**แจ้งเตือน** ไม่ได้หยุดการเรียกเก็บเงินให้อัตโนมัติ
> ถ้าอยากกันจริงต้องตั้ง Cloud Function ให้ปิด billing account เอง

## สำรองข้อมูลและดูแล

```bash
# สำรองฐานข้อมูล (รันบน VM)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > ~/backup-$(date +%F).sql.gz

# คัดลอกลงเครื่องตัวเอง
gcloud compute scp pillbox:~/backup-*.sql.gz . --zone=us-central1-a
```

ข้อมูลอยู่ใน Docker volume บนดิสก์ของ VM — ถ้าลบ VM ข้อมูลหายหมด
ควรตั้ง cron สำรองทุกวันและเก็บไฟล์ไว้นอก VM (เช่น Cloud Storage)

```bash
# ปิดเครื่องชั่วคราวเพื่อประหยัด (static IP ยังอยู่ ไม่ต้องแก้ DNS)
gcloud compute instances stop pillbox --zone=us-central1-a
gcloud compute instances start pillbox --zone=us-central1-a
```

ระหว่างปิด VM กล่องยายังเตือนและจ่ายยาตามตารางที่ sync ไว้ล่าสุดได้
ผลการจ่ายยาจะถูกเก็บในคิว NVS แล้วส่งให้เองเมื่อ server กลับมา

## แก้ปัญหาที่พบบ่อยบน GCP

| อาการ | สาเหตุ |
|---|---|
| `docker compose up --build` ค้างหรือถูกฆ่าตอน build หน้าเว็บ | RAM ไม่พอ ยังไม่ได้สร้าง swap — รัน `gcp-vm-setup.sh` ก่อน |
| Caddy ขอใบรับรองไม่ผ่าน | firewall ยังไม่เปิด 80/443 หรือ DNS ยังไม่ชี้มาที่ static IP |
| เว็บเข้าไม่ได้ทั้งที่ container รันอยู่ | ลืมติ๊ก Allow HTTP/HTTPS ตอนสร้าง VM — เพิ่ม tag `http-server,https-server` ให้ VM |
| IP เปลี่ยนหลังรีสตาร์ท | ยังใช้ ephemeral IP ไม่ได้ผูก static IP ที่จองไว้ |
| ดิสก์เต็ม | log ของ container ไม่ถูกจำกัด — ตรวจ `/etc/docker/daemon.json` |
