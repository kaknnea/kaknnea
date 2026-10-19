#!/usr/bin/env bash
# ============================================================
# Out-of-band database migration for a release (VPS side).
#
# Usage:  migrate-db.sh <backend-image-reference> [command] [--details]
#
# The production application never migrates by itself (FLYWAY_MIGRATE_ON_STARTUP=false in docker-compose.prod.yml): it only
# validates at start-up and refuses to start while a migration is pending. The schema is changed HERE, with the release image's
# own MigrateMain (it carries exactly that release's migration files; no web server, no scheduler; the DB password is never
# printed). The deploy workflow runs the same call (steps 2 and 3).
#
# Commands (default: validate, which changes nothing):
#   validate   exit 1 if a migration is pending, failed or altered
#   info       list every migration and its state
#   preflight  the read-only pre-flight (release-prep/preflight_readonly.sql); exit 1 on a BLOCKER. --details adds the offending
#              rows, which can hold business data: do not keep that output
#   migrate    apply the pending migrations. STOP THE BACKEND FIRST and take a backup (see RELEASE_PLAN.md)
#   repair     after a migration stopped and its cause was fixed by hand: remove the failed row, realign checksums (ROLLBACK_PLAN.md)
#
# Optional: FLYWAY_TARGET=<version> (environment) stops the migration at that version (a rehearsal or a staged release).
# Nothing in this script prints an environment value.
# ============================================================
set -euo pipefail

DEPLOY_DIR="${DEPLOY_DIR:-/opt/kaknnea-pos}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <backend-image-reference> [validate|info|preflight|migrate|repair] [--details]" >&2
  exit 2
fi
IMAGE="$1"; shift
COMMAND="${1:-validate}"
if [ "$#" -gt 0 ]; then shift; fi
case "$COMMAND" in
  validate|info|preflight|migrate|repair) ;;
  *) echo "ERROR: unknown command '$COMMAND' (validate, info, preflight, migrate, repair)." >&2; exit 2 ;;
esac
case "$IMAGE" in
  *:latest|*[[:space:]]*|'') echo "ERROR: give an immutable image reference (for example ghcr.io/<owner>/kaknnea-pos-backend:<commit-sha>), never ':latest'." >&2; exit 2 ;;
esac
if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: Docker Compose v2 ('docker compose') is not available on this host; nothing was changed." >&2
  exit 1
fi
cd "$DEPLOY_DIR"
[ -f "$COMPOSE_FILE" ] || { echo "ERROR: $COMPOSE_FILE not found in $(pwd); nothing was changed." >&2; exit 1; }
[ -f "$ENV_FILE" ] || { echo "ERROR: $ENV_FILE not found in $(pwd); nothing was changed." >&2; exit 1; }

TTY_FLAG=""
if [ ! -t 0 ]; then TTY_FLAG="-T"; fi

# --no-deps: MySQL is already running. --rm: the one-off container is removed when it ends. The image's entrypoint is replaced
# so MigrateMain runs instead of the web application.
BACKEND_IMAGE="$IMAGE" docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" run --rm --no-deps $TTY_FLAG --entrypoint java backend \
  -cp /app/app.jar -Dloader.main=com.kaknnea.pos.tools.MigrateMain \
  org.springframework.boot.loader.launch.PropertiesLauncher "$COMMAND" "$@"
