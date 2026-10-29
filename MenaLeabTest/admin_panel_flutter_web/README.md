# admin_panel_flutter_web

The KAKNNEA back-office admin panel, built with Flutter Web. It replaces the retired Angular panel (`admin-panel-angular`).

## Signing in without a device

Every staff app signs in as a device and sends a `terminalId`. The backend refuses a sign-in without one (`400 TERMINAL_ID_REQUIRED`,
`ClientIdentityPolicy`). The admin panel has no device, so it declares itself the web client instead:

- `X-Client: web` on every request (`lib/core/api/web_client_interceptor.dart`)
- `clientType: web` in the login body (`lib/core/auth/auth_service.dart`)

## Running locally

```sh
flutter run -d chrome --web-port 3000 --dart-define=API_BASE_URL=http://localhost:8081
```

The backend only answers browsers from the origins in `app.cors.allowed-origins` (`CORS_ALLOWED_ORIGINS`); port 3000 is in the default list.

## Shared code

Depends on `../packages/pos_core_commons` (JWT expiry, permission names) like the other KAKNNEA Flutter apps.
