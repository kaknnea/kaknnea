#!/usr/bin/env bash
# Post-deploy validation — run after any deployment to verify everything works
# Installed on VPS at /usr/local/bin/post-deploy-check
set -euo pipefail

FAIL=0
SERVER=kpos001.kaknnea.com

echo "=== Post-Deploy Validation: $SERVER ==="

# 1. Check all containers are running
echo "--- Container Status ---"
for cname in kaknnea-mysql kaknnea-backend kaknnea-admin kaknnea-uptime-kuma; do
    STATUS=$(docker inspect -f '{{.State.Running}}' "$cname" 2>/dev/null || echo "missing")
    if [ "$STATUS" != "true" ]; then
        echo "  ❌ $cname: $STATUS"
        FAIL=1
    else
        echo "  ✅ $cname: running"
    fi
done

# 2. Check DNS resolution from admin container
echo "--- DNS Resolution ---"
if docker inspect kaknnea-admin >/dev/null 2>&1; then
    BACKEND_IP=$(docker exec kaknnea-admin getent hosts kaknnea-backend 2>/dev/null | awk '{print $1}' || echo "UNRESOLVED")
    echo "  kaknnea-backend → $BACKEND_IP"
    if echo "$BACKEND_IP" | grep -q "^172\.18\."; then
        echo "  ✅ Production network"
    else
        echo "  ❌ WRONG NETWORK! Expected 172.18.x.x"
        FAIL=1
    fi

    BACKEND_SHORT=$(docker exec kaknnea-admin getent hosts backend 2>/dev/null | awk '{print $1}' || echo "UNRESOLVED")
    echo "  backend (short) → $BACKEND_SHORT"
    if [ "$BACKEND_SHORT" != "$BACKEND_IP" ]; then
        echo "  ⚠️  'backend' resolves to DIFFERENT IP (UAT) — nginx must use 'kaknnea-backend'"
    fi
fi

# 3. Check API health
echo "--- API Health ---"
HEALTH=$(docker exec kaknnea-admin curl -s -o /dev/null -w "%{http_code}" http://kaknnea-backend:8081/actuator/health 2>/dev/null || echo "000")
if [ "$HEALTH" = "200" ]; then
    echo "  ✅ Backend API: HTTP 200"
else
    echo "  ❌ Backend API: HTTP $HEALTH"
    FAIL=1
fi

# 4. Check backend env vars
echo "--- Backend Config ---"
# JWT_SECRET: the backend has no default and refuses to start with a missing, short (<32 bytes) or known-placeholder value,
# so a backend that is running already passed that validation. This only confirms the variable is set and long enough.
# The value flows straight from docker inspect into wc: it is never stored in a variable, printed or passed as an argument.
JWT_BYTES=$(docker inspect kaknnea-backend --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | sed -n 's/^JWT_SECRET=//p' | LC_ALL=C wc -c | tr -d ' ') || JWT_BYTES=0
JWT_BYTES=$(( JWT_BYTES > 0 ? JWT_BYTES - 1 : 0 ))
if [ "$JWT_BYTES" -lt 32 ]; then
    echo "  ❌ JWT_SECRET missing or shorter than 32 bytes"
    FAIL=1
else
    echo "  ✅ JWT_SECRET: set, at least 32 bytes (value not displayed)"
fi

DBU=$(docker inspect kaknnea-backend --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | grep DB_USER || echo "MISSING")
if echo "$DBU" | grep -q "kaknnea_app"; then
    echo "  ✅ DB_USER: kaknnea_app"
else
    echo "  ❌ Wrong DB_USER: $DBU"
    FAIL=1
fi

# 5. Check nginx proxy target
echo "--- Nginx Config ---"
if docker exec kaknnea-admin grep -q 'kaknnea-backend:8081' /etc/nginx/conf.d/default.conf 2>/dev/null; then
    echo "  ✅ Nginx uses kaknnea-backend:8081"
else
    BACKEND_TARGET=$(docker exec kaknnea-admin grep 'proxy_pass.*8081' /etc/nginx/conf.d/default.conf 2>/dev/null | head -1 || echo "NOT FOUND")
    echo "  ❌ Nginx uses: $BACKEND_TARGET (should be kaknnea-backend:8081)"
    FAIL=1
fi

echo ""
if [ "$FAIL" -eq 0 ]; then
    echo "✅ ALL CHECKS PASSED — deployment verified"
else
    echo "❌ SOME CHECKS FAILED — review above"
fi
exit $FAIL
