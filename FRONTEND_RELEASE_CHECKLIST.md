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
- [ ] i18n check passes (`npm run i18n:check`)
- [ ] Build output keeps route-level lazy loading: `main-*.js` is small and heavy pages appear as lazy chunks
- [ ] nginx cache headers for Angular entry bundles are not immutable
- [ ] Flutter analyzer passes (`flutter analyze --no-fatal-infos --no-fatal-warnings`)
- [ ] Flutter cashier critical tests pass (`flutter test test/cashier_golden_flow_test.dart test/cart_provider_resilience_test.dart test/held_ticket_provider_resilience_test.dart`)
- [ ] Product workspace toggle tested manually (`Product Catalog` / `Price Lists`)
- [ ] Critical cashier path smoke-tested: hold ticket -> reopen ticket -> charge
- [ ] Browser smoke test: `/dashboard`, `/sales-receipts`, and one report page render without console errors or "page not responding"

## Performance Gate

For `admin-panel-angular`, check the production build summary:

```bash
cd admin-panel-angular
npm run build
```

Expected:

- `main-*.js` should be roughly `108 KB` raw.
- Initial transfer estimate should be roughly `238 KB`.
- POS, reports, purchases, employees, settings, and invoice screens should appear as lazy chunks.

If `main-*.js` grows back into multi-megabyte size, check `src/app/app.routes.ts` for accidental eager component imports.

## Release Policy

- Do not bypass failing checks.
- If a check fails, create/fix issue first, then rerun verification.
- Record the failing command and root cause in the release notes.
