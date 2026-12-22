#!/usr/bin/env bash
set -euo pipefail

# Standalone backend-only deployment on 38.242.243.27:8094.
# Completely isolated from both:
#   - Production stack (kaknnea-* on :80/:443)
#   - Combined test stack (menaleab-test on :8092/:8093)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend-spring-boot"

VPS_HOST="${VPS_HOST:-38.242.243.27}"
VPS_USER="${VPS_USER:-root}"
SSH_KEY="${SSH_KEY:-}"
REMOTE_DIR="${REMOTE_DIR:-/opt/menaleab-backend-only}"
SKIP_BUILD="${SKIP_BUILD:-0}"
REUSE_REMOTE_IMAGE="${REUSE_REMOTE_IMAGE:-0}"
BACKEND_PORT="${BACKEND_PORT:-8094}"

SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15)
SCP_OPTS=(-o StrictHostKeyChecking=accept-new)
if [[ -n "$SSH_KEY" && -f "$SSH_KEY" ]]; then
  SSH_OPTS=(-i "$SSH_KEY" "${SSH_OPTS[@]}")
  SCP_OPTS=(-i "$SSH_KEY" "${SCP_OPTS[@]}")
fi

STAGE_DIR="$(mktemp -d /tmp/menaleab-backend-only-stage.XXXXXX)"
cleanup() { rm -rf "$STAGE_DIR"; }
trap cleanup EXIT

if [[ "$SKIP_BUILD" != "1" ]]; then
  echo "==> [1/4] Packaging Spring Boot backend JAR..."
  (cd "$BACKEND_DIR" && mvn -B -DskipTests package)
  JAR_PATH="$(find "$BACKEND_DIR/target" -maxdepth 1 -name '*.jar' ! -name '*.original' | head -n 1)"
  if [[ -z "$JAR_PATH" || ! -f "$JAR_PATH" ]]; then
    echo "ERROR: Packaged JAR not found in $BACKEND_DIR/target" >&2
    exit 1
  fi

  echo "==> [2/4] Building menaleab-backend:test image locally..."
  mkdir -p "$STAGE_DIR/backend"
  cp "$JAR_PATH" "$STAGE_DIR/backend/app.jar"
  cp "$SCRIPT_DIR/Dockerfile.backend" "$STAGE_DIR/backend/Dockerfile"
  docker build -t menaleab-backend:test "$STAGE_DIR/backend"
else
  echo "==> [1-2/4] SKIP_BUILD=1 -> reusing local menaleab-backend:test image"
fi

echo "==> [3/4] Uploading backend-only compose bundle to $VPS_USER@$VPS_HOST:$REMOTE_DIR..."
ssh "${SSH_OPTS[@]}" "$VPS_USER@$VPS_HOST" "mkdir -p '$REMOTE_DIR'"
if [[ "$REUSE_REMOTE_IMAGE" != "1" ]]; then
  docker save menaleab-backend:test | gzip > "$STAGE_DIR/menaleab-backend-test.tar.gz"
  scp "${SCP_OPTS[@]}" \
    "$SCRIPT_DIR/docker-compose.backend.yml" \
    "$SCRIPT_DIR/.env.backend.example" \
    "$STAGE_DIR/menaleab-backend-test.tar.gz" \
    "$VPS_USER@$VPS_HOST:$REMOTE_DIR/"
else
  scp "${SCP_OPTS[@]}" \
    "$SCRIPT_DIR/docker-compose.backend.yml" \
    "$SCRIPT_DIR/.env.backend.example" \
    "$VPS_USER@$VPS_HOST:$REMOTE_DIR/"
fi

echo "==> [4/4] Starting isolated menaleab-backend-only stack on port $BACKEND_PORT..."
ssh "${SSH_OPTS[@]}" "$VPS_USER@$VPS_HOST" bash -s -- "$REMOTE_DIR" "$BACKEND_PORT" <<'REMOTE_SCRIPT'
set -euo pipefail
REMOTE_DIR="$1"
BACKEND_PORT="$2"
cd "$REMOTE_DIR"

if [[ ! -f .env.backend ]]; then
  DB_PASS="$(openssl rand -hex 16)"
  ROOT_PASS="$(openssl rand -hex 16)"
  JWT_VAL="$(openssl rand -base64 48 | tr -d '\n')"
  cat > .env.backend <<EOF
DB_NAME=menaleab_api_pos
DB_USER=menaleab_api_user
DB_PASSWORD=$DB_PASS
DB_ROOT_PASSWORD=$ROOT_PASS
JWT_SECRET=$JWT_VAL
CORS_ALLOWED_ORIGINS=https://admin-web-test.duckdns.org,https://organization-pos-test.duckdns.org,http://38.242.243.27:$BACKEND_PORT
BACKEND_PORT=$BACKEND_PORT
DB_POOL_MAX_SIZE=8
DB_POOL_MIN_IDLE=2
JAVA_TOOL_OPTIONS="-Xms64m -Xmx320m -XX:MaxMetaspaceSize=160m -XX:+UseSerialGC -Xss256k"
EOF
  chmod 600 .env.backend
  echo "Generated new $REMOTE_DIR/.env.backend with random DB/JWT credentials."
fi

if [[ -f "$REMOTE_DIR/menaleab-backend-test.tar.gz" ]]; then
  docker load < "$REMOTE_DIR/menaleab-backend-test.tar.gz"
  rm -f "$REMOTE_DIR/menaleab-backend-test.tar.gz"
fi

docker compose -p menaleab-backend-only --env-file .env.backend -f docker-compose.backend.yml up -d
docker image prune -f >/dev/null 2>&1 || true

for i in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:$BACKEND_PORT/actuator/health" >/dev/null 2>&1; then
    echo "Backend-only healthcheck OK on :$BACKEND_PORT"
    break
  fi
  sleep 3
done

docker ps --filter "name=menaleab-api" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
REMOTE_SCRIPT
