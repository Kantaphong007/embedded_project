#!/usr/bin/env bash
#
# เตรียม VM บน Google Compute Engine (Debian 12) ให้พร้อมรัน docker compose
#
# รันบน VM หลัง SSH เข้าไปแล้ว:
#   curl -fsSL https://raw.githubusercontent.com/<คุณ>/<repo>/main/embedded_project/deploy/gcp-vm-setup.sh | bash
# หรือ clone repo มาก่อนแล้วสั่ง:
#   bash embedded_project/deploy/gcp-vm-setup.sh
#
# สคริปต์นี้รันซ้ำได้ ขั้นตอนที่ทำไปแล้วจะถูกข้าม

set -euo pipefail

SWAP_FILE=/swapfile
SWAP_SIZE_MB=2048

log() { printf '\n\033[1;32m==> %s\033[0m\n' "$1"; }
warn() { printf '\033[1;33m[!] %s\033[0m\n' "$1"; }

if [[ $EUID -eq 0 ]]; then
  SUDO=""
else
  SUDO="sudo"
fi

# ---------------------------------------------------------------------------
log "1/5 อัปเดตแพ็กเกจพื้นฐาน"
# ---------------------------------------------------------------------------
$SUDO apt-get update -qq
$SUDO apt-get install -y -qq ca-certificates curl gnupg git

# ---------------------------------------------------------------------------
log "2/5 สร้าง swap ${SWAP_SIZE_MB}MB"
# ---------------------------------------------------------------------------
# e2-micro มี RAM แค่ 1GB ซึ่งไม่พอสำหรับ vite build (คอมไพล์โมดูลหลักพันตัว)
# ถ้าไม่มี swap การ build หน้าเว็บจะถูก OOM killer ฆ่าทิ้งกลางคัน
if [[ -f "$SWAP_FILE" ]]; then
  echo "มี $SWAP_FILE อยู่แล้ว ข้ามขั้นตอนนี้"
else
  $SUDO fallocate -l "${SWAP_SIZE_MB}M" "$SWAP_FILE" 2>/dev/null ||
    $SUDO dd if=/dev/zero of="$SWAP_FILE" bs=1M count="$SWAP_SIZE_MB" status=none
  $SUDO chmod 600 "$SWAP_FILE"
  $SUDO mkswap "$SWAP_FILE" >/dev/null
  $SUDO swapon "$SWAP_FILE"

  # ให้ swap กลับมาเองหลังรีบูต
  if ! grep -q "^${SWAP_FILE} " /etc/fstab; then
    echo "${SWAP_FILE} none swap sw 0 0" | $SUDO tee -a /etc/fstab >/dev/null
  fi
fi
free -h | sed 's/^/    /'

# ---------------------------------------------------------------------------
log "3/5 ติดตั้ง Docker Engine + Compose plugin"
# ---------------------------------------------------------------------------
if command -v docker >/dev/null 2>&1; then
  echo "มี Docker อยู่แล้ว: $(docker --version)"
else
  $SUDO install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg |
    $SUDO gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  $SUDO chmod a+r /etc/apt/keyrings/docker.gpg

  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" |
    $SUDO tee /etc/apt/sources.list.d/docker.list >/dev/null

  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq docker-ce docker-ce-cli containerd.io \
    docker-buildx-plugin docker-compose-plugin
fi

# ใช้ docker ได้โดยไม่ต้องพิมพ์ sudo (ต้อง logout/login ใหม่ก่อนถึงจะมีผล)
if [[ -n "$SUDO" ]] && ! id -nG "$USER" | grep -qw docker; then
  $SUDO usermod -aG docker "$USER"
  warn "เพิ่ม $USER เข้ากลุ่ม docker แล้ว ต้อง logout แล้ว login ใหม่ก่อนใช้ docker โดยไม่ต้อง sudo"
fi

# ---------------------------------------------------------------------------
log "4/5 จำกัดขนาด log ของ Docker"
# ---------------------------------------------------------------------------
# ดิสก์ free tier มีแค่ 30GB ถ้าไม่จำกัด log ของ container ที่รันยาวๆ จะกินจนเต็ม
if [[ ! -f /etc/docker/daemon.json ]]; then
  $SUDO mkdir -p /etc/docker
  $SUDO tee /etc/docker/daemon.json >/dev/null <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
JSON
  $SUDO systemctl restart docker
else
  echo "มี /etc/docker/daemon.json อยู่แล้ว ไม่แก้ทับ"
fi

# ---------------------------------------------------------------------------
log "5/5 ตรวจผลลัพธ์"
# ---------------------------------------------------------------------------
$SUDO docker --version
$SUDO docker compose version
echo "swap: $(free -m | awk '/Swap:/ {print $2" MB"}')"

cat <<'NEXT'

เสร็จแล้ว ขั้นต่อไป:

  git clone <repo> && cd <repo>/embedded_project
  cp .env.example .env
  nano .env                     # ใส่ DOMAIN, ACME_EMAIL, รหัสผ่าน และ JWT_SECRET
  sudo docker compose up -d --build

อย่าลืมเปิด firewall ของ GCP ให้ port 80/443 ก่อน ไม่อย่างนั้น Caddy จะขอใบรับรองไม่ผ่าน
(ดูขั้นตอนใน DEPLOY_GCP.md)
NEXT
