#!/usr/bin/env bash
set -euo pipefail
cd /opt/pillbox

docker compose run --rm --no-deps web caddy validate --config /etc/caddy/Caddyfile
docker compose up -d --wait --wait-timeout 300

# Keep secrets out of command arguments and console output.
set -a
source deploy/owner.local
set +a
docker compose exec -T -e OWNER_EMAIL -e OWNER_PASSWORD backend node < deploy/provision-owner.cjs
unset OWNER_EMAIL OWNER_PASSWORD

systemctl enable --now pillbox-budget.timer
docker compose ps
systemctl list-timers pillbox-budget.timer --no-pager
