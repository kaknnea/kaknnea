# admin_panel_flutter_web

The KAKNNEA back-office admin panel, built with Flutter Web. It replaces the retired Angular panel (`admin-panel-angular`).

## Signing in without a device

Every staff app signs in as a device and sends a `terminalId`. The backend refuses a sign-in without one (`400 TERMINAL_ID_REQUIRED`,
`ClientIdentityPolicy`). The admin panel has no device, so it declares itself the web client instead:

- `X-Client: web` on every request (`lib/core/api/web_client_interceptor.dart`)
- `clientType: web` in the login body (`lib/core/auth/auth_service.dart`)

## Session

The token and the signed-in user are saved in the browser (`shared_preferences`, i.e. localStorage; approved by the Principal
Engineer) and restored when the panel starts, so a reload (F5) keeps the user signed in. An expired token is forgotten, the
permissions are refreshed from `GET /api/auth/me` after a restore, and a 401 from the server signs the panel out.

## Layout

- `lib/features/shell/`: the web shell. A permanent left menu built from `NavRegistry` (the POS's Phase H registry format, same four
  sections), shrinking to an icon rail below 1100 px; the App Bar holds the page title, the store switcher and the user menu.
- `lib/features/dashboard/`: the Dashboard ported from the POS. Top management lands on the Global Dashboard ("All stores") and
  can pick one store in the App Bar; everyone else sees their own store. Pages not ported yet show a placeholder.

## Running locally

```sh
flutter run -d chrome --web-port 3000 --dart-define=API_BASE_URL=http://localhost:8081
```

The backend only answers browsers from the origins in `app.cors.allowed-origins` (`CORS_ALLOWED_ORIGINS`); port 3000 is in the default list.

## Shared code

Depends on `../packages/pos_core_commons` (JWT expiry, permission names) like the other KAKNNEA Flutter apps.
