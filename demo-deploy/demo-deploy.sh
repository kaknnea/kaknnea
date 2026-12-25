#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# Isolated public DEMO deployment ("demo-deploy")
#
# Touches ZERO existing VPS containers (prod, UAT, or client menaleab-test).
# Deploys under compose project "demo-deploy" at /opt/demo-deploy:
#   - demo-mysql       (internal 3306, volume demo_db_data)
#   - demo-backend     (host 8094 -> 8081, volume demo_uploads)
#   - demo-admin-web   (host 8095 -> 80)
#   - demo-pos-web     (host 8097 -> 80)
#   - demo-qr-menu-web (host 8098 -> 80)
###############################################################################

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
if [[ ! -d "$DEFAULT_ROOT_DIR/admin_panel_flutter_web" && -d "$DEFAULT_ROOT_DIR/MenaLeabTest/admin_panel_flutter_web" ]]; then
  DEFAULT_ROOT_DIR="$DEFAULT_ROOT_DIR/MenaLeabTest"
fi
ROOT_DIR="${ROOT_DIR:-$DEFAULT_ROOT_DIR}"

BACKEND_DIR="$ROOT_DIR/backend-spring-boot"
ADMIN_DIR="$ROOT_DIR/admin_panel_flutter_web"
POS_DIR="$ROOT_DIR/frontend-flutter-pos"
QR_MENU_DIR="$ROOT_DIR/frontend_flutter_qr_menu"

for required_dir in "$BACKEND_DIR" "$ADMIN_DIR" "$POS_DIR" "$QR_MENU_DIR"; do
  if [[ ! -d "$required_dir" ]]; then
    echo "ERROR: Required directory not found: $required_dir (set ROOT_DIR=/path/to/MenaLeabTest)" >&2
    exit 1
  fi
done

VPS_HOST="${VPS_HOST:-38.242.243.27}"
VPS_USER="${VPS_USER:-root}"
SSH_KEY="${SSH_KEY:-}"
REMOTE_DIR="${REMOTE_DIR:-/opt/demo-deploy}"
SKIP_BUILD="${SKIP_BUILD:-0}"
BACKEND_PORT="${BACKEND_PORT:-8094}"
ADMIN_PORT="${ADMIN_PORT:-8095}"
POS_PORT="${POS_PORT:-8097}"
QR_MENU_PORT="${QR_MENU_PORT:-8098}"

if [[ -n "${FLUTTER_BIN:-}" ]]; then
  FLUTTER="$FLUTTER_BIN"
elif [[ -n "${FLUTTER:-}" && -x "${FLUTTER:-}" ]]; then
  :
elif command -v flutter >/dev/null 2>&1; then
  FLUTTER="$(command -v flutter)"
elif [[ -x "$HOME/development/flutter/bin/flutter" ]]; then
  FLUTTER="$HOME/development/flutter/bin/flutter"
else
  echo "ERROR: flutter binary not found. Set FLUTTER_BIN=/path/to/flutter." >&2
  exit 1
fi

SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15)
SCP_OPTS=(-o StrictHostKeyChecking=accept-new)
if [[ -n "$SSH_KEY" && -f "$SSH_KEY" ]]; then
  SSH_OPTS=(-i "$SSH_KEY" "${SSH_OPTS[@]}")
  SCP_OPTS=(-i "$SSH_KEY" "${SCP_OPTS[@]}")
fi

STAGE_DIR="$(mktemp -d /tmp/demo-deploy-stage.XXXXXX)"
cleanup() { rm -rf "$STAGE_DIR"; }
trap cleanup EXIT

build_web_image() {
  local app_dir="$1"
  local image_tag="$2"
  local stage_name="$3"

  (
    cd "$app_dir"
    "$FLUTTER" pub get
    "$FLUTTER" build web --release --dart-define=USE_SAME_ORIGIN=true
  )
  mkdir -p "$STAGE_DIR/$stage_name/web"
  cp -a "$app_dir/build/web/." "$STAGE_DIR/$stage_name/web/"
  cp "$SCRIPT_DIR/nginx-web.conf" "$STAGE_DIR/$stage_name/nginx-web.conf"
  cp "$SCRIPT_DIR/Dockerfile.web" "$STAGE_DIR/$stage_name/Dockerfile"
  docker build -t "$image_tag" "$STAGE_DIR/$stage_name"
}

