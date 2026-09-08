#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ -f .env ]]; then
  set -a
  source .env
  set +a
else
  echo "No .env found — copy .env.example to .env and fill in SMTP credentials first." >&2
fi

./mvnw spring-boot:run
