#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# Deploy Kaknnea POS from local machine to VPS
#
# Steps:
# 1) Build frontend (Angular admin) and backend (Spring Boot) Docker images
# 2) Export images to tar files
# 3) Copy tar files to VPS
# 4) On VPS: load images, run backup-kaknnea-pos, then deploy-kaknnea-pos
#
# Prerequisites:
# - Docker installed and running locally
# - SSH access to the VPS (root or a user with Docker permissions)
# - On the VPS, these scripts already exist and are executable:
#     /usr/local/bin/backup-kaknnea-pos
#     /usr/local/bin/deploy-kaknnea-pos
###############################################################################

### CONFIG ####################################################################
# SSH user and host for your VPS
VPS_HOST="${VPS_HOST:-root@38.242.243.27}"

# Remote directory on VPS to store image tarballs and backups
REMOTE_DIR="${REMOTE_DIR:-/opt/kaknnea-backups}"

# Local project directory (this repo) on your Mac
PROJECT_DIR="${PROJECT_DIR:-$HOME/Documents/develop/kaknnea-pos}"

# Deployment target: prod or uat
DEPLOY_ENV="${DEPLOY_ENV:-prod}"

# Optional override for deploy backup + deploy scripts. Defaults are selected
# after DEPLOY_ENV is known.
BACKUP_CMD="${BACKUP_CMD:-}"
DEPLOY_CMD="${DEPLOY_CMD:-}"

# Optional skip backup (set SKIP_BACKUP=1 to skip running the backup step)
SKIP_BACKUP="${SKIP_BACKUP:-0}"

# Optional DB sync from local -> remote (set SYNC_DB=1 to enable)
SYNC_DB="${SYNC_DB:-0}"
# When SYNC_ONLY=1 the script will only sync the DB and exit (no build / deploy)
SYNC_ONLY="${SYNC_ONLY:-0}"
#
# Production safety:
# - By default this script refuses to overwrite the production DB.
# - To intentionally allow a production DB sync, set ALLOW_PROD_DB_SYNC=1.
ALLOW_PROD_DB_SYNC="${ALLOW_PROD_DB_SYNC:-0}"
PRODUCTION_HOST_MATCH="${PRODUCTION_HOST_MATCH:-38.242.243.27}"
LOCAL_DB_CONTAINER="${LOCAL_DB_CONTAINER:-kaknnea-pos-mysql-1}"
REMOTE_DB_CONTAINER="${REMOTE_DB_CONTAINER:-}"
DB_NAME="${DB_NAME:-}"
DB_USER="${DB_USER:-root}"
# Passwords can differ between local and remote; set either/both as needed.
DB_PASS="${DB_PASS:-}"
DB_PASS_LOCAL="${DB_PASS_LOCAL:-$DB_PASS}"
DB_PASS_REMOTE="${DB_PASS_REMOTE:-$DB_PASS}"

# Optional SSH options
SSH_KEY="${SSH_KEY:-}"        # path to SSH private key (optional)
SSH_PASS="${SSH_PASS:-}"      # password for SSH (optional, requires sshpass)

# Optional remote permission fixes: ensure deploy scripts and tarballs are executable
# Set to 0 to skip adjusting permissions on remote host.
FIX_REMOTE_PERMS="${FIX_REMOTE_PERMS:-1}"

# Optional local smoke tests after deploy (runs Playwright tests against deployed app)
# Set to 1 to run smoke tests after deployment.
RUN_SMOKE_TESTS="${RUN_SMOKE_TESTS:-0}"

