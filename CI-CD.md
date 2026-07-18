# CI / CD Documentation

This document describes the Continuous Integration and Continuous Deployment processes for **KAKNNEA POS**.

---

## CI (Continuous Integration)

CI runs on **push to `main`/`develop`** and on **pull requests**.

### Workflow: `.github/workflows/ci.yml`

#### Backend (Java)
- Runs on **Ubuntu**.
- Uses **Temurin JDK 21**.
- Caches Maven dependencies.
- Runs: `./mvnw -B test`.

#### Frontend (Angular)
- Runs on **Ubuntu**.
- Uses **Node.js 20**.
- Installs dependencies with `npm ci`.
- Runs:
  - `npm run lint` (ensures linting passes)
  - `npm test -- --watch=false --browsers=ChromeHeadless`

> ⚠️ If any step fails, the CI workflow fails and changes will not merge.

---

## CD (Continuous Deployment)

Deployment is triggered on **tag push matching `v*`**.

### Workflow: `.github/workflows/deploy-prod.yml`

1. **Build & Publish Docker Images**
   - Builds two images:
     - backend: `backend-spring-boot/Dockerfile`
     - admin: `admin-panel-angular/Dockerfile.prod`
   - Pushes images to GitHub Container Registry:
     - `ghcr.io/<owner>/kaknnea-pos-backend`
     - `ghcr.io/<owner>/kaknnea-pos-admin`
   - Tags:
     - `latest`
     - commit SHA
     - tag name (e.g., `v1.0.0`)

2. **Deploy to VPS**
   - SSHs to the VPS using `appleboy/ssh-action`.
   - Runs the following on the server:
     - `backup-kaknnea-pos` (backups current stack)
     - `docker compose -f docker-compose.prod.yml pull`
     - `docker compose -f docker-compose.prod.yml up -d --remove-orphans`

3. **Health check**
   - After deployment, the script waits for the backend to respond on `/actuator/health`
   - Fails the workflow if the backend does not become healthy within ~100 seconds.

---

## Deployment Script (Local → VPS)

In addition to GitHub Actions, there is a local deploy helper:

- `deploy-from-local.sh`

### Key Features
- Builds both frontend and backend Docker images locally.
- Exports images to tar files and copies them to the VPS.
- Does **not** sync the database by default (`SYNC_DB=0`).
- Syncs the full MySQL database from local → VPS only when intentionally enabled with `SYNC_DB=1`.
- Supports non-interactive SSH (via `SSH_PASS` / ssh keys).
- Waits for backend health by checking `/actuator/health` inside the container.

### Usage Examples

#### Production deploy without DB sync

```bash
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 SSH_PASS='YOUR_SSH_PASSWORD' ./deploy-from-local.sh
```

#### UAT deploy without DB sync

```bash
DEPLOY_ENV=uat SYNC_DB=0 SKIP_BACKUP=0 SSH_PASS='YOUR_SSH_PASSWORD' ./deploy-from-local.sh
```

#### DB sync caution

```bash
# UAT refresh only, if intentionally replacing UAT data:
DEPLOY_ENV=uat SYNC_DB=1 SKIP_BACKUP=0 SSH_PASS='YOUR_SSH_PASSWORD' ./deploy-from-local.sh

# Production DB sync is blocked unless ALLOW_PROD_DB_SYNC=1 is also set.
# Do not use it unless the explicit goal is to replace production data.
```

---

## Recommended Best Practices (for production)

- **Use Git tags** for deployments (e.g., `v1.0.0`).
- **Enable environment protection** in GitHub (require approvals before deploying).
- **Keep secrets secure**: `VPS_SSH_KEY`, `VPS_HOST`, `VPS_USER` in GitHub Secrets.
- **Monitor health checks** and add alerting (e.g., uptime monitor).
- **Keep production data isolated**: deploy code with `SYNC_DB=0`; take a backup before every production update.
- **Verify frontend bundle shape** after Angular releases: the initial bundle should stay lazy-loaded, with `main` around `108 KB` raw rather than several MB.

---

## Troubleshooting

### Failing Frontend Tests
- Run locally: `cd admin-panel-angular && npm test`
- Ensure ChromeHeadless is available and dependencies are installed.

### Deploy fails in GH Actions
- Check the workflow run logs in GitHub.
- Confirm VPS SSH access works and target directory exists.

---

*Last updated: 2026-05-13*
