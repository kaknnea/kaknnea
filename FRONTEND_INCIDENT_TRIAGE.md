# Frontend Incident Triage

## Common Failure Modes

1. Angular CI red on tests
- Symptom: `ng test` fails before browser launch.
- Usual cause: stale specs after component refactor (state shape mismatch).
- First response: run `npm run test:ci`, fix compile errors in specs first.

2. Angular runtime regression in product workspace
- Symptom: wrong section visible or missing controls when switching tabs.
- Usual cause: broken `*ngIf` conditions in `products-page` template.
- First response: verify `workspaceMode` toggles catalog and price-list sections exclusively.

3. Product save or price list save fails for users
- Symptom: API request rejected or invalid payload.
- Usual cause: invalid numeric/null values in form state.
- First response: inspect browser network payload, confirm required IDs and positive numeric fields.

4. Flutter cashier flow errors under connectivity issues
- Symptom: checkout/ticket operations fail silently or crash.
- Usual cause: unhandled network/offline exceptions.
- First response: reproduce with network off, verify user-facing error and no app crash.

## First 15-Minute Response

1. Reproduce and capture: page, action, exact error text, timestamp.
2. Run local gate commands:
   - `cd admin-panel-angular && npm run verify`
   - `cd frontend-flutter-pos && flutter analyze && flutter test`
3. If failing:
   - Block release/deploy
   - Open incident note with failing command output and impacted workflow
4. If passing but production broken:
   - Check environment config drift
   - Validate backend endpoint availability and auth/session expiry

## Escalation Triggers

- Checkout path broken for cashiers
- Product create/update unavailable
- Any frontend build/test gate red on release branch
