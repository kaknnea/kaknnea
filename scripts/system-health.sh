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
