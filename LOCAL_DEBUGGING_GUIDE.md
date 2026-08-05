# KAKNNEA POS: Local Development & Debugging Guide

This guide explains how to run, debug, and reset the main services (Angular admin panel, backend API, and Flutter POS) for local development. It also includes port cleanup commands for common issues.

---

## 1. Kill Processes on Common Ports

If you encounter port conflicts, run these commands to free up the ports:

```bash
# Kill process on port 4300 (Angular admin panel — individual dev)
lsof -ti:4300 | xargs kill -9

# Kill process on port 4200 (Angular admin panel — Docker/alternate)
lsof -ti:4200 | xargs kill -9

# Kill process on port 8081 (Spring Boot backend — individual dev)
lsof -ti:8081 | xargs kill -9

# Kill process on port 8080 (Spring Boot backend — Docker)
lsof -ti:8080 | xargs kill -9

# Kill process on port 3000 (Flutter POS web)
lsof -ti:3000 | xargs kill -9

# Kill process on port 3310 (Docker MySQL mapped port)
lsof -ti:3310 | xargs kill -9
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

A complete step-by-step workflow for running and debugging all services locally.

---

### 5.1 Step-by-Step Start Order

> **Always follow this order:** Database → Backend → Angular → Flutter POS.
> This ensures each service has its dependencies ready before starting.

#### Step 1 — Start MySQL Database (Docker)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos
docker compose up mysql -d
```

- MySQL starts on **localhost:3310** (mapped from container port 3306).
- Wait a few seconds for the health check to pass:
  ```bash
  docker compose ps mysql
  # Look for "healthy" in the Status column
  ```

#### Step 2 — Start Backend API (Spring Boot, port 8081)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/backend-spring-boot
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

- Waits for MySQL to be ready, then runs Flyway migrations automatically.
- **Verify it's up:** http://localhost:8081/actuator/health should return `{"status":"UP"}`.
- Swagger UI: http://localhost:8081/swagger-ui.html

#### Step 3 — Start Angular Admin Panel (port 4300, with API proxy)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/admin-panel-angular
node node_modules/@angular/cli/bin/ng.js serve \
  --proxy-config proxy.conf.json \
  --host 0.0.0.0 \
  --port 4300
```

- Waits for the backend (port 8081) to be reachable — the proxy forwards `/api/*` requests there.
- **Verify it's up:** Open http://localhost:4300 — you should see the login page.
- **Quick smoke test:** Login with `owner@kaknnea.local` / `Password123!` and confirm the dashboard loads.

#### Step 4 — Start Flutter POS (optional, port 3000)

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos/frontend-flutter-pos
flutter run -d web-server --web-port=3000
```

- **Verify it's up:** Open http://localhost:3000.

---

### 5.2 Quick Start with Docker Compose (All Services)

If you don't need hot-reload debugging, use Docker Compose to run everything at once:

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos
./scripts/dev-up.sh
# OR:
docker compose up --build -d
```


| Service       | URL                                   |
| ------------- | ------------------------------------- |
| Frontend (UI) | http://localhost:4200                 |
| Backend API   | http://localhost:8080                 |
| Swagger UI    | http://localhost:8080/swagger-ui.html |

> Note: Docker Compose exposes the backend on port **8080** (not 8081) and frontend on port **4200** (not 4300).

---

### 5.3 Verification Checklist

After starting all services, run these checks to confirm everything works:

```bash
# 1. Database is healthy
docker compose ps mysql | grep healthy

# 2. Backend is UP
curl -s http://localhost:8081/actuator/health | grep UP

# 3. Angular dev server is running
curl -s -o /dev/null -w "%{http_code}" http://localhost:4300
# Should return 200

# 4. Login API works
curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@kaknnea.local","password":"Password123!"}' \
  | grep -o '"token":"[^"]*"'
# Should return a JWT token

# 5. API proxy from Angular works
curl -s http://localhost:4300/api/auth/login \
  -X POST -H "Content-Type: application/json" \
  -d '{"email":"owner@kaknnea.local","password":"Password123!"}' \
  | grep -o '"token":"[^"]*"'
# Should return the same JWT token (confirms proxy works)
```

---

### 5.4 Cleanup & Shutdown

```bash
# Stop Angular dev server: Ctrl+C in its terminal
# Stop Flutter dev server: Ctrl+C in its terminal
# Stop Spring Boot: Ctrl+C in its terminal

# Stop & remove Docker containers (keeps volumes/data)
docker compose down

# Stop & remove Docker containers AND delete database data
docker compose down -v
```

---

### 5.5 Common Debug Scenarios


| Symptom                                       | Likely Cause                              | Fix                                             |
| --------------------------------------------- | ----------------------------------------- | ----------------------------------------------- |
| Backend fails with "Access Denied"            | MySQL not ready or wrong credentials      | Wait for MySQL health check, check`.env` values |
| Backend fails with "Port 8081 already in use" | Previous instance still running           | `lsof -ti:8081 | xargs kill -9`                 |
| Angular fails with "Port 4300 already in use" | Previous instance still running           | `lsof -ti:4300 | xargs kill -9`                 |
| Angular loads but API calls fail (404)        | Backend not running or wrong proxy target | Start backend on 8081, check`proxy.conf.json`   |
| Login returns "Network Error" in browser      | Proxy not forwarding correctly            | Verify backend is running, check proxy config   |
| Flyway migration errors                       | Schema mismatch or dirty migration        | Check`flyway_schema_history` table in MySQL     |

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
- Ensure Docker/MySQL is running if backend fails to connect to DB:
  ```bash
  docker compose ps mysql    # Check MySQL status
  docker compose logs mysql  # View MySQL logs
  ```
- Check `proxy.conf.json` for correct API proxy settings (should point to `localhost:8081`).
- If `npm run verify` fails, fix lint/tests/build errors before retrying release.
- If `flutter analyze` fails, fix analyzer errors before running tests.
- If Flyway reports a dirty migration, you may need to repair it:
  ```bash
  cd backend-spring-boot
  ./mvnw flyway:repair
  ```
- If the backend won't start due to database connection issues, verify MySQL credentials match `.env`:
  ```bash
  cat .env | grep -E "DB_NAME|DB_USER|DB_PASSWORD"
  ```
- For detailed backend logs, use:
  ```bash
  cd backend-spring-boot
  ./mvnw spring-boot:run -Dspring-boot.run.profiles=local | tee backend.log
  ```
- Check the [Common Debug Scenarios](#55-common-debug-scenarios) table in Section 5.5 for more issues.

---

## 8. Notes

- Adjust paths if your workspace is in a different location.
- For production, use Docker Compose and see the main README for deployment.