case "$DEPLOY_ENV" in
  prod)
    BACKUP_CMD="${BACKUP_CMD:-backup-kaknnea-pos}"
    DEPLOY_CMD="${DEPLOY_CMD:-deploy-kaknnea-pos}"
    REMOTE_DB_CONTAINER="${REMOTE_DB_CONTAINER:-kaknnea-mysql}"
    DB_NAME="${DB_NAME:-kaknnea_pos}"
    ADMIN_IMAGE="${ADMIN_IMAGE:-kaknnea-pos-admin:latest}"
    BACKEND_IMAGE="${BACKEND_IMAGE:-kaknnea-pos-backend:latest}"
    ADMIN_DOCKERFILE="${ADMIN_DOCKERFILE:-admin-panel-angular/Dockerfile.prod}"
    ADMIN_TAR="${ADMIN_TAR:-kaknnea-pos-admin-new.tar}"
    BACKEND_TAR="${BACKEND_TAR:-kaknnea-pos-backend-new.tar}"
    REMOTE_BACKEND_CONTAINER="${REMOTE_BACKEND_CONTAINER:-kaknnea-backend}"
    ;;
  uat)
    BACKUP_CMD="${BACKUP_CMD:-backup-kaknnea-pos-uat}"
    DEPLOY_CMD="${DEPLOY_CMD:-deploy-kaknnea-pos-uat}"
    REMOTE_DB_CONTAINER="${REMOTE_DB_CONTAINER:-kaknnea-mysql-uat}"
    DB_NAME="${DB_NAME:-kaknnea_pos_uat}"
    ADMIN_IMAGE="${ADMIN_IMAGE:-kaknnea-pos-admin-uat:latest}"
    BACKEND_IMAGE="${BACKEND_IMAGE:-kaknnea-pos-backend-uat:latest}"
    ADMIN_DOCKERFILE="${ADMIN_DOCKERFILE:-admin-panel-angular/Dockerfile.uat}"
    ADMIN_TAR="${ADMIN_TAR:-kaknnea-pos-admin-uat-new.tar}"
    BACKEND_TAR="${BACKEND_TAR:-kaknnea-pos-backend-uat-new.tar}"
    REMOTE_BACKEND_CONTAINER="${REMOTE_BACKEND_CONTAINER:-kaknnea-backend-uat}"
    ;;
  *)
    echo "ERROR: DEPLOY_ENV must be prod or uat, got '$DEPLOY_ENV'." >&2
    exit 1
    ;;
esac

### HELPERS ###################################################################

info() {
  echo ">>> $*"
}

is_production_host() {
  [[ "$VPS_HOST" == *"$PRODUCTION_HOST_MATCH"* ]]
}

cleanup() {
  rm -f "$PROJECT_DIR/$ADMIN_TAR" "$PROJECT_DIR/$BACKEND_TAR" || true
}

trap cleanup EXIT

### IMPLEMENTATION ############################################################

info "Using VPS host: $VPS_HOST"
info "Using deploy environment: $DEPLOY_ENV"
info "Using remote dir on VPS: $REMOTE_DIR"
info "Using local project dir: $PROJECT_DIR"

# Validate local environment
if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker not found in PATH." >&2
  exit 1
fi

SSH_OPTS="-o ConnectTimeout=10"
if [[ -n "$SSH_KEY" ]]; then
  SSH_OPTS+=" -i $SSH_KEY"
fi

# When not using an explicit SSH password, enforce non-interactive behavior so the script fails fast
# instead of hanging if password auth is required.
if [[ -z "$SSH_PASS" ]]; then
  SSH_OPTS+=" -o BatchMode=yes"
fi

if [[ -n "$SSH_PASS" ]]; then
  # Force password auth (avoid publickey failures) and disable host key prompts
  # Use sshpass to avoid interactive password entry.
  SSH_OPTS+=" -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
fi

SSH_CMD() {
  if [[ -n "$SSH_PASS" ]]; then
    if ! command -v sshpass >/dev/null 2>&1; then
      echo "ERROR: sshpass is required when using SSH_PASS." >&2
      exit 1
    fi
    sshpass -p "$SSH_PASS" ssh $SSH_OPTS "$@"
  else
    # BatchMode prevents ssh from prompting for a password; it will fail fast instead.
    ssh $SSH_OPTS "$@"
  fi
}

