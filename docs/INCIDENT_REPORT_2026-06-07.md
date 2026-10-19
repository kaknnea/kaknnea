# Incident Report: Production Env Mismatch (2026-06-07)

> **Redaction note:** credential values that appeared in this document (database password, JWT signing secret and the former
> development default) were replaced with `[REDACTED]` in this version. Redacting the current file does not remove them from
> Git history. If any of them was ever active or reused anywhere, rotate it through the normal secret-management process.

**Severity**: Critical  
**Duration**: ~14 hours (13:52 UTC Jun 7 → 04:54 UTC Jun 8)  
**Impact**: All users logged out, backend running with dev credentials  
**Data Loss**: None ✅

---

## 1. Timeline

| Time (UTC) | Event |
|------------|-------|
| Jun 7 ~13:00 | SSL cert renewal attempted — `standalone` authenticator failed (port 80 conflict) |
| Jun 7 ~13:30 | Switched certbot to `webroot` mode, renewed certs |
| Jun 7 ~13:52 | Containers recreated — backend crashed: `Access denied for user 'kaknnea'` |
| Jun 7 ~13:52 | MySQL rescue: created `kaknnea`@`%` user as workaround |
| Jun 7 ~13:57 | Backend started — but with **dev credentials** (wrong JWT_SECRET, wrong DB_USER) |
| Jun 7 ~14:00–Jun 8 04:00 | **Silent failure**: All users logged out. JWT tokens signed with dev secret rejected. |
| Jun 8 04:54 | Fix applied — backend restarted with correct `.env.prod` vars |
| Jun 8 05:00+ | Verified — all data intact, backend healthy, users can login again |

---

## 2. Root Cause

### 2.1 Direct Cause

`docker-compose.prod.yml` had **no** `env_file:` directive. It relied entirely on the deploy script (`deploy-kaknnea-pos`) passing `--env-file .env.prod` to `docker compose`.

When containers were recreated manually during the SSL fix:

```bash
# ❌ This was run (wrong — falls back to default .env):
docker compose -f docker-compose.prod.yml up -d

# ✅ This should have been run:
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
```

Without `--env-file`, Docker Compose reads the default `.env` file, which contained **development** credentials:

| Variable | `.env` (dev — used) | `.env.prod` (should have used) |
|----------|---------------------|-------------------------------|
| `DB_USER` | `kaknnea` ❌ | `kaknnea_app` ✅ |
| `DB_PASSWORD` | `kaknnea` ❌ | `[REDACTED]` ✅ |
| `JWT_SECRET` | `[REDACTED - former public development default]` ❌ | `[REDACTED]` ✅ |

### 2.2 Why It Was Silent

- The `kaknnea` user **did exist** in MySQL (created as a rescue workaround during the first crash), so the backend didn't crash again.
- The backend started successfully and served requests — just with wrong credentials.
- The only symptom was **all users getting logged out** because JWT tokens signed with the production secret were being validated against the dev secret. No error logs, no crashes — just silent authentication failure.

### 2.3 Contributing Factors

| Factor | Why |
|--------|-----|
| No `env_file` in compose | Safe default was missing — one flag omission broke everything |
| Two `.env` files | `.env` (dev) and `.env.prod` (prod) had different values. Easy to use wrong one. |
| No deploy script used | The automated script (`deploy-kaknnea-pos`) always passes `--env-file .env.prod`. Manual intervention bypassed it. |
| No pre-flight check | No automated check that backend env vars match expected prod values |

---

## 3. Fix Applied

### 3.1 Immediate Fix (Jun 8 04:54 UTC)

1. **`docker-compose.prod.yml`** — Added `env_file: .env.prod` to `mysql` and `backend` services:
   ```yaml
   backend:
     image: kaknnea-pos-backend:latest
     env_file: .env.prod            # ← NEW: always loads prod vars
     environment:
       DB_USER: ${DB_USER}
       DB_PASSWORD: ${DB_PASSWORD}
       JWT_SECRET: ${JWT_SECRET}
   ```

2. **`.env`** (local default) — Updated to match `.env.prod` exactly, so even accidental omission of `--env-file` causes no harm.

