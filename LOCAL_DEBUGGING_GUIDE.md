# KAKNNEA POS: Local Development & Debugging Guide

This guide explains how to run, debug, and reset the main services (Angular admin panel, backend API, and Flutter POS) for local development. It also includes port cleanup commands for common issues.

---

## 1. Kill Processes on Common Ports

If you encounter port conflicts, run these commands to free up the ports:

```bash
# Kill process on port 4300 (Angular admin panel)
lsof -ti:4300 | xargs kill -9

# Kill process on port 8081 (Spring Boot backend)
lsof -ti:8081 | xargs kill -9

# Kill process on port 3000 (Flutter POS web)
lsof -ti:3000 | xargs kill -9
```

---

## 2. Start Angular Admin Panel (with API Proxy)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/admin-panel-angular
node node_modules/@angular/cli/bin/ng.js serve \
  --proxy-config proxy.conf.json \
  --host 0.0.0.0 \
  --port 4300
```

- Access: http://localhost:4300
- API requests will be proxied to the backend as defined in `proxy.conf.json`.

---

## 3. Start Backend API (Spring Boot)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/backend-spring-boot
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

- Access: http://localhost:8081
- Swagger UI: http://localhost:8081/swagger-ui.html

---

## 4. Start Flutter POS (Web)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/frontend-flutter-pos
flutter run -d web-server --web-port=3000
```

- Access: http://localhost:3000

---

## 5. Full Local Debug Workflow

1. **Kill any processes on ports 4300, 8081, 3000** (see above).
2. **Start backend API** (Spring Boot, port 8081).
3. **Start Angular admin panel** (port 4300, with proxy).
4. **Start Flutter POS** (port 3000).
5. Use the respective URLs to access each service.

---

## 6. Frontend Release Gate (Must Pass)

Run these checks before release. If any command fails, do not release.

```bash
# Angular admin panel
cd /Users/sotheakh/Documents/develop/kaknnea-pos/admin-panel-angular
npm run verify

# Flutter POS
cd /Users/sotheakh/Documents/develop/kaknnea-pos/frontend-flutter-pos
flutter analyze --no-fatal-infos --no-fatal-warnings
flutter test \
  test/cashier_golden_flow_test.dart \
  test/cart_provider_resilience_test.dart \
  test/held_ticket_provider_resilience_test.dart
```

Or run both from repo root:

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos
./scripts/frontend-verify.sh
```

---

## 7. Troubleshooting

- If a port is still in use, repeat the `lsof` command for that port.
- Ensure Docker/MySQL is running if backend fails to connect to DB.
- Check `proxy.conf.json` for correct API proxy settings.
- If `npm run verify` fails, fix lint/tests/build errors before retrying release.
- If `flutter analyze` fails, fix analyzer errors before running tests.

---

## 8. Notes

- Adjust paths if your workspace is in a different location.
- For production, use Docker Compose and see the main README for deployment.