SCP_CMD() {
  if [[ -n "$SSH_PASS" ]]; then
    sshpass -p "$SSH_PASS" scp $SSH_OPTS "$@"
  else
    scp $SSH_OPTS "$@"
  fi
}

if ! SSH_CMD "$VPS_HOST" "echo connected" >/dev/null 2>&1; then
  echo "ERROR: cannot SSH to $VPS_HOST" >&2
  exit 1
fi

cd "$PROJECT_DIR"

if [[ "$SYNC_DB" == "1" ]]; then
  if [[ "$DEPLOY_ENV" == "prod" ]] && is_production_host && [[ "$ALLOW_PROD_DB_SYNC" != "1" ]]; then
    echo "ERROR: refusing to overwrite the production database on $VPS_HOST." >&2
    echo "Set ALLOW_PROD_DB_SYNC=1 only if you explicitly intend to replace production data." >&2
    exit 1
  fi

  info "Syncing database from local -> remote (local: $LOCAL_DB_CONTAINER, remote: $REMOTE_DB_CONTAINER, db: $DB_NAME)"

  # Auto-detect local and remote MySQL passwords if not explicitly provided
  if [[ -z "$DB_PASS_LOCAL" ]]; then
    # Default to compose defaults if env vars were not provided.
    # The local docker-compose.yml uses MYSQL_PASSWORD=kaknnea and sets root password to the same.
    DB_PASS_LOCAL=$(docker exec -i "$LOCAL_DB_CONTAINER" printenv MYSQL_ROOT_PASSWORD 2>/dev/null || true)
    if [[ -z "$DB_PASS_LOCAL" ]]; then
      DB_PASS_LOCAL=$(docker exec -i "$LOCAL_DB_CONTAINER" printenv MYSQL_PASSWORD 2>/dev/null || true)
    fi
    if [[ -z "$DB_PASS_LOCAL" ]]; then
      DB_PASS_LOCAL="kaknnea"
      info "DB_PASS_LOCAL not detected; defaulting to 'kaknnea' (docker-compose default)"
    fi
  fi

  if [[ -z "$DB_PASS_REMOTE" ]]; then
    # Try to read remote container env via SSH. If it fails, continue without a password.
    DB_PASS_REMOTE=$(SSH_CMD "$VPS_HOST" "docker exec -i $REMOTE_DB_CONTAINER printenv MYSQL_ROOT_PASSWORD 2>/dev/null || true" || true)
    if [[ -z "$DB_PASS_REMOTE" ]]; then
      DB_PASS_REMOTE=$(SSH_CMD "$VPS_HOST" "docker exec -i $REMOTE_DB_CONTAINER printenv MYSQL_PASSWORD 2>/dev/null || true" || true)
    fi
  fi

  # Build mysql client password args (omit -p if no password provided)
  if [[ -n "$DB_PASS_LOCAL" ]]; then
    DB_PASS_ARG_LOCAL="-p$DB_PASS_LOCAL"
  else
    DB_PASS_ARG_LOCAL=""
  fi
  if [[ -n "$DB_PASS_REMOTE" ]]; then
    DB_PASS_ARG_REMOTE="-p$DB_PASS_REMOTE"
  else
    DB_PASS_ARG_REMOTE=""
  fi

  if [[ "$SKIP_BACKUP" != "1" ]]; then
    info "Running remote backup before database sync..."
    SSH_CMD "$VPS_HOST" "$BACKUP_CMD"
  else
    info "Skipping remote backup before database sync (SKIP_BACKUP=1)"
  fi

  # Dump from local and restore on remote (non-interactive)
  # If DB_PASS_* is empty but the container has a password, the env detection above should populate it.
  # Use --add-drop-database to ensure the remote DB is fully replaced with local data.
  docker exec -i "$LOCAL_DB_CONTAINER" mysqldump --single-transaction --routines --events --add-drop-database --databases "$DB_NAME" -u "$DB_USER" $DB_PASS_ARG_LOCAL | \
    SSH_CMD "$VPS_HOST" "docker exec -i $REMOTE_DB_CONTAINER mysql -u $DB_USER $DB_PASS_ARG_REMOTE"

  # Optional: compare table counts between local and remote after sync
  if [[ "${SKIP_DB_CHECK:-0}" != "1" ]]; then
    info "Verifying critical table row counts between local and remote databases..."

    # Tables that affect permissions/authentication + pricing
    CHECK_TABLES=(
      users
      roles
      permissions
      user_roles
      role_permissions
      price_lists
      price_list_items
      products
      stocks
    )

    mismatch=0
    for t in "${CHECK_TABLES[@]}"; do
      local_count=$(docker exec -i "$LOCAL_DB_CONTAINER" mysql -N -B -u "$DB_USER" $DB_PASS_ARG_LOCAL -e "SELECT COUNT(*) FROM $t;" "$DB_NAME" || echo "ERROR")
      remote_count=$(SSH_CMD "$VPS_HOST" "docker exec -i $REMOTE_DB_CONTAINER mysql -N -B -u $DB_USER $DB_PASS_ARG_REMOTE -e \"SELECT COUNT(*) FROM $t;\" $DB_NAME" || echo "ERROR")

      if [[ "$local_count" != "$remote_count" ]]; then
        mismatch=1
        echo "  [MISMATCH] $t: local=$local_count remote=$remote_count"
      else
        echo "  [OK]       $t: $local_count"
      fi
    done

    if [[ "$mismatch" -eq 0 ]]; then
      info "Critical table counts match between local and remote."
    else
      echo "WARNING: Some critical tables differ between local and remote. This may indicate sync issues." >&2
    fi
  fi

  if [[ "$SYNC_ONLY" == "1" ]]; then
    info "SYNC_ONLY=1: database sync complete, exiting without deploy."
    exit 0
  fi
