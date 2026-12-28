#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# Isolated Phum Cafe deployment for MenaLeabTest.
# Admin is served at / and POS at /pos/ through the shared VPS nginx proxy.
###############################################################################

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_MENALEAB_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
if [[ ! -d "$DEFAULT_MENALEAB_DIR/admin_panel_flutter_web" && -d "$DEFAULT_MENALEAB_DIR/MenaLeabTest/admin_panel_flutter_web" ]]; then
  DEFAULT_MENALEAB_DIR="$DEFAULT_MENALEAB_DIR/MenaLeabTest"
fi
MENALEAB_DIR="${MENALEAB_DIR:-$DEFAULT_MENALEAB_DIR}"

for required_dir in backend-spring-boot admin_panel_flutter_web frontend-flutter-pos; do
  if [[ ! -d "$MENALEAB_DIR/$required_dir" ]]; then
    echo "ERROR: Required directory not found: $MENALEAB_DIR/$required_dir (set MENALEAB_DIR=/path/to/MenaLeabTest)" >&2
    exit 1
  fi
done

VPS_HOST="${VPS_HOST:-root@38.242.243.27}"
VPS_IP="${VPS_HOST#*@}"
REMOTE_DIR="${REMOTE_DIR:-/opt/phumcafee}"
ADMIN_PORT="${ADMIN_PORT:-8102}"
POS_PORT="${POS_PORT:-8103}"
DOMAIN="${DOMAIN:-phumcafe.kaknnea.com}"
SKIP_BUILD="${SKIP_BUILD:-0}"

# Locate Flutter SDK
if [[ -n "${FLUTTER_BIN:-}" ]]; then
  FLUTTER="$FLUTTER_BIN"
elif command -v flutter >/dev/null 2>&1; then
  FLUTTER="$(command -v flutter)"
elif [[ -x "$HOME/development/flutter/bin/flutter" ]]; then
  FLUTTER="$HOME/development/flutter/bin/flutter"
else
  echo "ERROR: flutter binary not found. Set FLUTTER_BIN=/path/to/flutter." >&2
  exit 1
fi

STAGE_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$STAGE_DIR"
}
trap cleanup EXIT

if [[ "$SKIP_BUILD" != "1" ]]; then
  echo "==> [1/5] Building Spring Boot backend image (phumcafee-backend:test)..."
  MVN_BIN="${MVN_BIN:-}"
  if [[ -z "$MVN_BIN" ]]; then
    if command -v mvn >/dev/null 2>&1; then
      MVN_BIN="$(command -v mvn)"
    elif [[ -x "$HOME/.sdkman/candidates/maven/current/bin/mvn" ]]; then
      MVN_BIN="$HOME/.sdkman/candidates/maven/current/bin/mvn"
    elif [[ -x "$MENALEAB_DIR/backend-spring-boot/mvnw" ]]; then
      MVN_BIN="$MENALEAB_DIR/backend-spring-boot/mvnw"
    fi
  fi
  if [[ -n "$MVN_BIN" ]]; then
    (
      cd "$MENALEAB_DIR/backend-spring-boot"
      if [[ -z "${JAVA_HOME:-}" && -d "$HOME/.jdks/openjdk-25.0.2" ]]; then
        export JAVA_HOME="$HOME/.jdks/openjdk-25.0.2"
      fi
      "$MVN_BIN" -B -DskipTests clean package
    )
    mkdir -p "$STAGE_DIR/backend"
    cp "$MENALEAB_DIR/backend-spring-boot/target/backend-1.0.0.jar" "$STAGE_DIR/backend/app.jar"
    cp "$SCRIPT_DIR/Dockerfile.backend" "$STAGE_DIR/backend/Dockerfile"
    docker build -t phumcafee-backend:test "$STAGE_DIR/backend"
  else
    docker build -t phumcafee-backend:test "$MENALEAB_DIR/backend-spring-boot"
  fi

  echo "==> [2/5] Building Admin Flutter Web (USE_SAME_ORIGIN=true)..."
  (
    cd "$MENALEAB_DIR/admin_panel_flutter_web"
    "$FLUTTER" pub get
    "$FLUTTER" build web --release --dart-define=USE_SAME_ORIGIN=true
  )
  mkdir -p "$STAGE_DIR/admin/web"
  cp -a "$MENALEAB_DIR/admin_panel_flutter_web/build/web/." "$STAGE_DIR/admin/web/"
  cp "$SCRIPT_DIR/nginx-web.conf" "$STAGE_DIR/admin/nginx-web.conf"
  cp "$SCRIPT_DIR/Dockerfile.web" "$STAGE_DIR/admin/Dockerfile"
  docker build -t phumcafee-admin-web:test "$STAGE_DIR/admin"

  echo "==> [3/5] Building POS Flutter Web at /pos/..."
  (
    cd "$MENALEAB_DIR/frontend-flutter-pos"
    "$FLUTTER" pub get
    "$FLUTTER" build web --release --base-href=/pos/ --dart-define=USE_SAME_ORIGIN=true
  )
  mkdir -p "$STAGE_DIR/pos/web"
  cp -a "$MENALEAB_DIR/frontend-flutter-pos/build/web/." "$STAGE_DIR/pos/web/"
  cp "$SCRIPT_DIR/nginx-web.conf" "$STAGE_DIR/pos/nginx-web.conf"
  cp "$SCRIPT_DIR/Dockerfile.web" "$STAGE_DIR/pos/Dockerfile"
  docker build -t phumcafee-pos-web:test "$STAGE_DIR/pos"
