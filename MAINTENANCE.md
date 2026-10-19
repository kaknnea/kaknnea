# KAKNNEA POS — Maintenance & Developer Guide

> Quick reference for day-to-day operations, deployment, and ongoing development.

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Production Server](#2-production-server)
3. [Default Credentials](#3-default-credentials)
4. [Everyday Docker Operations](#4-everyday-docker-operations)
5. [Deployment Workflow](#5-deployment-workflow)
6. [SSL Certificate Management](#6-ssl-certificate-management)
7. [Database Backup & Restore](#7-database-backup--restore)
8. [Environment Variables Reference](#8-environment-variables-reference)
9. [Adding New Features](#9-adding-new-features)
10. [Project Structure Reference](#10-project-structure-reference)
11. [API Endpoints Overview](#11-api-endpoints-overview)
12. [Troubleshooting](#12-troubleshooting)
13. [Security Checklist](#13-security-checklist)
14. [Monitoring](#14-monitoring)

---

## 1. System Architecture

```
Browser / Flutter App
        │
        ▼ HTTPS (443)
┌─────────────────────────────┐
│   nginx  (kaknnea-admin)    │  ← Angular SPA + reverse proxy
│   Port 80  → 301 to HTTPS  │
│   Port 443 → serves app     │
│   /api/*   → kaknnea-backend:8081 │
│   sub_filter injects        │
│   window.__env.apiUrl       │
└───────────┬─────────────────┘
            │ Docker internal network (kaknnea)
            ▼
┌─────────────────────────────┐
│  Spring Boot  (kaknnea-backend) │  Port 8081 (internal only)
│  Java 21 · JWT · Flyway     │
└───────────┬─────────────────┘
            │
            ▼
┌─────────────────────────────┐
│  MySQL 8.0  (kaknnea-mysql) │  Port 3306 (internal only)
│  Schema: kaknnea_pos        │
└─────────────────────────────┘
```

**Stack versions:**
| Component | Version |
|---|---|
| Java | 21 (Eclipse Temurin) |
| Spring Boot | 3.2.2 |
| Angular | 17 (standalone components, signals) |
| MySQL | 8.0 |
| nginx | alpine |
| Docker Compose | v5.1.0 |
| Flyway | 9.22.3 (migrations up to V95) |

---

## 2. Production Server

| Property    | Value                                        |
| ----------- | -------------------------------------------- |
| VPS IP      | `38.242.243.27`                              |
| OS          | Ubuntu 24.04 LTS                             |
| Domain      | `https://kpos001.kaknnea.com`                |
| Deploy dir  | `/opt/kaknnea-pos`                           |
| Backup dir  | `/opt/kaknnea-backups`                       |
| Cert dir    | `/etc/letsencrypt/live/kpos001.kaknnea.com/` |
| Cert expiry | 2026-06-07 (auto-renews via systemd timer)   |
| Backup cron | Daily 02:00 → `/var/log/kaknnea-backup.log`  |

**SSH into VPS:**

```bash
ssh root@38.242.243.27
# then cd /opt/kaknnea-pos
```

---

## 3. Default Credentials

### Application Login

| Email                      | Password       | Role                |
| -------------------------- | -------------- | ------------------- |
| `owner@kaknnea.local`      | `Password123!` | OWNER (full access) |
| `manager@kaknnea.local`    | `Password123!` | MANAGER             |
| `cashier@kaknnea.local`    | `Password123!` | CASHIER             |
| `accountant@kaknnea.local` | `Password123!` | ACCOUNTANT          |

> **Change all passwords immediately after first production login.**

### Database (production)

Secrets are in `/opt/kaknnea-pos/.env.prod` on the VPS (not committed to git).

---

## 4. Everyday Docker Operations

All commands run from `/opt/kaknnea-pos` on the VPS (`cd /opt/kaknnea-pos` first; the Compose file and `.env.prod` are
resolved relative to it).

Commands that parse the configuration or create/recreate containers (`up`, `config`, `pull`, `--force-recreate`) must
pass `--env-file .env.prod`. Without it Compose fills `${DB_USER}`, `${JWT_SECRET}` and the other variables from an
adjacent `.env` or the shell, or with blank strings, and those blanks override the values in `env_file:` (this caused the
June 2026 incident, `docs/INCIDENT_REPORT_2026-06-07.md`). `ps`, `restart`, `stop`, `start` and `down` only act on existing
containers and are left as they were; they will also need `--env-file .env.prod` once required-variable checks are added to
`docker-compose.prod.yml` (planned, not yet in place).

**Image references.** `docker-compose.prod.yml` takes its backend and admin images from `BACKEND_IMAGE` and `ADMIN_IMAGE`
and defaults to the local `kaknnea-pos-backend:latest` / `kaknnea-pos-admin:latest` when they are unset. A release deployed
by the GitHub workflow runs `ghcr.io/<owner>/kaknnea-pos-{backend,admin}:<commit-sha>` (the deploy log records them). Any
command that **recreates** those containers (`up`, `up --force-recreate`, `down` followed by `up`, and the helper
`deploy-kaknnea-pos`) without those two variables would replace them with the local `latest` images, which may be older or
missing. `restart`, `stop` and `start` do not recreate containers. The approved procedure for recreating them by hand after
a workflow release is **TO CONFIRM**; do not improvise it on production. Rolling back application images also does not
reverse Flyway migrations, and a database restore needs its own reviewed plan.

```bash
# ── Status ────────────────────────────────────────────
docker compose -f docker-compose.prod.yml ps

# ── Logs ──────────────────────────────────────────────
docker logs kaknnea-backend --tail 50 -f     # Spring Boot live logs
docker logs kaknnea-admin --tail 50 -f       # nginx logs
docker logs kaknnea-mysql --tail 30 -f       # MySQL logs

# ── Restart individual service ─────────────────────────
docker compose -f docker-compose.prod.yml restart backend
docker compose -f docker-compose.prod.yml restart admin
docker compose -f docker-compose.prod.yml restart mysql

# ── Stop / Start entire stack ──────────────────────────
# Validate FIRST (prints nothing on success). If it reports an error, stop here: do not run `down`.
docker compose -f docker-compose.prod.yml --env-file .env.prod config --quiet
# WARNING: docker-compose.prod.yml defaults to the LOCAL "latest" images. After a workflow release, recreating backend/admin
# without BACKEND_IMAGE / ADMIN_IMAGE can replace the SHA-pinned GHCR containers with local images. Do not run this on
# production until the intended image references and deployment method are confirmed (TO CONFIRM).
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
# Note: `config --quiet` only catches a missing file, invalid YAML or an UNSET variable (Compose reports unset ones as
# warnings, not errors). A variable that is set but empty is not detected. The repository helper `deploy-kaknnea-pos`
# (section 5d) runs a similar check before it stops anything.

# ── Shell into container ───────────────────────────────
docker exec -it kaknnea-backend sh
docker exec -it kaknnea-mysql mysql -uroot -p

# ── Disk and resource usage ────────────────────────────
docker stats --no-stream
df -h /
```

---

## 5. Deployment Workflow

### 5a. Production and UAT on one VPS

The VPS can run both environments, but they must stay isolated:

| Environment | Domain | Deploy dir | Compose file | Containers | Database |
| ----------- | ------ | ---------- | ------------ | ---------- | -------- |
| Production | `https://kpos001.kaknnea.com` | `/opt/kaknnea-pos` | `docker-compose.prod.yml` | `kaknnea-*` | `kaknnea_pos` |
| UAT | `https://kposuat.kaknnea.com` | `/opt/kaknnea-pos-uat` | `docker-compose.uat.yml` | `kaknnea-*-uat` | `kaknnea_pos_uat` |

Do not point UAT at the production MySQL volume or production schema. UAT has its own Docker volumes: `db_data_uat` and `uploads_uat`.

Current topology:

- Production admin container (`kaknnea-admin`) owns host ports `80` and `443`.
- The same production nginx terminates SSL for both `kpos001.kaknnea.com` and `kposuat.kaknnea.com`.
- `kposuat.kaknnea.com` is proxied from production nginx to `kaknnea-admin-uat` on the external Docker network `kaknnea-pos-uat_kaknnea_uat`.
- UAT remains separately deployed with its own backend, MySQL schema, Docker volume, uploads volume, and backup script.

Recommended UAT bootstrap:

```bash
# On VPS
chmod +x /opt/kaknnea-pos/scripts/bootstrap-uat-vps.sh
/opt/kaknnea-pos/scripts/bootstrap-uat-vps.sh

nano /opt/kaknnea-pos-uat/.env.uat
chmod 600 /opt/kaknnea-pos-uat/.env.uat
```

Recommended live UAT values:

```bash
UAT_PUBLIC_URL=https://kposuat.kaknnea.com
QR_BASE_URL=https://kposuat.kaknnea.com
CORS_ALLOWED_ORIGINS=https://kposuat.kaknnea.com,http://38.242.243.27:8088
UAT_BIND_IP=0.0.0.0
UAT_ADMIN_PORT=8088
```

The direct IP URL `http://38.242.243.27:8088` can remain available for emergency testing, but normal testing should use `https://kposuat.kaknnea.com`.

UAT deploy from local:

```bash
DEPLOY_ENV=uat SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

Production deploy from local:

```bash
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

Do not set `SYNC_DB=1` for production unless the goal is explicitly to replace production data. The script also refuses production DB sync unless `ALLOW_PROD_DB_SYNC=1` is set.

One-time UAT SSL/subdomain setup:

```bash
# 1. DNS: point kposuat.kaknnea.com to 38.242.243.27.

# 2. Issue the certificate. Stop kaknnea-admin briefly to free port 80.
docker stop kaknnea-admin
certbot certonly --standalone --non-interactive --agree-tos \
  --email admin@kaknnea.com \
  -d kposuat.kaknnea.com
docker start kaknnea-admin

# 3. Ensure production compose attaches admin to the UAT network.
# docker-compose.prod.yml should include:
#   admin.networks: [kaknnea, kaknnea_uat_proxy]
#   networks.kaknnea_uat_proxy.external: true
#   networks.kaknnea_uat_proxy.name: kaknnea-pos-uat_kaknnea_uat
#
# ⚠️ WARNING: When admin is on both networks, "backend" DNS resolves to UAT!
# The nginx proxy_pass MUST use full container name "kaknnea-backend" not "backend".

# 4. Rebuild/redeploy production admin so nginx includes the UAT virtual host.
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

If you need to refresh UAT data from production, restore a production backup into `kaknnea_pos_uat` only, then remove or change any real customer-sensitive data before testing.

### 5b. Quick update (code change only)

`docker-compose.prod.yml` uses prebuilt images (`kaknnea-pos-backend:latest`, `kaknnea-pos-admin:latest`) and contains no
build definitions (`build:`), so there is nothing for `docker compose build` to build on the VPS, and syncing source files
to the server does not change what runs. The only image-delivery route in tracked source is `deploy-from-local.sh`: it
builds both images locally, copies them to the VPS, loads them (`docker load`), runs `backup-kaknnea-pos` and then
`deploy-kaknnea-pos` (see `CI-CD.md`).

> **Backend image path:** `deploy-from-local.sh` now builds the backend from the tracked project
> `MenaLeabTest/backend-spring-boot` (the old root-level `backend-spring-boot` had no tracked files). This is a static path
> correction that no build has confirmed. The admin image is built from `admin-panel-angular` with the tracked
> `Dockerfile.prod`. Image-name alignment and the release baseline are still open (see `CI-CD.md`).

```bash
# From your local checkout (not the VPS):
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

To restart one service on the VPS after its image has been loaded, with the environment file explicit:

```bash
cd /opt/kaknnea-pos
# WARNING: docker-compose.prod.yml defaults to the LOCAL "latest" images. After a workflow release, recreating backend/admin
# without BACKEND_IMAGE / ADMIN_IMAGE can replace the SHA-pinned GHCR containers with local images. Do not run this on
# production until the intended image references and deployment method are confirmed (TO CONFIRM).
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --force-recreate --no-deps backend   # or: admin
```

> **TO CONFIRM:** how `docker-compose.prod.yml` and the VPS-side scripts (`scripts/`, `/usr/local/bin/*-kaknnea-pos`)
> are updated on the server. Tracked source does not establish a safe procedure (the old rsync step was removed because it
> could not be verified). Do not copy files onto the VPS by hand until this is confirmed. The GitHub production workflow
> **no longer runs `git pull` on the VPS**, so it now depends on the Compose file already on the server being the intended
> version; it stops before the backup if that file does not map `backend` and `admin` to the selected images. Do not treat
> the workflow as deployable until this delivery mechanism is established.
>
> **Failure and rollback:** if a post-deploy check fails (image reference, a container not running, or the backend health
> check), the release may be partially deployed (backend and admin are replaced by one command, and nothing rolls back
> automatically). Rolling back images does not reverse Flyway schema changes already applied by the new backend; a database
> restore or migration recovery needs its own reviewed plan.

### 5c. Adding a new Flyway migration

1. Create `MenaLeabTest/backend-spring-boot/src/main/resources/db/migration/V96__your_description.sql`
2. Follow naming: `V{next_number}__{snake_case_description}.sql`
3. Current latest: **V95** — next should be **V96**
4. Flyway runs automatically on backend startup — no manual step needed
5. Deliver a new backend image (section 5b), then recreate only the backend

### 5d. Restart the whole stack with the VPS helper

The helper does **not** build, pull or load images. It validates the configuration, then stops the stack and starts it
again with whatever images are already on the VPS. New images arrive only through `deploy-from-local.sh` (section 5b),
which calls this helper after `docker load`. The production Compose file has no build definitions.

```bash
cd /opt/kaknnea-pos
# WARNING: docker-compose.prod.yml defaults to the LOCAL "latest" images. After a workflow release, recreating backend/admin
# without BACKEND_IMAGE / ADMIN_IMAGE can replace the SHA-pinned GHCR containers with local images. Do not run this on
# production until the intended image references and deployment method are confirmed (TO CONFIRM).
deploy-kaknnea-pos
```

> The repository version of the helper refuses to continue (before `down`) if `kaknnea-backend` or `kaknnea-admin` is
> running a `ghcr.io` image and `BACKEND_IMAGE` / `ADMIN_IMAGE` are not set. It also still runs a project-wide
> `up -d --remove-orphans`. Whether the installed VPS copy contains this guard is unconfirmed.
>
> **To confirm:** whether `/usr/local/bin/deploy-kaknnea-pos` on the VPS is a symlink to `scripts/deploy-kaknnea-pos` or a
> stale copy. Until that is checked, the configuration preflight added to the repository script may not be what runs.

---

## 6. SSL Certificate Management

Certbot manages certificates automatically.

Current certificates:

| Host | Purpose |
| ---- | ------- |
| `kpos001.kaknnea.com` | Production app |
| `kposuat.kaknnea.com` | UAT app, proxied through production nginx |
| `kmonitor.kaknnea.com` | Uptime Kuma |

```bash
# Check certificate expiry
certbot certificates

# Force-renew now (test)
certbot renew --dry-run

# Force-renew for real
certbot renew --force-renewal

# After manual renewal, reload nginx
docker exec kaknnea-admin nginx -s reload
```

**Auto-renewal** is handled by a systemd timer (runs twice daily):

```bash
systemctl status certbot.timer
```

**Deploy hook** at `/etc/letsencrypt/renewal-hooks/deploy/reload-nginx-docker.sh`
automatically reloads nginx inside the container after each successful renewal.

**If the domain changes** (e.g., adding `www`):

1. Update `admin-panel-angular/nginx.prod.conf` **in the repository** (`server_name` and cert paths). `Dockerfile.prod`
   copies it into the admin image at build time (line 26), so editing a copy on the VPS has no effect on the running stack.
2. Get new cert: `certbot certonly --standalone -d newdomain.com`
3. **WARNING:** the recreate commands in steps 3 and 4 default to LOCAL `latest` images; after a workflow release they can
   replace SHA-pinned GHCR containers unless `BACKEND_IMAGE` / `ADMIN_IMAGE` are confirmed (**TO CONFIRM**). Do not run
   them on production until the intended image references and deployment method are confirmed.
   Deliver a new admin image built from the updated file (`deploy-from-local.sh`, section 5b), then recreate it. Validate
   first with `docker compose -f docker-compose.prod.yml --env-file .env.prod config --quiet`:
   `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --force-recreate --no-deps admin`
4. Update `CORS_ALLOWED_ORIGINS` in `docker-compose.prod.yml` and recreate the backend (`up -d --force-recreate --no-deps backend`
   with `--env-file .env.prod`; a plain `restart` does not re-read the Compose file). The step 3 warning applies.

---

## 6a. Frontend Performance Notes

The Angular admin app uses route-level lazy loading through `loadComponent` in `admin-panel-angular/src/app/app.routes.ts`.

Current production build characteristics:

- Initial raw JS dropped from about `3.73 MB` to about `108 KB` for `main`.
- Initial transfer estimate dropped from about `530 KB` to about `238 KB`.
- Heavy pages such as POS, reports, purchases, employees, settings, and invoice forms are lazy chunks.
- Production build uses `outputHashing: "all"` so deployed assets use hashed filenames.
- nginx must not cache Angular entry bundles forever. `main-*`, `styles-*`, `runtime-*`, and `polyfills-*` are served with `Cache-Control: no-cache, no-store, must-revalidate`.

Performance smoke test commands:

```bash
cd admin-panel-angular
npm run build

curl -sS https://kpos001.kaknnea.com/ | rg -o '(main|chunk|styles)-[A-Z0-9]+\\.(js|css)' | sort | head
MAIN_JS=$(curl -sS https://kpos001.kaknnea.com/ | rg -o 'main-[A-Z0-9]+\\.js' | head -1)
curl -I "https://kpos001.kaknnea.com/$MAIN_JS"
curl -sS https://kpos001.kaknnea.com/actuator/health
curl -sS https://kposuat.kaknnea.com/actuator/health
```

Expected:

- Entry JS is around `108 KB` raw, not multi-megabyte.
- Health endpoints return `{"status":"UP"}`.
- `/sales-receipts` renders without browser "page not responding" warnings after a hard refresh.

---

## 7. Database Backup & Restore

### Manual backup

```bash
cd /opt/kaknnea-pos
./scripts/vps-backup.sh
ls -lh /opt/kaknnea-backups/
```

### Automatic backup

Cron runs daily at 02:00:

```
0 2 * * * /opt/kaknnea-pos/scripts/vps-backup.sh >> /var/log/kaknnea-backup.log 2>&1
```

### Restore from backup

```bash
# Pick a backup file
ls /opt/kaknnea-backups/

# Restore (replaces all data — caution!)
gunzip -c /opt/kaknnea-backups/kaknnea_pos_YYYYMMDD_HHMMSS.sql.gz \
  | docker exec -i kaknnea-mysql \
    mysql -u"$DB_USER" -p"$DB_PASSWORD" kaknnea_pos
```

### Direct MySQL access (query only)

```bash
docker exec -it kaknnea-mysql \
  mysql -uroot -p"$(grep DB_ROOT_PASSWORD /opt/kaknnea-pos/.env.prod | cut -d= -f2)" \
  kaknnea_pos
```

---

## 8. Environment Variables Reference

Stored in `/opt/kaknnea-pos/.env.prod` on VPS (never committed to git).

| Variable               | Used By        | Description                                     |
| ---------------------- | -------------- | ----------------------------------------------- |
| `DB_NAME`              | mysql, backend | Database name (default: `kaknnea_pos`)          |
| `DB_USER`              | mysql, backend | App DB user                                     |
| `DB_PASSWORD`          | mysql, backend | App DB password                                 |
| `DB_ROOT_PASSWORD`     | mysql          | MySQL root password                             |
| `JWT_SECRET`           | backend        | JWT signing secret: required, ≥32 bytes, no default |
| `QR_BASE_URL`          | backend        | Base URL for QR code generation                 |
| `CORS_ALLOWED_ORIGINS` | backend        | Comma-separated list of allowed browser origins |

**To add a new allowed CORS origin** (e.g., a new Flutter web app):

1. Edit `docker-compose.prod.yml` line:
   ```
   CORS_ALLOWED_ORIGINS: https://kpos001.kaknnea.com,http://38.242.243.27,https://newapp.kaknnea.com
   ```
   **WARNING:** this recreate defaults to the LOCAL `latest` backend image and can replace a SHA-pinned GHCR container after
   a workflow release. Do not run it on production until the intended image references and deployment method are confirmed
   (**TO CONFIRM**).
2. Recreate backend: `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --force-recreate --no-deps backend`
   (No rebuild needed — it's an env var, not compiled code.)

---

### Generating and rotating `JWT_SECRET`

`JWT_SECRET` has no default. The backend refuses to start when it is missing, blank, shorter than 32 bytes, or equal to a
known placeholder / documentation example, and the failure message names the setting without printing its value.
These checks catch careless values only: a long string that is not on the placeholder list is accepted, so the value must
come from a cryptographic generator. Length alone does not prove strength.

- **Generate** a separate value for every environment (production, UAT, each developer machine), for example
  `openssl rand -base64 48` (48 random bytes, 64 characters). Keep it in that environment's `.env` file
  (`chmod 600`, never committed) and never reuse a value from this documentation or from another environment.
- **Changing it signs everyone out.** Tokens are signed with the current value, so after a change every existing
  session is rejected and every user (including the POS devices) must log in again. Plan the change for a quiet time.
- **Suspected exposure is an emergency:** replace the secret immediately and restart the backend. Do not keep accepting the
  old value to avoid logging users out: anyone holding it can forge tokens for any user, including OWNER, until their
  12-hour lifetime ends. The application supports one signing key only (no overlap window); a temporary previous-key
  mechanism for planned rotation would be a separate future change.
- **Check without revealing it:** compare the length (`printf %s "$JWT_SECRET" | wc -c`, at least 32) and a short prefix of
  its hash (`printf %s "$JWT_SECRET" | sha256sum | cut -c1-8`) between environments to confirm they differ. Do not print
  the value, and avoid `docker inspect` / `env`, which show it.

- **Example files hold no secret.** `.env.example`, `.env.prod.example`, `.env.uat.example` and `.env.qrmenu.example` ship with an
  empty `JWT_SECRET=`; copying one without filling it in makes the backend refuse to start. A value wrapped in angle brackets
  (such as `<paste-generated-secret-here>`) and every value that has ever been committed as an example are refused too.
- **UAT bootstrap** (`scripts/bootstrap-uat-vps.sh`) generates a fresh `JWT_SECRET` on the host when it creates `.env.uat`
  (it is never printed), and stops with an error if an existing `.env.uat` has no JWT_SECRET of at least 32 bytes. If UAT was
  bootstrapped earlier from an old example file, replace its `JWT_SECRET` now: the backend will refuse the old example values.
- **Health checks** (`scripts/post-deploy-check.sh`, `scripts/system-health.sh`) only confirm that the backend's `JWT_SECRET` is
  set and at least 32 bytes; they never print it. The backend's own startup validation is what rejects placeholders.

## 9. Adding New Features

### Backend: new API endpoint (standard pattern)

1. **Domain entity** → `domain/YourEntity.java` (JPA `@Entity`)
2. **Flyway migration** → `db/migration/V{N}__description.sql` (next = **V96**)
3. **Repository** → `repository/YourEntityRepository.java` (extends `JpaRepository`)
4. **DTOs** → `dto/YourDtos.java` (record-based request/response)
5. **Service** → `service/YourService.java`
6. **Controller** → `controller/YourController.java` with `@RequestMapping("/api/your")`
7. Add `@PreAuthorize("hasAuthority('PERM_YOUR_PERMISSION')")` to secured methods
8. If new permission needed: add seed to migration SQL + assign to appropriate roles

**Permission system flow:**

```
DB: permissions.name = 'YOUR_PERMISSION'
   ↓ Flyway migration inserts it
JWT token: claims contain 'YOUR_PERMISSION' (no prefix)
   ↓ JwtAuthFilter adds 'PERM_' prefix
Spring Security: @PreAuthorize("hasAuthority('PERM_YOUR_PERMISSION')")
   ↓
Angular: hasAuthPermission('YOUR_PERMISSION') — checks both formats
```

### Frontend: new admin page (standard pattern)

1. Create `admin-panel-angular/src/app/features/your-feature/your-feature-page.component.ts`
   - Use standalone component with Angular signals (`signal()`, `computed()`)
   - Inject `ApiService` for HTTP calls
2. Register route in `app.routes.ts`:
   ```typescript
   { path: 'your-feature', component: YourFeaturePageComponent }
   ```
3. Activate navigation item in `core/navigation/navigation.config.ts`:
   ```typescript
   { id: 'your-item', path: '/your-feature', permission: 'YOUR_PERMISSION', status: 'live', ... }
   ```
4. The `isItemNavigable(item)` function in the sidebar requires `status === 'live'` AND `item.path` to be set for a nav item to be clickable.

### Frontend: runtime API URL

The Angular app reads the API base URL at runtime — no rebuild needed to change it:

```typescript
// api.service.ts
private base = (window as any).__env?.apiUrl || 'http://localhost:8081';
```

nginx injects this at request time via `sub_filter`. To change the API URL, update `admin-panel-angular/nginx.prod.conf` in the repository; it is copied into the admin image at build time, so a new admin image must be delivered (section 5b).

---

## 10. Project Structure Reference

```
kaknnea-pos/
├── MenaLeabTest/backend-spring-boot/
│   ├── src/main/java/com/kaknnea/pos/
│   │   ├── config/          # WebMvcConfig (media serving)
│   │   ├── controller/      # 38 REST controllers
│   │   ├── domain/          # JPA entities
│   │   ├── dto/             # Request/response records
│   │   ├── mapper/          # Entity ↔ DTO mappers
│   │   ├── repository/      # Spring Data JPA repos
│   │   ├── security/        # JwtAuthFilter, SecurityConfig
│   │   └── service/         # Business logic
│   ├── src/main/resources/
│   │   ├── application.yml  # All app config + env var bindings
│   │   └── db/migration/    # Flyway SQL (V1–V95)
│   └── Dockerfile           # Multi-stage Maven → JRE build
│
├── admin-panel-angular/
│   ├── src/app/
│   │   ├── core/
│   │   │   ├── navigation/navigation.config.ts  # Nav items + permissions
│   │   │   └── services/api.service.ts          # HTTP base + interceptors
│   │   ├── features/        # 24 feature modules (pages)
│   │   └── app.routes.ts    # Route definitions
│   ├── nginx.prod.conf      # Production nginx (SSL + proxy + sub_filter)
│   └── Dockerfile.prod      # Multi-stage Node build → nginx:alpine
│
├── frontend-flutter-pos/    # Flutter POS terminal app
├── scripts/
│   └── vps-backup.sh        # Daily MySQL dump with 14-day retention
├── docker-compose.prod.yml  # Production stack (mysql + backend + admin)
├── .env.prod.example        # Template for production secrets
└── MAINTENANCE.md           # This file
```

### Key Angular feature modules

| Path          | Permission         | Description            |
| ------------- | ------------------ | ---------------------- |
| `/dashboard`  | —                  | Analytics overview     |
| `/pos`        | `POS_SALE`         | Point of Sale terminal |
| `/products`   | `PRODUCT_MANAGE`   | Product catalog        |
| `/categories` | `CATEGORY_MANAGE`  | Category management    |
| `/composites` | `PRODUCT_MANAGE`   | Bundle/composite items |
| `/inventory`  | `INVENTORY_ADJUST` | Stock levels           |
| `/purchases`  | `PRODUCT_MANAGE`   | Purchase orders        |
| `/suppliers`  | `PRODUCT_MANAGE`   | Supplier management    |
| `/customers`  | `CUSTOMER_MANAGE`  | CRM                    |
| `/reports`    | `REPORTS_VIEW`     | Reports hub            |
| `/shifts`     | `SHIFT_MANAGE`     | Shift management       |
| `/users`      | `USERS_MANAGE`     | User accounts          |
| `/settings`   | `SETTINGS_MANAGE`  | System settings        |

---

## 11. API Endpoints Overview

Base URL: `https://kpos001.kaknnea.com/api`

| Group      | Prefix                                                   | Key endpoints                                    |
| ---------- | -------------------------------------------------------- | ------------------------------------------------ |
| Auth       | `/auth`                                                  | `POST /login`, `POST /register`, `POST /refresh` |
| Products   | `/products`                                              | CRUD + `/inventory-catalog`                      |
| Categories | `/categories`                                            | CRUD                                             |
| Sales      | `/sales`                                                 | Create, void, receipts                           |
| Customers  | `/customers`                                             | CRUD + credit                                    |
| Inventory  | `/inventory`                                             | Stock adjust, transfers, snapshots               |
| Purchases  | `/purchases`, `/purchase-orders`, `/purchase-rfq`        | Full PO workflow                                 |
| Suppliers  | `/suppliers`, `/supplier-invoices`, `/supplier-payments` |                                                  |
| Reports    | `/reports`                                               | Daily, shift, summary, detail                    |
| Shifts     | `/shifts`                                                | Open/close shift, cash events                    |
| Settings   | `/settings`                                              | Business, payment methods, units                 |
| Users      | `/users`, `/roles`, `/permissions`                       | Access control                                   |
| Finance    | `/finance`                                               | P&L, receivables                                 |
| Production | `/production-recipes`, `/production-orders`              | Manufacturing                                    |

**Swagger UI:** `https://kpos001.kaknnea.com/swagger`
**OpenAPI JSON:** `https://kpos001.kaknnea.com/api-docs`

---

## 12. Troubleshooting

### Login shows "You do not have permission"

- **Cause:** CORS preflight blocked (backend rejecting the browser origin)
- **Fix:** Add the frontend origin to `CORS_ALLOWED_ORIGINS` in `docker-compose.prod.yml` and recreate the backend with `--env-file .env.prod` (no rebuild; see section 8)

### Backend container keeps restarting

```bash
docker logs kaknnea-backend --tail 100
# Common causes:
# - DB_URL wrong / MySQL not ready → wait or check mysql health
# - JWT_SECRET missing, blank, too short (<32 bytes) or a known placeholder (startup stops with a message naming it)
# - Flyway migration failed → check SQL syntax in latest V*.sql
```

### Angular app shows blank / old version after deploy

```bash
# Hard-refresh in browser: Ctrl+Shift+R
# Or clear nginx cache inside container:
docker exec kaknnea-admin nginx -s reload
```

### SSL cert expired / renewal failed

```bash
# Check certbot logs
cat /var/log/letsencrypt/letsencrypt.log | tail -50

# Manual renewal (stop admin, renew, restart)
cd /opt/kaknnea-pos
docker compose -f docker-compose.prod.yml stop admin
certbot renew --force-renewal
docker compose -f docker-compose.prod.yml start admin
```

### Database out of disk space

```bash
df -h /
# Clean old Docker images
docker image prune -f
# Reduce backup retention days in scripts/vps-backup.sh (KEEP_DAYS=7)
```

### Port 80/443 already in use

```bash
ss -tlnp | grep ':80\|:443'
# If another process is using port:
# fuser -k 80/tcp 443/tcp
# Then restart the stack
```

### CORS works from curl but not browser

- Check `Access-Control-Allow-Credentials: true` is in response
- Ensure frontend uses `withCredentials: true` in `HttpClient` if sending cookies
- Check that `Origin` header matches exactly (protocol + domain, no trailing slash)

---

## 13. Security Checklist

Before going fully public / onboarding real customers:

- [ ] Change all default passwords (`owner@kaknnea.local` etc.)
- [ ] Set a unique `JWT_SECRET` generated with a cryptographic generator (`openssl rand -base64 48`, at least 32 bytes); never reuse documentation examples
- [ ] Set strong `DB_PASSWORD` and `DB_ROOT_PASSWORD`
- [ ] Ensure `/opt/kaknnea-pos/.env.prod` is `chmod 600`
- [ ] Review and lock down `CORS_ALLOWED_ORIGINS` to only known origins
- [ ] Enable UFW firewall, allow only 22 (SSH), 80 (HTTP), 443 (HTTPS):
  ```bash
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw enable
  ```
- [ ] Disable root SSH password login (use SSH keys instead):
  ```bash
  # After setting up SSH key auth:
  sed -i 's/PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config
  systemctl reload sshd
  ```
- [ ] Set up log monitoring (e.g., fail2ban for SSH brute force)
- [ ] Test backup restore at least once before going live
- [ ] Rotate JWT_SECRET periodically (forces all sessions to re-login; see "Generating and rotating `JWT_SECRET`" in section 8)

---

_Last updated: 2026-05-13 — Production `kpos001.kaknnea.com` and UAT `kposuat.kaknnea.com` live on one VPS._

---

## 14. Monitoring

Two layers of monitoring are in place:

1. **Uptime Kuma** — self-hosted Docker container that pings HTTP endpoints and sends alerts
2. **system-health.sh** — cron script that checks disk, memory, and container state

### Uptime Kuma (endpoint monitoring + status page)

| Property | Value |
|---|---|
| URL | `https://kmonitor.kaknnea.com` |
| Container | `kaknnea-uptime-kuma` |
| Data volume | `uptime_kuma_data` |

**One-time SSL + subdomain setup (run on VPS):**

```bash
# 1. Add DNS A record: kmonitor.kaknnea.com → 38.242.243.27
#    (do this in your DNS provider first, wait for propagation)

# 2. Validate the configuration BEFORE stopping anything (prints nothing on success; if it reports an error, stop here)
cd /opt/kaknnea-pos
docker compose -f docker-compose.prod.yml --env-file .env.prod config --quiet

#    Then stop admin to free port 80 for certbot
docker compose -f docker-compose.prod.yml stop admin

# 3. Get SSL cert for kmonitor subdomain
certbot certonly --standalone -d kmonitor.kaknnea.com

# WARNING: the next two commands default to the LOCAL "latest" admin image and can replace a SHA-pinned GHCR container
# after a workflow release. Do not run them on production until the intended image references are confirmed (TO CONFIRM).
# 4. Recreate admin (--force-recreate: the container was stopped and may need a new image or config) and start uptime-kuma.
#    The nginx config is part of the admin image (admin-panel-angular/Dockerfile.prod copies nginx.prod.conf), so if the
#    kmonitor server block is not in the image currently on the VPS, a new admin image must be delivered first
#    (deploy-from-local.sh, section 5b). TO CONFIRM whether the deployed image already contains it.
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --force-recreate --no-deps admin
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --no-deps uptime-kuma
```

**First-time Uptime Kuma setup (one-time, in browser):**

1. Navigate to `https://kmonitor.kaknnea.com` → create admin username + password
2. Add monitors:
   - **HTTPS** → `https://kpos001.kaknnea.com` — every 1 min
   - **HTTPS** → `https://kpos001.kaknnea.com/api/actuator/health` — every 1 min
3. Settings → Notifications → Add Telegram:
   - Enter Bot Token and Chat ID → Test → Save
4. Enable the notification on both monitors

**Container management:**

```bash
docker logs kaknnea-uptime-kuma --tail 50 -f
docker compose -f docker-compose.prod.yml restart uptime-kuma
```

**SSL renewal for kmonitor** is handled automatically by the same certbot systemd timer. The deploy hook at `/etc/letsencrypt/renewal-hooks/deploy/reload-nginx-docker.sh` reloads nginx after renewal — no manual steps needed.

### System Health Script (disk / memory / container alerts)

Script: `scripts/system-health.sh`
Cron: every 15 minutes → `/var/log/kaknnea-health.log`

**Setup on VPS:**

```bash
# 1. Make executable
chmod +x /opt/kaknnea-pos/scripts/system-health.sh

# 2. Add cron job
(crontab -l 2>/dev/null; echo "*/15 * * * * /opt/kaknnea-pos/scripts/system-health.sh >> /var/log/kaknnea-health.log 2>&1") | crontab -

# 3. Add Telegram credentials to /opt/kaknnea-pos/.env.prod:
#    TELEGRAM_BOT_TOKEN=your_bot_token
#    TELEGRAM_CHAT_ID=your_chat_id
#    (Create bot via @BotFather on Telegram)

# 4. Test manually
/opt/kaknnea-pos/scripts/system-health.sh
```

**Alert thresholds:**
- Disk `/` usage > 85%
- Memory usage > 90%
- Any of `kaknnea-mysql`, `kaknnea-backend`, `kaknnea-admin`, `kaknnea-uptime-kuma` not running

If `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` are not set in `.env.prod`, the script runs silently (no alerts sent, no errors).