fi

# The two image references are passed to the remote helper below (inside a single-quoted SSH argument), so refuse anything
# outside a plain image-reference character set before building or transferring anything.
for _img in "$BACKEND_IMAGE" "$ADMIN_IMAGE"; do
  if [[ ! "$_img" =~ ^[A-Za-z0-9][A-Za-z0-9._/:-]*$ ]]; then
    echo "ERROR: BACKEND_IMAGE / ADMIN_IMAGE contain characters that are not allowed in an image reference." >&2
    exit 1
  fi
done

info "Building Docker images locally..."

info "Building frontend image: $ADMIN_IMAGE"
docker build --platform=linux/amd64 --pull -t "$ADMIN_IMAGE" \
  -f "$ADMIN_DOCKERFILE" \
  admin-panel-angular

info "Building backend image: $BACKEND_IMAGE"
docker build --platform=linux/amd64 --pull -t "$BACKEND_IMAGE" \
  MenaLeabTest/backend-spring-boot

info "Exporting images to tar files..."
docker save -o "$ADMIN_TAR" "$ADMIN_IMAGE"
docker save -o "$BACKEND_TAR" "$BACKEND_IMAGE"

info "Ensuring remote backup directory exists on VPS..."
SSH_CMD "$VPS_HOST" "mkdir -p '$REMOTE_DIR'"

info "Copying image tar files to VPS..."
SCP_CMD "$ADMIN_TAR" "$BACKEND_TAR" "$VPS_HOST":"$REMOTE_DIR/"