fi

echo "==> [4/5] Exporting images & uploading to $VPS_HOST:$REMOTE_DIR..."
TAR_PATH="$STAGE_DIR/phumcafee-images.tar.gz"
docker save phumcafee-backend:test phumcafee-admin-web:test phumcafee-pos-web:test | gzip -1 > "$TAR_PATH"

ssh "$VPS_HOST" "mkdir -p '$REMOTE_DIR'"
scp "$TAR_PATH" "$SCRIPT_DIR/docker-compose.test.yml" "$SCRIPT_DIR/.env.test.example" "$SCRIPT_DIR/nginx-phumcafee.conf" "$VPS_HOST:$REMOTE_DIR/"

echo "==> [5/5] Deploying stack and routing $DOMAIN..."
ssh "$VPS_HOST" bash -s -- "$REMOTE_DIR" "$VPS_IP" "$ADMIN_PORT" "$POS_PORT" "$DOMAIN" <<'REMOTE_SCRIPT'
set -euo pipefail
REMOTE_DIR="$1"
VPS_IP="$2"
ADMIN_PORT="$3"
POS_PORT="$4"
DOMAIN="$5"
PROXY_CONF="/opt/kaknnea-pos/docker/nginx/menaleab-test.conf"
PROXY_BACKUP="${PROXY_CONF}.pre-phumcafee"

cd "$REMOTE_DIR"

if [[ ! -f .env.test ]]; then
  DB_PW="$(openssl rand -hex 18)"
  ROOT_PW="$(openssl rand -hex 18)"
  JWT_SEC="$(openssl rand -base64 48 | tr -d '\n')"
  cat > .env.test <<EOF
DB_NAME=phumcafee
DB_USER=phumcafee_user
DB_PASSWORD=${DB_PW}
DB_ROOT_PASSWORD=${ROOT_PW}
JWT_SECRET=${JWT_SEC}
CORS_ALLOWED_ORIGINS=https://${DOMAIN}
JAVA_TOOL_OPTIONS="-Xms64m -Xmx320m -XX:MaxMetaspaceSize=160m -XX:+UseSerialGC -Xss256k"
EOF
  chmod 600 .env.test
  echo "Generated fresh $REMOTE_DIR/.env.test"
fi

if ! grep -qx 'DB_NAME=phumcafee' .env.test; then
  echo "ERROR: $REMOTE_DIR/.env.test exists but DB_NAME is not phumcafee; refusing to reuse it." >&2
  exit 1
fi

echo "Loading Docker images..."
gunzip -c phumcafee-images.tar.gz | docker load
rm -f phumcafee-images.tar.gz

