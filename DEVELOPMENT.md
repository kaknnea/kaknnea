# Development Guide (For Simply Explain Team)

This document is a developer-focused guide for working on the **KAKNNEA POS** codebase. It is written to be easy to follow for developers joining the project and for anyone who needs to contribute features, fixes, or run the application locally.

---

## 1) Project Overview

KAKNNEA POS is a **tablet-first Point-of-Sale + ERP system** built using:

- **Backend:** Java 25 (LTS) + Spring Boot 3.5, Spring Security (JWT), Spring Data JPA, MySQL 8, Flyway migrations
- **Frontend:** Angular 17 (standalone components), Tailwind CSS, Playwright e2e tests
- **Deployment:** Docker + Docker Compose, optional Nginx proxy

It supports multi-role access (Owner, Manager, Cashier, Accountant) and includes modules for sales, inventory, reporting, customers, and finance.

---

## 2) Repository Layout

```
kaknnea-pos/
├── admin-panel-angular/    # Angular frontend
├── MenaLeabTest/backend-spring-boot/  # Spring Boot backend
├── docker-compose.yml      # Local development docker compose
├── docker-compose.prod.yml # Production docker compose
├── deploy-from-local.sh    # Local deploy script (build + copy + deploy)
├── CI-CD.md                # CI/CD docs (this project)
└── DEVELOPMENT.md          # This doc
```

---

## 3) Local Setup (Quick Start)

### 3.1 Clone repository

```bash
git clone https://github.com/khetsothea/kaknneapos.git
cd kaknneapos
```

### 3.2 Create `.env`

```bash
cp .env.example .env
```

Edit `.env` if needed (database credentials, JWT secret, etc.).

### 3.3 Run containers (development)

```bash
./scripts/dev-up.sh
```

or directly:

```bash
docker compose up --build -d
```

### 3.4 When you're done

```bash
docker compose down
```

---

## 4) Development Workflow

### 4.1 Backend (Java)

#### Run locally

```bash
cd MenaLeabTest/backend-spring-boot
./mvnw spring-boot:run
```

#### Run tests

```bash
cd MenaLeabTest/backend-spring-boot
./mvnw test
```

### 4.2 Frontend (Angular)

#### Run locally

```bash
cd admin-panel-angular
npm install
npm start
```

App will be served at: `http://localhost:4200`

#### Run unit tests

```bash
cd admin-panel-angular
npm test -- --watch=false
```

#### Run e2e tests (Playwright)

```bash
cd admin-panel-angular
npx playwright test
```

---

## 5) Deployment (Production)

### 5.1 GitHub Actions

- **CI:** Runs on pushes to `main` and `develop`.
- **CD:** Triggers when a `v*` tag is pushed (builds + pushes Docker images, deploys to VPS).

### 5.2 Local deploy script (for developers)

Use the helper script to build locally and deploy to your VPS:

```bash
SKIP_BACKUP=1 SYNC_DB=1 SSH_PASS="<your_password>" ./deploy-from-local.sh
```

- `SYNC_DB=1` will sync local MySQL -> remote MySQL
- `SKIP_BACKUP=1` skips running the remote backup script

http://192.168.1.101:8081';
if (defaultTargetPlatform == TargetPlatfo---

## 6) Key Files / Areas to Know

### Backend

- `MenaLeabTest/backend-spring-boot/src/main/java/com/kaknnea/pos/` - main Java code
- `MenaLeabTest/backend-spring-boot/src/main/resources/db/migration/` - Flyway migrations

### Frontend

- `admin-panel-angular/src/app/` - Angular components + services
- `admin-panel-angular/e2e/` - Playwright end-to-end tests

### Deploy

- `deploy-from-local.sh` - local deploy helper
- `docker-compose.prod.yml` - production docker compose config

---

## 7) Common Tasks

### Add a new API endpoint

1. Create/add controller in `MenaLeabTest/backend-spring-boot/src/main/java/com/kaknnea/pos/controller`
2. Add service method in `service/`
3. Add dto in `dto/` for request+response
4. Add/update frontend API call (HTTP client in `admin-panel-angular/src/app`)
5. Add tests (unit + integration)

### Add a frontend feature

1. Add component/service under `admin-panel-angular/src/app`
2. Update routing/navigation configuration
3. Add or update translations in `src/assets/i18n/*.json`
4. Add tests (unit + Playwright e2e)

---

## 8) Tips for the Team

- Use `npm run lint` before pushing frontend changes.
- Keep database migrations in Flyway (`MenaLeabTest/backend-spring-boot/src/main/resources/db/migration/`).
- When deploying, ensure the database is synchronized to avoid "Access Denied" issues.

---

## 9) Who to ask

- For backend logic / database: **[Your backend lead or core maintainer]**
- For frontend UI/UX: **[Your frontend lead or designer]**
- For deployment: **[Your DevOps/Infra contact]**

---

_Last updated: 2026-03-17_
