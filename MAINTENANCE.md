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
│   /api/*   → backend:8081   │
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
| Flyway | 9.22.3 (migrations up to V66) |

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

All commands run from `/opt/kaknnea-pos` on the VPS.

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
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d

# ── Shell into container ───────────────────────────────
docker exec -it kaknnea-backend sh
docker exec -it kaknnea-mysql mysql -uroot -p

# ── Disk and resource usage ────────────────────────────
docker stats --no-stream
df -h /
```

---

## 5. Deployment Workflow

### 5a. Quick update (code change only)

```bash
# 1. Make changes locally and commit

# 2. Sync changed files to VPS (exclude heavy dirs)
sshpass -p 'YOUR_VPS_PASSWORD' rsync -az \
  --exclude='.git' --exclude='node_modules' --exclude='target/' \
  --exclude='uploads' --exclude='build' \
  -e "ssh -o StrictHostKeyChecking=no" \
  ./ root@38.242.243.27:/opt/kaknnea-pos/

# 3. SSH into VPS and rebuild only the changed service
ssh root@38.242.243.27
cd /opt/kaknnea-pos

# Backend change (Java/Spring Boot):
docker compose -f docker-compose.prod.yml build backend
docker compose -f docker-compose.prod.yml up -d --force-recreate backend

# Frontend change (Angular/nginx):
docker compose -f docker-compose.prod.yml build admin
docker compose -f docker-compose.prod.yml up -d --force-recreate admin

# Both:
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d --force-recreate
```

### 5b. Adding a new Flyway migration

1. Create `backend-spring-boot/src/main/resources/db/migration/V67__your_description.sql`
2. Follow naming: `V{next_number}__{snake_case_description}.sql`
3. Current latest: **V66** — next should be **V67**
4. Flyway runs automatically on backend startup — no manual step needed
5. Rebuild and restart only the backend

### 5c. Full rebuild from scratch on VPS

```bash
cd /opt/kaknnea-pos
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml build --no-cache
docker compose -f docker-compose.prod.yml up -d
```

---

## 6. SSL Certificate Management

Certbot manages the certificate automatically.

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

1. Update `/opt/kaknnea-pos/admin-panel-angular/nginx.prod.conf` — change `server_name` and cert paths
2. Get new cert: `certbot certonly --standalone -d newdomain.com`
3. Rebuild admin: `docker compose -f docker-compose.prod.yml build admin && docker compose ... up -d --force-recreate admin`
4. Update `CORS_ALLOWED_ORIGINS` in `docker-compose.prod.yml` and restart backend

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
| `JWT_SECRET`           | backend        | JWT signing secret (≥32 chars)                  |
| `QR_BASE_URL`          | backend        | Base URL for QR code generation                 |
| `CORS_ALLOWED_ORIGINS` | backend        | Comma-separated list of allowed browser origins |

**To add a new allowed CORS origin** (e.g., a new Flutter web app):

1. Edit `docker-compose.prod.yml` line:
   ```
   CORS_ALLOWED_ORIGINS: https://kpos001.kaknnea.com,http://38.242.243.27,https://newapp.kaknnea.com
   ```
2. Restart backend: `docker compose -f docker-compose.prod.yml up -d --force-recreate backend`
   (No rebuild needed — it's an env var, not compiled code.)

---

## 9. Adding New Features

### Backend: new API endpoint (standard pattern)

1. **Domain entity** → `domain/YourEntity.java` (JPA `@Entity`)
2. **Flyway migration** → `db/migration/V{N}__description.sql` (next = **V67**)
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

nginx injects this at request time via `sub_filter`. To change the API URL, update `nginx.prod.conf` and rebuild only the admin image.

---

## 10. Project Structure Reference

```
kaknnea-pos/
├── backend-spring-boot/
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
│   │   └── db/migration/    # Flyway SQL (V1–V66)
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
- **Fix:** Add the frontend origin to `CORS_ALLOWED_ORIGINS` in `docker-compose.prod.yml` and restart backend (no rebuild)

### Backend container keeps restarting

```bash
docker logs kaknnea-backend --tail 100
# Common causes:
# - DB_URL wrong / MySQL not ready → wait or check mysql health
# - JWT_SECRET missing or too short (must be ≥32 chars)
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
- [ ] Set a strong `JWT_SECRET` (≥32 random characters)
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
- [ ] Rotate JWT_SECRET periodically (forces all sessions to re-login)

---

_Last updated: 2026-03-09 — Stack deployed to kpos001.kaknnea.com_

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

# 2. Stop admin to free port 80 for certbot
cd /opt/kaknnea-pos
docker compose -f docker-compose.prod.yml stop admin

# 3. Get SSL cert for kmonitor subdomain
certbot certonly --standalone -d kmonitor.kaknnea.com

# 4. Rebuild + start admin (picks up new nginx config + kmonitor cert paths)
docker compose -f docker-compose.prod.yml build admin
docker compose -f docker-compose.prod.yml up -d admin uptime-kuma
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

