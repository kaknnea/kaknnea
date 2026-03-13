#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "[1/2] Verifying Angular admin panel"
cd "$ROOT_DIR/admin-panel-angular"
npm run verify

echo "[2/2] Verifying Flutter POS"
cd "$ROOT_DIR/frontend-flutter-pos"
flutter analyze --no-fatal-infos --no-fatal-warnings
flutter test \
  test/cashier_golden_flow_test.dart \
  test/cart_provider_resilience_test.dart \
  test/held_ticket_provider_resilience_test.dart

echo "Frontend verification passed."