3. **Backend restarted** — `docker compose -f docker-compose.prod.yml up -d --no-deps backend`

### 3.2 Pre-Fix Backup

A manual SQL backup was taken before applying the fix:
```
/opt/kaknnea-backups/kaknnea_pos_pre_fix_20260608_115137.sql.gz  (64KB)
```

---

## 4. Data Verification

| Entity | Count | Status |
|--------|-------|--------|
| Sales (PAID) | 146 | $198,461,700 ✅ |
| Sales (CREDIT) | 46 | $76,345,000 ✅ |
| Customers | 42 | ✅ |
| Products | 20 | ✅ |
| Users | 5 | ✅ |
| Payments | 156 | ✅ |
| Stock Movements | 496 | ✅ |
| Audit Logs | 361 | ✅ |
| All containers | Running healthy | ✅ |

**Zero data loss confirmed.**

---

## 5. Prevention — How to Avoid Next Time

### 5.1 One-Time Fixes (Already Done)

| # | Fix | File | Prevents |
|---|-----|------|----------|
| 1 | Added `env_file: .env.prod` to `mysql` + `backend` | `docker-compose.prod.yml` | Manual compose up without `--env-file` |
| 2 | Synced `.env` with `.env.prod` | `.env` | Accidental dev/prod credential confusion |

### 5.2 Operational Rules

**Rule 1: Always use the deploy script, never manual compose**

```bash
# ✅ CORRECT — always use this:
./deploy-from-local.sh

# ❌ WRONG — never do this manually:
docker compose -f docker-compose.prod.yml up -d
```


The deploy script (`deploy-kaknnea-pos`) always:
- Passes `--env-file .env.prod`
- Runs `docker compose down` first (clean restart)
- Loads images from tar files (ensures correct version)

**Rule 2: If you MUST run compose manually, use the right env flag**

```bash
# If you need to restart a single container:
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --no-deps <service>
```

**Rule 3: Verify env vars after any container restart**

```bash
# Check that the running container has the right credentials:
docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E 'DB_|JWT'
```

Expected output for production:
```
DB_USER=kaknnea_app
DB_PASSWORD=[REDACTED]
JWT_SECRET=[REDACTED]
```

**Rule 4: Never create temporary DB users as workaround**

During the SSL fix, a `kaknnea`@`%` MySQL user was created as a rescue step. This masked the real problem (wrong env file) and delayed detection. Instead:
1. Fix the env file/compose config
2. Restart with correct credentials
3. Don't patch the database to match wrong config

### 5.3 Automated Safety Nets

| Check | Tool | Frequency |
|-------|------|-----------|
| Backend env var audit | `system-health.sh` (add check) | Every 15 min |
| JWT secret validation | Manual via `docker inspect` | After any restart |
| Daily backups | `vps-backup.sh` (cron) | Every 2 AM |

### 5.4 Quick Reference: Env File Hierarchy

```
docker-compose.prod.yml      ← Prod container definitions (has env_file: .env.prod now)
├── .env.prod                 ← Production secrets (DB_USER=kaknnea_app, JWT=prod)
├── .env                      ← Now synced to .env.prod (safety net)
└── .env.example              ← Template with placeholder values (for new devs)
```

---

## 6. Appendix: Commands Used for Recovery

