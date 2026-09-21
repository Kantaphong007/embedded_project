# Smart Pill Box deployment

- Project: `pillbox-yanwadee-20260918`
- Account: `yanwadeesisalang01@gmail.com`
- VM: `pillbox`, zone `us-central1-a`, `e2-micro`
- Disk: 30 GB `pd-standard`; swap: 2 GB
- Static IPv4: `34.46.62.13`
- URL: https://pillbox.34-46-62-13.sslip.io
- Application files on VM: `/opt/pillbox`
- Owner login details: `deploy/credentials.local` on the local computer (mode 600, excluded from git).

## Monthly budget

Budget: **250 THB/month**, scoped only to this project, including all services and net of credits.
Google Billing sends threshold emails at 50%, 80%, and 100% to the billing account's default IAM recipients.
Budget ID: `8b24a1c2-702b-4de9-ad60-904660f8f6eb`.

The `pillbox-budget.timer` systemd timer checks the dedicated Pub/Sub subscription every five minutes.
When the actual reported monthly spend reaches **200 THB**, the guard requests a stop of this VM.
It does not stop other VMs or projects. Its service account can only consume that subscription and
get/stop this instance. It cannot start/delete instances or access application credentials.

Billing notifications are delayed; 250 THB is **not a guaranteed hard spending cap**.
Stopping the VM does not release its static IP or delete its persistent disk. Applicable charges
for retained resources continue. The website/API are unavailable while stopped; hardware offline
behavior must be confirmed with the actual ESP32 firmware.

A stop latch persists for the billing month under `/var/lib/pillbox-budget/stop-period`.
Starting the VM again in the same month will trigger another stop unless an administrator deliberately
changes the budget policy or clears the latch. There is no automatic restart next month.
Old-month notifications are ignored using the billing calendar timezone, America/Los_Angeles.

## Operations

SSH only through IAP (port 22 is not open to the public internet):

```bash
gcloud compute ssh pillbox --zone=us-central1-a --tunnel-through-iap \
  --project=pillbox-yanwadee-20260918 --account=yanwadeesisalang01@gmail.com
```

On the VM:

```bash
cd /opt/pillbox
sudo docker compose ps
sudo docker compose logs --tail=60 backend web
sudo systemctl status pillbox-budget.timer
sudo journalctl -u pillbox-budget.service --no-pager -n 20
```

Check external health:

```bash
curl --fail https://pillbox.34-46-62-13.sslip.io/api/health
```

## Data and access

The database is on the VM's Docker volume. Backups are not automatically copied off the VM.
Before replacing/deleting the VM, export PostgreSQL and store the backup somewhere independent:

```bash
cd /opt/pillbox
sudo docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/pillbox-backup.sql.gz
chmod 600 ~/pillbox-backup.sql.gz
```

Public registration is disabled in production because the current application shares its workspace
across authenticated users. Only the owner account is provisioned. No example medications, dispensing
schedules, or device commands are created. Add real devices and schedules before connecting hardware.

The temporary hostname uses third-party wildcard DNS (`sslip.io`). A domain you control can replace it
by changing `DOMAIN`, pointing DNS to the static IP, and recreating the backend/web containers.
HTTPS certificates are issued and renewed by Let's Encrypt through Caddy.

## Dependency findings

The existing backend lockfile reports 10 production dependency advisories in `npm audit --omit=dev`
(1 critical, 4 high, 4 moderate, 1 low; checked 2026-09-18). The critical entry is `tar`, brought in by
the bcrypt installation tooling; the application has no archive extraction or file-upload endpoint.
Other findings include NestJS, multer, body-parser, file-type, and qs. These findings have not all been
remediated; resolving them fully requires dependency upgrades and compatibility testing beyond the
deployment changes. The container runtime uses Node 22. Authentication checks and a working deployment
do not mean these dependency findings have been resolved.

## Local validation

Deployment validation on 2026-09-18:

- Frontend and backend production builds passed locally and on the VM (Node 22 Docker images).
- 13 HTTP authentication/health checks passed locally using a stub database.
- 8 budget decision tests passed, including the 200 THB boundary and stale notifications.
- 16 external HTTPS checks passed: static assets and SPA routing, database health, authenticated
  owner login and API access, rejection of unauthenticated requests, and disabled public registration.
- All three containers are running; backend and database health checks pass. The budget timer is
  enabled and active, with successful polling after the VM restart.
- A synthetic 200 THB notification was published to the real Pub/Sub topic. The VM's budget guard
  issued Compute Engine stop operation `operation-1789711945990-65bbbc8ca7f7d-d4f63d9b-9f8e863a`.
  The VM reached `TERMINATED` and was restarted with the same IP. The test used a separate latch file
  so it does not leave a production stop latch behind. This test does not change billed costs.

```bash
cd backend
npm run build
node test/deployment-smoke.cjs
```

From the repository root:

```bash
python3 -m unittest discover -s deploy -p 'test_*.py'
```

Verify the live deployment without changing data (uses the private local credentials file):

```bash
python3 deploy/verify-live.py
```

On this Mac, Python's default CA bundle is absent. Use the system's trusted CA bundle instead;
certificate verification remains enabled:

```bash
SSL_CERT_FILE=/etc/ssl/cert.pem python3 deploy/verify-live.py
```

References: [Budget notifications](https://docs.cloud.google.com/billing/docs/how-to/budgets-programmatic-notifications),
[resource control](https://docs.cloud.google.com/billing/docs/how-to/control-usage).
