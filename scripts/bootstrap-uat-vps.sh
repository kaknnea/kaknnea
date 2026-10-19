#!/usr/bin/env bash
set -euo pipefail

PROD_DIR="${PROD_DIR:-/opt/kaknnea-pos}"
UAT_DIR="${UAT_DIR:-/opt/kaknnea-pos-uat}"
UAT_BACKUP_DIR="${UAT_BACKUP_DIR:-/opt/kaknnea-backups/uat}"

if [[ ! -d "$PROD_DIR" ]]; then
  echo "ERROR: production deploy dir not found: $PROD_DIR" >&2
  exit 1
fi

mkdir -p "$UAT_DIR" "$UAT_BACKUP_DIR"

# Runtime secret files must never be copied from production into UAT. rsync applies the FIRST rule that matches, so the
# example templates (UAT builds its own .env.uat from .env.uat.example below) are included before the excludes. The patterns
# have no leading slash, so they match by name at any depth. Do NOT add --delete-excluded: it would delete these same
# names, including the real .env.uat, from the destination.
rsync -az \
  --include='.env.example' \
  --include='.env.*.example' \
  --exclude='.env' \
  --exclude='.env.*' \
  --exclude='*.env' \
  --exclude='*.pem' \
  --exclude='*.key' \
  --exclude='*.p12' \
  --exclude='*.pfx' \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='target/' \
  --exclude='uploads' \
  --exclude='backend-spring-boot/uploads' \
  "$PROD_DIR/" "$UAT_DIR/"

cd "$UAT_DIR"

# Guard: stop if a runtime environment file other than UAT's own .env.uat is present in the UAT directory, for example a copy
# left by an earlier bootstrap that did not exclude them. Only the paths are printed, never contents, and this check does not
# remove or change anything; review and clean up on the server, then run this script again.
stray_env_files="$(find "${UAT_DIR%/}" \( -name .git -o -name node_modules \) -prune -o -type f \
  \( -name '.env' -o -name '.env.*' -o -name '*.env' \) ! -name '*.example' ! -path "${UAT_DIR%/}/.env.uat" -print)"
if [[ -n "$stray_env_files" ]]; then
  echo "ERROR: runtime environment files that must not be in the UAT directory were found:" >&2
  echo "$stray_env_files" >&2
  echo "Review them on this server (do not copy their contents anywhere), remove the ones that do not belong to UAT," >&2
  echo "and run this script again. This check did not remove or change anything." >&2
  exit 1
fi

# JWT_SECRET handling. The backend has no default signing secret and refuses to start without a valid one, and no example
# value may ever be used. Both helpers use bash builtins only (no sed/awk/echo of the value), so the secret never appears
# in a process argument, in this script's output or in a log.
set_jwt_secret() {          # $1 = env file: write a freshly generated JWT_SECRET, replacing any existing line
  local file="$1" tmp secret line found=0
  command -v openssl >/dev/null 2>&1 || { echo "ERROR: openssl is required to generate JWT_SECRET." >&2; exit 1; }
  secret="$(openssl rand -base64 48 | tr -d '\n')"
  if [[ "${#secret}" -lt 43 ]]; then
    echo "ERROR: could not generate a JWT secret." >&2
    exit 1
  fi
  tmp="$(umask 077; mktemp "${file}.XXXXXX")"
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == JWT_SECRET=* ]]; then
      printf 'JWT_SECRET=%s\n' "$secret"
      found=1
    else
      printf '%s\n' "$line"
    fi
  done < "$file" > "$tmp"
  if [[ "$found" -eq 0 ]]; then
    printf 'JWT_SECRET=%s\n' "$secret" >> "$tmp"
  fi
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

jwt_secret_ok() {           # $1 = env file: succeeds only if JWT_SECRET is present and at least 32 bytes (value never printed)
  local LC_ALL=C line value=""
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" == JWT_SECRET=* ]] && value="${line#JWT_SECRET=}"
  done < "$1"
  [[ "${#value}" -ge 32 ]]
}

if [[ ! -f .env.uat ]]; then
  cp .env.uat.example .env.uat
  chmod 600 .env.uat
  set_jwt_secret .env.uat
  echo "Created $UAT_DIR/.env.uat with a freshly generated JWT_SECRET (generated on this host, not displayed)."
  echo "Review and replace every other value in it (database passwords, URLs, ports) before the first deploy."
elif ! jwt_secret_ok .env.uat; then
  echo "ERROR: $UAT_DIR/.env.uat has no JWT_SECRET of at least 32 bytes. Set one (generate it with: openssl rand -base64 48)" >&2
  echo "       and run this script again. The existing file was left unchanged." >&2
  exit 1
fi

chmod +x scripts/deploy-kaknnea-pos-uat scripts/vps-backup-uat.sh
ln -sf "$UAT_DIR/scripts/deploy-kaknnea-pos-uat" /usr/local/bin/deploy-kaknnea-pos-uat
ln -sf "$UAT_DIR/scripts/vps-backup-uat.sh" /usr/local/bin/backup-kaknnea-pos-uat

echo "UAT bootstrap complete."
echo "Next:"
echo "  1. Review $UAT_DIR/.env.uat (JWT_SECRET is already set; check the database passwords and URLs)"
echo "  2. Run: deploy-kaknnea-pos-uat"
echo "  3. For HTTPS, configure DNS/certbot and host nginx using deploy/nginx/kaknnea-prod-uat.conf"