echo "Pulling the current MySQL 8.0 image..."
docker compose -p phumcafee -f docker-compose.test.yml --env-file .env.test pull phumcafee-mysql

docker compose -p phumcafee -f docker-compose.test.yml --env-file .env.test up -d --remove-orphans

echo "Waiting for MySQL and backend health..."
for i in $(seq 1 80); do
  mysql_status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' phumcafee-mysql 2>/dev/null || echo starting)"
  backend_status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' phumcafee-backend 2>/dev/null || echo starting)"
  if [[ "$mysql_status" == "healthy" && "$backend_status" == "healthy" ]]; then
    break
  fi
  sleep 3
done

if [[ "$mysql_status" != "healthy" || "$backend_status" != "healthy" ]]; then
  docker compose -p phumcafee -f docker-compose.test.yml --env-file .env.test ps
  docker logs --tail 80 phumcafee-backend >&2 || true
  echo "ERROR: New stack did not become healthy; old stack and database were not touched." >&2
  exit 1
fi

# Ensure the seeded SUPER_ADMIN account is active on the test database.
docker exec -i phumcafee-mysql sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" phumcafee' <<'SQL'
UPDATE users
SET active = 1
WHERE email = 'super.admin@kaknnea.local';
SQL

# Add the new hostname to the existing HTTP ACME challenge server.
if [[ ! -e "$PROXY_BACKUP" ]]; then
  cp "$PROXY_CONF" "$PROXY_BACKUP"
fi
python3 - "$PROXY_CONF" "$DOMAIN" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
domain = sys.argv[2]
config = path.read_text()
if domain not in config:
    marker = "        qr-order.duckdns.org;"
    if config.count(marker) != 1:
        raise SystemExit("Could not safely locate the existing ACME server_name list.")
    config = config.replace(
        marker,
        marker.removesuffix(";") + f"\n        {domain};",
    )
    path.write_text(config)
PY
if ! docker exec kaknnea-admin nginx -t; then
  cp "$PROXY_BACKUP" "$PROXY_CONF"
  exit 1
fi
docker exec kaknnea-admin nginx -s reload

echo "Requesting HTTPS certificate for $DOMAIN..."
certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" \
  --cert-name "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email

if ! grep -q 'phumcafee-domain' "$PROXY_CONF"; then
  cat nginx-phumcafee.conf >> "$PROXY_CONF"
fi
if ! docker exec kaknnea-admin nginx -t; then
  cp "$PROXY_BACKUP" "$PROXY_CONF"
  docker exec kaknnea-admin nginx -t && docker exec kaknnea-admin nginx -s reload
  echo "ERROR: New TLS proxy configuration was rejected; old stack remains available." >&2
  exit 1
fi
docker exec kaknnea-admin nginx -s reload

echo "Checking domain routes..."
curl --noproxy '*' --fail --silent --show-error --resolve "$DOMAIN:443:127.0.0.1" "https://${DOMAIN}/actuator/health"
curl --noproxy '*' --fail --silent --show-error --resolve "$DOMAIN:443:127.0.0.1" -o /dev/null "https://${DOMAIN}/"
curl --noproxy '*' --fail --silent --show-error --resolve "$DOMAIN:443:127.0.0.1" -o /dev/null "https://${DOMAIN}/pos/"
curl --noproxy '*' --fail --silent --show-error --resolve "$DOMAIN:443:127.0.0.1" -o /dev/null "https://${DOMAIN}/pos/flutter_bootstrap.js"

# Retire the previous test deployment only after the replacement is healthy.
if [[ -f /opt/menaleab-test/docker-compose.test.yml ]]; then
  docker compose -p menaleab-test -f /opt/menaleab-test/docker-compose.test.yml \
    --env-file /opt/menaleab-test/.env.test down
  docker volume rm menaleab-test_menaleab_db_data 2>/dev/null || true
fi

echo ""
echo "=== Phum Cafe deployment is UP ==="
docker ps --filter "name=phumcafee-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo "Admin Web URL : https://${DOMAIN}/"
echo "POS Web URL   : https://${DOMAIN}/pos/"
echo "API base URL  : https://${DOMAIN}"
REMOTE_SCRIPT
