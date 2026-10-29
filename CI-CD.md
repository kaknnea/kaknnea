# CI / CD Documentation

This document describes the Continuous Integration and Continuous Deployment processes for **KAKNNEA POS**.

---

## CI (Continuous Integration)

CI runs on **push to `main`/`develop`** and on **pull requests**.

### Workflow: `.github/workflows/ci.yml`

#### Backend (Java)
- Runs on **Ubuntu**.
- Uses **Temurin JDK 25 (LTS)**.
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
     - backend: `MenaLeabTest/backend-spring-boot/Dockerfile`
     - admin: `admin-panel-angular/Dockerfile.prod`
   - Pushes images to GitHub Container Registry:
     - `ghcr.io/<owner>/kaknnea-pos-backend`
     - `ghcr.io/<owner>/kaknnea-pos-admin`
   - Tags:
     - `latest`
     - commit SHA
     - tag name (e.g., `v1.0.0`)

2. **Deploy to VPS**
   - A first step validates the release tag against `^v[0-9A-Za-z._-]+$` (and rejects `latest`). The tag name is
     user-controlled, so it reaches the SSH script only through that step's output after passing the allowlist.
   - SSHs to the VPS using `appleboy/ssh-action` and works in `/opt/kaknnea-pos`. It does **not** run `git pull` (or any
     other Git command) there: `docker-compose.prod.yml` and the VPS scripts must already be present and compatible. How
     they are delivered to the VPS is **TO CONFIRM**.
   - **Selects explicit images.** The deploy uses the commit-SHA tags the build job published in the same run, never
     `latest`: `ghcr.io/<owner>/kaknnea-pos-backend:<commit-sha>` and `ghcr.io/<owner>/kaknnea-pos-admin:<commit-sha>`.
     Each reference must exactly equal its expected repository, owner and SHA (a swapped, wrong-owner, wrong-SHA or
     `latest` value fails). They are passed to Compose as `BACKEND_IMAGE` and `ADMIN_IMAGE` for each Compose process (never
     written to `.env.prod`) through one shell function. All of this is checked before the script changes directory.
   - Runs a preflight **before** the backup or any deployment action. It stops the deploy, without printing environment
     values, if:
     - Docker Compose v2 (`docker compose version`) is unavailable (there is no legacy `docker-compose` fallback);
     - `docker-compose.prod.yml` or `.env.prod` is missing;
     - an adjacent `.env` exists (it must be removed or reconciled first);
     - `docker compose -f docker-compose.prod.yml --env-file .env.prod config --quiet` fails, or reports a variable that is
       not set (only the variable name is shown). Variables that are set but empty are not detected yet;
     - the resolved configuration does not map service `backend` to the selected backend image and `admin` to the selected
       admin image (a stale Compose file on the VPS, or a variable falling back to a local `latest` default). The resolved
       configuration is filtered in a pipe and never stored or printed.
   - Prints the image references currently running (rollback reference) and the ones being deployed. Only image names are
     read; the container environment is not.
   - Then runs:
     - `backup-kaknnea-pos` (backups current stack)
     - `docker compose -f docker-compose.prod.yml --env-file .env.prod pull backend admin`
     - `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --no-deps backend admin`
       (with `BACKEND_IMAGE` / `ADMIN_IMAGE` set as above). Only `backend` and `admin` are pulled and recreated; MySQL and
       uptime-kuma are not, and there is no `--remove-orphans`.
   - Confirms both containers report the selected image references and are running.

3. **Health check**
   - After deployment, the script waits for the backend to respond on `/actuator/health`, then confirms the backend and
     admin containers are running.
   - Fails the workflow if the backend does not become healthy within ~100 seconds.
   - A failure after the recreate step can leave the application **partially updated** (backend and admin are replaced by one
     command and nothing rolls back automatically).