info "Loading images and running backup + deploy on VPS..."
SSH_CMD "$VPS_HOST" "BACKUP_CMD='$BACKUP_CMD' DEPLOY_CMD='$DEPLOY_CMD' SKIP_BACKUP='$SKIP_BACKUP' FIX_REMOTE_PERMS='${FIX_REMOTE_PERMS:-0}' REMOTE_DIR='$REMOTE_DIR' ADMIN_TAR='$ADMIN_TAR' BACKEND_TAR='$BACKEND_TAR' LOCAL_BACKEND_IMAGE='$BACKEND_IMAGE' LOCAL_ADMIN_IMAGE='$ADMIN_IMAGE' REMOTE_BACKEND_CONTAINER='$REMOTE_BACKEND_CONTAINER' bash -s" <<'EOF'
set -euo pipefail
cd "$REMOTE_DIR"

if [[ "$SKIP_BACKUP" != "1" ]]; then
  if ! command -v "$BACKUP_CMD" >/dev/null 2>&1; then
    echo "ERROR: $BACKUP_CMD not found on remote host" >&2
    exit 1
  fi
else
  echo "Skipping backup (SKIP_BACKUP=1)"
fi

if ! command -v "$DEPLOY_CMD" >/dev/null 2>&1; then
  echo "ERROR: $DEPLOY_CMD not found on remote host" >&2
  exit 1
fi

docker load -i "$ADMIN_TAR"
docker load -i "$BACKEND_TAR"

if [[ "${FIX_REMOTE_PERMS:-0}" != "0" ]]; then
  echo ">>> Fixing remote permissions for deploy scripts and tarballs"
  chmod +x "$REMOTE_DIR/$ADMIN_TAR" "$REMOTE_DIR/$BACKEND_TAR" 2>/dev/null || true
  chmod +x "$(command -v "$BACKUP_CMD" 2>/dev/null || echo /usr/local/bin/$BACKUP_CMD)" 2>/dev/null || true
  chmod +x "$(command -v "$DEPLOY_CMD" 2>/dev/null || echo /usr/local/bin/$DEPLOY_CMD)" 2>/dev/null || true
fi

if [[ "$SKIP_BACKUP" != "1" ]]; then
  "$BACKUP_CMD"
fi
# The images loaded above are intentionally the local ones. Pass both references explicitly to the helper, for this one
# invocation only (nothing is written to .env.prod), so its guard against replacing ghcr.io containers does not need a bypass.
BACKEND_IMAGE="$LOCAL_BACKEND_IMAGE" ADMIN_IMAGE="$LOCAL_ADMIN_IMAGE" "$DEPLOY_CMD"

echo '>>> Verifying backend health on VPS...'
# Backend port is not published on the host; check health from inside the backend container.
health_ok=0
for i in {1..20}; do
  if docker exec -i "$REMOTE_BACKEND_CONTAINER" curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/actuator/health >/dev/null 2>&1; then
    http_code=$(docker exec -i "$REMOTE_BACKEND_CONTAINER" curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/actuator/health 2>/dev/null || echo "000")
  else
    http_code="000"
  fi

  if [[ "$http_code" == "200" ]]; then
    health_ok=1
    break
  fi

  echo "  waiting for backend health (attempt $i/20, got $http_code)..."
  sleep 3
done

if [[ "$health_ok" != "1" ]]; then
  echo "ERROR: backend health check failed (inside container)" >&2
  echo "Last HTTP status: $http_code" >&2
  exit 1
fi

echo '>>> Running full post-deploy validation...'
if command -v post-deploy-check >/dev/null 2>&1; then
  post-deploy-check || {
    echo "ERROR: post-deploy validation FAILED!" >&2
    exit 1
  }
else
  echo "  post-deploy-check not found — skipping"
fi
EOF

  info "Deployment completed successfully. Backend health check passed."

if [[ "${RUN_SMOKE_TESTS:-0}" == "1" ]]; then
  info "Running local smoke tests (Playwright) against deployed backend..."
  (cd "$PROJECT_DIR/admin-panel-angular" && npx playwright test e2e/sales.spec.ts --config=playwright.config.ts)
  info "Smoke tests complete."
fi