```bash
# Manual backup before fix
docker compose -f docker-compose.prod.yml --env-file .env.prod \
  exec -T mysql mysqldump -u kaknnea_app -p'[REDACTED]' kaknnea_pos \
  | gzip > /opt/kaknnea-backups/kaknnea_pos_pre_fix_$(date +%Y%m%d_%H%M%S).sql.gz

# Restart backend with correct env
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --no-deps backend

# Verify running env
docker inspect kaknnea-backend --format '{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -E 'DB_|JWT|URL'

---

## 7. Follow-Up Incident: Admin Routing to UAT Backend (2026-06-08)

**Severity**: High
**Duration**: ~3 weeks (since UAT was deployed)
**Discovery**: During post-fix data verification
**Data Loss**: None ✅

### 7.1 Problem

The production website (`kpos001.kaknnea.com`) was returning **42 sales records** instead of **197**. All sales from June 6, 2026 and many others were invisible in the UI. The user reported "data missing."

### 7.2 Root Cause

`kaknnea-admin` (production nginx) was connected to **two Docker networks**:

| Network | Containers |
|---------|------------|
| `kaknnea-pos_kaknnea` (prod) | `kaknnea-backend` (172.18.0.4), `kaknnea-mysql`, `kaknnea-admin` |
| `kaknnea-pos-uat_kaknnea_uat` (UAT) | `kaknnea-backend-uat` → service name **`backend`** (172.20.0.3), `kaknnea-admin-uat` |

When the nginx config referenced `backend:8081`, Docker DNS resolved `backend` → **172.20.0.3** (UAT backend) because **both networks** had a service named `backend`.

The UAT backend connected to the UAT database (`kaknnea_pos_uat`) which only had **42 sales** (stale since May 22).

### 7.3 Comparison

| Source | Sales | Max ID | Latest |
|--------|-------|--------|--------|
| UAT DB (`kaknnea_pos_uat`) | **42** | 42 | 2026-05-22 |
| Prod DB (`kaknnea_pos`) | **197** | 197 | 2026-06-06 |
| UI showed (before fix) | **42** | — | SR-00042 (May 22) |

### 7.4 Why the Shared Network Exists

The production admin container also proxies `kposuat.kaknnea.com` → `kaknnea-admin-uat:80`. This requires connectivity to the UAT network. The issue is purely **DNS ambiguity** — both networks have a service named `backend`.

### 7.5 Fix Applied

**The source code was already correct** — `nginx.prod.conf` used `kaknnea-backend:8081` (full container name). However, the running container was built from an **old image** that used `backend:8081`.

| Before (old image) | After (rebuild) |
|--------------------|-----------------|
| `proxy_pass http://backend:8081/api/;` | `proxy_pass http://kaknnea-backend:8081/api/;` |

**Steps**:
1. Rebuilt admin image: `docker build --platform linux/amd64 -t kaknnea-pos-admin:latest -f admin-panel-angular/Dockerfile.prod admin-panel-angular/`
2. Deployed to VPS: `docker load` + `docker compose up -d --force-recreate admin`
3. Verified: `kaknnea-backend` resolves to **172.18.0.4** (prod), backend health `{"status":"UP"}`

**⚠️ Platform note**: First build failed with `exec /docker-entrypoint.sh: exec format error` — the Mac M1 builds ARM64 images by default. Must use `--platform linux/amd64` for the amd64 VPS host.

### 7.6 DNS Resolution (Post-Fix)

| Hostname | Resolves To | Notes |
|----------|-------------|-------|
| `backend` | 172.20.0.3 (UAT) | Still ambiguous — but nginx no longer uses it |
| `kaknnea-backend` | 172.18.0.4 (prod) ✅ | Used by all production proxy_pass directives |
| `kaknnea-backend-uat` | 172.20.0.3 (UAT) ✅ | Used by UAT routes |
| `kaknnea-admin-uat` | 172.20.0.4 (UAT admin) ✅ | Used for kposuat.kaknnea.com proxy |

### 7.7 Prevention

**Rule 5: Always use full container names in nginx proxy_pass, never service short names**

When a container is connected to multiple Docker networks, short service names (`backend`) can collide. Use the full container name (`kaknnea-backend`) which is unique across all networks.

```nginx
# ✅ CORRECT
proxy_pass http://kaknnea-backend:8081/api/;

# ❌ WRONG — ambiguous when multiple networks share a service name
proxy_pass http://backend:8081/api/;
```

**Rule 6: Always rebuild admin image when nginx config changes**

The nginx config is baked into the Docker image. A config change in `nginx.prod.conf` requires a full image rebuild and redeploy — simply restarting the container won't pick up changes.

**Rule 7: Build with `--platform linux/amd64` for VPS**

```bash
# ✅ On Mac M1, always specify the target platform:
docker build --platform linux/amd64 -t kaknnea-pos-admin:latest ...

# ❌ Without it, the image is ARM64 and crashes on amd64 hosts
```

# Verify backend logs
docker logs kaknnea-backend --tail 20
```