> ⚠️ **Not ready for production.** The workflow in this branch has not been validated end to end, and these separate
> problems remain:
> - **Backend build path corrected (not yet verified by a build).** The workflow, `ci.yml` and `deploy-from-local.sh` now
>   point at the tracked backend `MenaLeabTest/backend-spring-boot` instead of the root-level `backend-spring-boot`, which
>   has no tracked files. This was a static path correction only; no image or test run has confirmed it. The admin build
>   uses `admin-panel-angular` with the tracked `Dockerfile.prod`.
> - **Image references aligned in source (not yet exercised).** `docker-compose.prod.yml` reads
>   `${BACKEND_IMAGE:-kaknnea-pos-backend:latest}` and `${ADMIN_IMAGE:-kaknnea-pos-admin:latest}`, and the workflow supplies
>   the GHCR commit-SHA references. No image has been built, pushed or pulled to confirm this.
> - **VPS file delivery is unresolved.** With the Git pull removed, the workflow relies on the Compose file and scripts
>   already on the VPS. It stops before the backup if the Compose file does not map the services to the selected images, but
>   how that file and `/usr/local/bin/{backup,deploy}-kaknnea-pos` reach the VPS is **TO CONFIRM**.
> - **GHCR package visibility and authentication are unknown.** The workflow performs no registry login on the VPS. If the
>   packages are private, `pull` fails (before any container is recreated, but after the backup). Adding a login needs a
>   separate decision and approval.
> - **Rollback is not implemented.** The workflow only runs on a pushed `v*` tag and has no way to select an earlier
>   release. A rollback needs previously published image references selected through an approved deployment path (not yet
>   defined). The "currently running" line in the deploy log records the previous references. Rolling back container images
>   does **not** reverse Flyway migrations or guarantee compatibility with the current schema; a database restore or
>   migration recovery needs its own reviewed plan.
> - **Whole-stack restarts fall back to `latest`.** After a workflow deploy the containers run the GHCR SHA images. A manual
>   `docker compose up` without `BACKEND_IMAGE` / `ADMIN_IMAGE` recreates them from the local `kaknnea-pos-*:latest`
>   defaults, which may be old or absent. The repository helper `deploy-kaknnea-pos` now refuses (before `down`) when a
>   target container runs a `ghcr.io` image and its variable is unset. **That guard must not be removed or bypassed.**
>   `restart`, `stop` and `start` do not recreate containers and are unaffected.
> - **Also unresolved:** the release baseline and uncommitted work (including untracked migrations V152-V160), historical
>   credential exposure (no rotation has been authorised), the installed VPS helper and backup-script versions, the Compose
>   version on the VPS, and runtime Compose parsing and health behaviour.
> - Required-variable checks (`${VAR:?}`) are not yet in `docker-compose.prod.yml`; the preflight above is the interim guard.

---

## Deployment Script (Local → VPS)

In addition to GitHub Actions, there is a local deploy helper:

- `deploy-from-local.sh`

### Key Features
- Builds both frontend and backend Docker images locally (backend path corrected; see the note above).
- Exports images to tar files and copies them to the VPS.
- Does **not** sync the database by default (`SYNC_DB=0`).
- Syncs the full MySQL database from local → VPS only when intentionally enabled with `SYNC_DB=1`.
- Supports non-interactive SSH (via `SSH_PASS` / ssh keys).
- Waits for backend health by checking `/actuator/health` inside the container.
- On the VPS it loads the images, runs `backup-kaknnea-pos` and then `deploy-kaknnea-pos`. This route intentionally uses the
  **local** image references (`BACKEND_IMAGE` / `ADMIN_IMAGE` in the script; `kaknnea-pos-backend:latest` and
  `kaknnea-pos-admin:latest` for `DEPLOY_ENV=prod`) and passes both explicitly to the helper for that one invocation only
  (nothing is written to `.env.prod`). It therefore deliberately replaces any running workflow-deployed GHCR containers with
  the locally built images; use it only as a conscious emergency route.
- The repository version of `deploy-kaknnea-pos` validates the Compose configuration (Compose v2, `.env.prod` present,
  `config --quiet` with `--env-file .env.prod`) and applies the GHCR guard before it stops anything. The workflow
  additionally rejects an adjacent `.env` file; the helper has no `.env` check. Whether the installed VPS copy matches the
  repository is unconfirmed.
- The helper does not build, pull or load images; it restarts the stack with the images already on the VPS.
- It builds the backend from `MenaLeabTest/backend-spring-boot` (corrected path; see the note above, unverified by a build).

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