if [[ "$SKIP_BUILD" != "1" ]]; then
  echo "==> [1/6] Packaging Spring Boot backend JAR & building demo-backend:latest..."
  MVN_BIN="${MVN_BIN:-}"
  if [[ -z "$MVN_BIN" ]]; then
    if command -v mvn >/dev/null 2>&1; then
      MVN_BIN="$(command -v mvn)"
    elif [[ -x "$HOME/.sdkman/candidates/maven/current/bin/mvn" ]]; then
      MVN_BIN="$HOME/.sdkman/candidates/maven/current/bin/mvn"
    elif [[ -x "$BACKEND_DIR/mvnw" ]]; then
      MVN_BIN="$BACKEND_DIR/mvnw"
    else
      echo "ERROR: mvn/mvnw not found. Install Maven or set MVN_BIN=/path/to/mvn." >&2
      exit 1
    fi
  fi
  (
    cd "$BACKEND_DIR"
    if [[ -z "${JAVA_HOME:-}" && -d "$HOME/.jdks/openjdk-25.0.2" ]]; then
      export JAVA_HOME="$HOME/.jdks/openjdk-25.0.2"
    fi
    "$MVN_BIN" -B -DskipTests clean package
  )
  JAR_PATH="$(find "$BACKEND_DIR/target" -maxdepth 1 -name '*.jar' ! -name '*.original' | head -n 1)"
  if [[ -z "$JAR_PATH" || ! -f "$JAR_PATH" ]]; then
    echo "ERROR: Packaged JAR not found in $BACKEND_DIR/target" >&2
    exit 1
  fi
  mkdir -p "$STAGE_DIR/backend"
  cp "$JAR_PATH" "$STAGE_DIR/backend/app.jar"
  cp "$SCRIPT_DIR/Dockerfile.backend" "$STAGE_DIR/backend/Dockerfile"
  docker build -t demo-backend:latest "$STAGE_DIR/backend"

  echo "==> [2/6] Building Admin Flutter Web (demo-admin-web:latest)..."
  build_web_image "$ADMIN_DIR" "demo-admin-web:latest" "admin"

  echo "==> [3/6] Building POS Flutter Web (demo-pos-web:latest)..."
  build_web_image "$POS_DIR" "demo-pos-web:latest" "pos"

  echo "==> [4/6] Building QR Order Menu Flutter Web (demo-qr-menu-web:latest)..."
  build_web_image "$QR_MENU_DIR" "demo-qr-menu-web:latest" "qrmenu"
else
  echo "==> [1-4/6] SKIP_BUILD=1 -> reusing local demo-* images"
fi

echo "==> [5/6] Exporting images & uploading bundle to $VPS_USER@$VPS_HOST:$REMOTE_DIR..."
TAR_PATH="$STAGE_DIR/demo-deploy-images.tar.gz"
docker save demo-backend:latest demo-admin-web:latest demo-pos-web:latest demo-qr-menu-web:latest | gzip -1 > "$TAR_PATH"

ssh "${SSH_OPTS[@]}" "$VPS_USER@$VPS_HOST" "mkdir -p '$REMOTE_DIR'"
scp "${SCP_OPTS[@]}" \
  "$SCRIPT_DIR/docker-compose.demo.yml" \
  "$SCRIPT_DIR/.env.demo.example" \
  "$TAR_PATH" \
  "$VPS_USER@$VPS_HOST:$REMOTE_DIR/"

echo "==> [6/6] Starting isolated demo-deploy stack on $VPS_HOST..."
ssh "${SSH_OPTS[@]}" "$VPS_USER@$VPS_HOST" bash -s -- "$REMOTE_DIR" "$VPS_HOST" "$BACKEND_PORT" "$ADMIN_PORT" "$POS_PORT" "$QR_MENU_PORT" <<'REMOTE_SCRIPT'
set -euo pipefail
REMOTE_DIR="$1"
VPS_HOST="$2"
BACKEND_PORT="$3"
ADMIN_PORT="$4"
POS_PORT="$5"
QR_MENU_PORT="$6"

cd "$REMOTE_DIR"

