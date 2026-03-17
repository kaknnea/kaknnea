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
# Notes: ssh: root@38.242.243.27 password: Sp20071731
# SSH user and host for your VPS
VPS_HOST="${VPS_HOST:-root@38.242.243.27}"

# Remote directory on VPS to store image tarballs and backups
REMOTE_DIR="${REMOTE_DIR:-/opt/kaknnea-backups}"

# Local project directory (this repo) on your Mac
PROJECT_DIR="${PROJECT_DIR:-$HOME/Documents/develop/kaknnea-pos}"

# Optional override for deploy backup + deploy scripts
BACKUP_CMD="${BACKUP_CMD:-backup-kaknnea-pos}"
DEPLOY_CMD="${DEPLOY_CMD:-deploy-kaknnea-pos}"

# Optional skip backup (set SKIP_BACKUP=1 to skip running the backup step)
SKIP_BACKUP="${SKIP_BACKUP:-0}"

# Optional DB sync from local -> remote (set SYNC_DB=1 to enable)
SYNC_DB="${SYNC_DB:-0}"
# When SYNC_ONLY=1 the script will only sync the DB and exit (no build / deploy)
SYNC_ONLY="${SYNC_ONLY:-0}"
LOCAL_DB_CONTAINER="${LOCAL_DB_CONTAINER:-kaknnea-pos-mysql-1}"
REMOTE_DB_CONTAINER="${REMOTE_DB_CONTAINER:-kaknnea-mysql}"
DB_NAME="${DB_NAME:-kaknnea_pos}"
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

### HELPERS ###################################################################

info() {
  echo ">>> $*"
}

cleanup() {
  rm -f "$PROJECT_DIR/kaknnea-pos-admin-new.tar" "$PROJECT_DIR/kaknnea-pos-backend-new.tar" || true
}

trap cleanup EXIT

### IMPLEMENTATION ############################################################

info "Using VPS host: $VPS_HOST"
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

info "Building Docker images locally..."

info "Building frontend image: kaknnea-pos-admin:latest"
docker build --platform=linux/amd64 --pull -t kaknnea-pos-admin:latest \
  -f admin-panel-angular/Dockerfile.prod \
  admin-panel-angular

info "Building backend image: kaknnea-pos-backend:latest"
docker build --platform=linux/amd64 --pull -t kaknnea-pos-backend:latest \
  backend-spring-boot

info "Exporting images to tar files..."
docker save -o kaknnea-pos-admin-new.tar kaknnea-pos-admin:latest
docker save -o kaknnea-pos-backend-new.tar kaknnea-pos-backend:latest

info "Ensuring remote backup directory exists on VPS..."
SSH_CMD "$VPS_HOST" "mkdir -p '$REMOTE_DIR'"

info "Copying image tar files to VPS..."
SCP_CMD kaknnea-pos-admin-new.tar kaknnea-pos-backend-new.tar "$VPS_HOST":"$REMOTE_DIR/"

info "Loading images and running backup + deploy on VPS..."
SSH_CMD "$VPS_HOST" "BACKUP_CMD='$BACKUP_CMD' DEPLOY_CMD='$DEPLOY_CMD' SKIP_BACKUP='$SKIP_BACKUP' FIX_REMOTE_PERMS='${FIX_REMOTE_PERMS:-0}' REMOTE_DIR='$REMOTE_DIR' bash -s" <<'EOF'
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

docker load -i kaknnea-pos-admin-new.tar
docker load -i kaknnea-pos-backend-new.tar

if [[ "${FIX_REMOTE_PERMS:-0}" != "0" ]]; then
  echo ">>> Fixing remote permissions for deploy scripts and tarballs"
  chmod +x "$REMOTE_DIR/kaknnea-pos-admin-new.tar" "$REMOTE_DIR/kaknnea-pos-backend-new.tar" 2>/dev/null || true
  chmod +x "$(command -v "$BACKUP_CMD" 2>/dev/null || echo /usr/local/bin/$BACKUP_CMD)" 2>/dev/null || true
  chmod +x "$(command -v "$DEPLOY_CMD" 2>/dev/null || echo /usr/local/bin/$DEPLOY_CMD)" 2>/dev/null || true
fi

if [[ "$SKIP_BACKUP" != "1" ]]; then
  "$BACKUP_CMD"
fi
"$DEPLOY_CMD"

echo '>>> Verifying backend health on VPS...'
# Backend port is not published on the host; check health from inside the backend container.
health_ok=0
for i in {1..20}; do
  if docker exec -i kaknnea-backend curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/actuator/health >/dev/null 2>&1; then
    http_code=$(docker exec -i kaknnea-backend curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/actuator/health 2>/dev/null || echo "000")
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
EOF

  info "Deployment completed successfully. Backend health check passed."

if [[ "${RUN_SMOKE_TESTS:-0}" == "1" ]]; then
  info "Running local smoke tests (Playwright) against deployed backend..."
  (cd "$PROJECT_DIR/admin-panel-angular" && npx playwright test e2e/sales.spec.ts --config=playwright.config.ts)
  info "Smoke tests complete."
fi

