# Frontend Release Checklist

Use this checklist for every release affecting `admin-panel-angular` or `frontend-flutter-pos`.

## Required Gate

All checks below must pass. A single failure blocks release.

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos
./scripts/frontend-verify.sh
```

## Checklist

- [ ] Angular lint passes (`npm run lint`)
- [ ] Angular tests pass (`npm run test:ci`)
- [ ] Angular production build passes (`npm run build`)
- [ ] Flutter analyzer passes (`flutter analyze --no-fatal-infos --no-fatal-warnings`)
- [ ] Flutter cashier critical tests pass (`flutter test test/cashier_golden_flow_test.dart test/cart_provider_resilience_test.dart test/held_ticket_provider_resilience_test.dart`)
- [ ] Product workspace toggle tested manually (`Product Catalog` / `Price Lists`)
- [ ] Critical cashier path smoke-tested: hold ticket -> reopen ticket -> charge

## Release Policy

- Do not bypass failing checks.
- If a check fails, create/fix issue first, then rerun verification.
- Record the failing command and root cause in the release notes.