for p in "$BACKEND_PORT" "$ADMIN_PORT" "$POS_PORT" "$QR_MENU_PORT"; do
  if ss -tuln | grep -qE "[:.]$p\b"; then
    if ! docker ps --format '{{.Names}} {{.Ports}}' | grep -qE "^demo-.*:$p->"; then
      echo "ERROR: Port $p is already in use by another process/container. Aborting without changes." >&2
      exit 1
    fi
  fi
done

if [[ ! -f .env.demo ]]; then
  DB_PASS="$(openssl rand -hex 16)"
  ROOT_PASS="$(openssl rand -hex 16)"
  JWT_VAL="$(openssl rand -base64 48 | tr -d '\n')"
  cat > .env.demo <<EOF
DB_NAME=demo_pos
DB_USER=demo_user
DB_PASSWORD=$DB_PASS
DB_ROOT_PASSWORD=$ROOT_PASS
JWT_SECRET=$JWT_VAL
CORS_ALLOWED_ORIGINS=https://vatanak-demo-admin.duckdns.org,https://vatanak-demo-pos.duckdns.org,https://vatanak-demo-qr.duckdns.org,http://vatanak-demo-admin.duckdns.org,http://vatanak-demo-pos.duckdns.org,http://vatanak-demo-qr.duckdns.org,http://${VPS_HOST}:${BACKEND_PORT},http://${VPS_HOST}:${ADMIN_PORT},http://${VPS_HOST}:${POS_PORT},http://${VPS_HOST}:${QR_MENU_PORT},http://localhost:4000,http://127.0.0.1:4000
BACKEND_PORT=$BACKEND_PORT
ADMIN_PORT=$ADMIN_PORT
POS_PORT=$POS_PORT
QR_MENU_PORT=$QR_MENU_PORT
DB_POOL_MAX_SIZE=8
DB_POOL_MIN_IDLE=2
JAVA_TOOL_OPTIONS="-Xms64m -Xmx320m -XX:MaxMetaspaceSize=160m -XX:+UseSerialGC -Xss256k"
EOF
  chmod 600 .env.demo
  echo "Generated new $REMOTE_DIR/.env.demo with random DB/JWT credentials."
fi

echo "Loading Docker images..."
gunzip -c "$REMOTE_DIR/demo-deploy-images.tar.gz" | docker load
rm -f "$REMOTE_DIR/demo-deploy-images.tar.gz"

docker compose -p demo-deploy --env-file .env.demo -f docker-compose.demo.yml up -d --remove-orphans
docker image prune -f >/dev/null 2>&1 || true

echo "Waiting for demo-backend health..."
for i in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' demo-backend 2>/dev/null || echo starting)"
  if [[ "$status" == "healthy" ]]; then
    break
  fi
  sleep 3
done

if [[ "$(docker inspect -f '{{.State.Health.Status}}' demo-backend 2>/dev/null || echo unknown)" != "healthy" ]]; then
  echo "ERROR: demo-backend failed to reach healthy status." >&2
  docker logs --tail 60 demo-backend >&2 || true
  exit 1
fi

# Harden seeded SUPER_ADMIN account that ships with public Password123! hash in V211
DB_NAME_VAL="$(grep -E '^DB_NAME=' .env.demo | cut -d= -f2- | tr -d '"' || echo demo_pos)"
DB_ROOT_PW_VAL="$(grep -E '^DB_ROOT_PASSWORD=' .env.demo | cut -d= -f2- | tr -d '"')"
docker exec -i demo-mysql mysql -u root -p"$DB_ROOT_PW_VAL" "$DB_NAME_VAL" <<'SQL'
UPDATE users
SET active = 0, token_version = token_version + 1
WHERE email = 'super.admin@kaknnea.local'
  AND password_hash = '$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.';
SQL

echo ""
echo "=== demo-deploy stack is UP ==="
docker ps --filter "name=demo-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo ""
echo "Backend API URL   : http://${VPS_HOST}:${BACKEND_PORT}"
echo "Admin Web URL     : http://${VPS_HOST}:${ADMIN_PORT}"
echo "POS Web URL       : http://${VPS_HOST}:${POS_PORT}"
echo "QR Order Menu URL : http://${VPS_HOST}:${QR_MENU_PORT}"
REMOTE_SCRIPT
