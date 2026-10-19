#!/usr/bin/env bash
# system-health.sh — checks disk, memory, containers and sends Telegram alert
# Runs every 15 minutes via cron:
#   */15 * * * * /opt/kaknnea-pos/scripts/system-health.sh >> /var/log/kaknnea-health.log 2>&1
set -euo pipefail

# Load secrets (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID) from production env file
source /opt/kaknnea-pos/.env.prod 2>/dev/null || true

SERVER="kpos001.kaknnea.com"
ALERT=""

# ── Disk check — alert if / is above 85% ──────────────────────────────────────
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
if [ "$DISK_USAGE" -gt 85 ]; then
    ALERT+="🔴 Disk: ${DISK_USAGE}% used\n"
fi

# ── Memory check — alert if used RAM is above 90% ─────────────────────────────
MEM_TOTAL=$(free -m | awk '/^Mem:/{print $2}')
MEM_USED=$( free -m | awk '/^Mem:/{print $3}')
MEM_PCT=$(( MEM_USED * 100 / MEM_TOTAL ))
if [ "$MEM_PCT" -gt 90 ]; then
    ALERT+="🔴 Memory: ${MEM_PCT}% used (${MEM_USED}/${MEM_TOTAL} MB)\n"
fi

# ── Container check — alert if any expected container is not running ───────────
for cname in kaknnea-mysql kaknnea-backend kaknnea-admin kaknnea-uptime-kuma; do
    STATUS=$(docker inspect -f '{{.State.Running}}' "$cname" 2>/dev/null || echo "false")
    if [ "$STATUS" != "true" ]; then
        ALERT+="🔴 Container $cname is NOT running\n"
    fi
done

# ── Backend env validation — detect if wrong env vars leaked in ────────────────
if docker inspect kaknnea-backend >/dev/null 2>&1; then
    # JWT_SECRET has no default any more and the backend refuses to start with a bad one; only confirm it is set and long
    # enough. The value goes straight from docker inspect into wc: never stored, printed or passed as an argument.
    JWT_BYTES=$(docker inspect kaknnea-backend --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | sed -n 's/^JWT_SECRET=//p' | LC_ALL=C wc -c | tr -d ' ') || JWT_BYTES=0
    JWT_BYTES=$(( JWT_BYTES > 0 ? JWT_BYTES - 1 : 0 ))
    if [ "$JWT_BYTES" -lt 32 ]; then
        ALERT+="🔴 Backend JWT_SECRET is missing or shorter than 32 bytes!\n"
    fi
    DB_CHECK=$(docker inspect kaknnea-backend --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | grep DB_USER || true)
    if echo "$DB_CHECK" | grep -q "DB_USER=kaknnea$"; then
        ALERT+="🔴 Backend has DEV DB_USER (kaknnea) instead of kaknnea_app!\n"
    fi
fi

# ── DNS resolution check — admin must resolve kaknnea-backend to prod network ──
if docker inspect kaknnea-admin >/dev/null 2>&1; then
    BACKEND_IP=$(docker exec kaknnea-admin getent hosts kaknnea-backend 2>/dev/null | awk '{print $1}' || echo "")
    if [ -n "$BACKEND_IP" ]; then
        # Production backend should be on 172.18.0.x (kaknnea network)
        if ! echo "$BACKEND_IP" | grep -q "^172\.18\."; then
            ALERT+="🔴 kaknnea-backend resolves to WRONG network ($BACKEND_IP) — may be routing to UAT!\n"
        fi
    else
        ALERT+="🔴 Cannot resolve kaknnea-backend from admin container — routing broken!\n"
    fi

    # Also check that "backend" hostname does NOT resolve to prod (would mean UAT ambiguity is reversed)
    BACKEND_SHORT_IP=$(docker exec kaknnea-admin getent hosts backend 2>/dev/null | awk '{print $1}' || echo "")
    if [ "$BACKEND_SHORT_IP" = "$BACKEND_IP" ]; then
        ALERT+="🔴 'backend' and 'kaknnea-backend' resolve to SAME IP! DNS ambiguity may mask future issues.\n"
    fi
fi

# ── Backend API health check — verify the API responds and returns data ─────────
if docker inspect kaknnea-backend >/dev/null 2>&1; then
    API_HEALTH=$(docker exec kaknnea-backend curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/actuator/health 2>/dev/null || echo "000")
    if [ "$API_HEALTH" != "200" ]; then
        ALERT+="🔴 Backend health endpoint returned HTTP $API_HEALTH (expected 200)!\n"
    fi

    # Check API returns reasonable sales count (proxy through admin to test full chain)
    if docker inspect kaknnea-admin >/dev/null 2>&1; then
        SALES_COUNT=$(docker exec kaknnea-admin curl -s "http://kaknnea-backend:8081/actuator/health" 2>/dev/null | grep -c '"status":"UP"' || echo "0")
        if [ "$SALES_COUNT" = "0" ]; then
            ALERT+="🔴 Full chain health check FAILED — admin→kaknnea-backend not working!\n"
        fi
    fi
fi

# ── Send Telegram alert if any checks failed and credentials are configured ────
if [ -n "$ALERT" ] && [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
    MSG="$(printf "⚠️ *%s Alert*\n\n%b" "$SERVER" "$ALERT")"
    curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
        -d chat_id="${TELEGRAM_CHAT_ID}" \
        -d parse_mode="Markdown" \
        --data-urlencode text="$MSG" > /dev/null
    echo "$(date '+%Y-%m-%d %H:%M:%S') ALERT sent: $ALERT"
else
    echo "$(date '+%Y-%m-%d %H:%M:%S') OK — disk=${DISK_USAGE}% mem=${MEM_PCT}%"
fi
