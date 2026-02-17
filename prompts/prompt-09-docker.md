# Prompt 9

You are a senior DevOps engineer experienced in POS deployments.

Your task is to GENERATE REAL, WORKING DOCKER CONFIGURATION
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CONFIG FILES ONLY.
Assume application code already exists.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21
- Spring Boot 3.x (jar)
- Flyway enabled

Frontend:

- Angular 17 (built to static files)

Database:

- MySQL 8

Proxy:

- Nginx

Deployment target:

- Single VPS
- Docker Compose
- HTTPS ready (certs mounted)

==================================================
GOALS
==================================================

- One-command startup
- Clean service separation
- Persistent database
- Safe backups
- Log rotation
- Zero hard-coded secrets

==================================================
FILES TO GENERATE
==================================================

Generate these files:

1. docker-compose.yml
2. docker-compose.override.yml (dev)
3. nginx/nginx.conf
4. nginx/default.conf
5. backend-spring-boot/Dockerfile
6. admin-panel-angular/Dockerfile
7. .env.example
8. scripts/backup.sh
9. scripts/restore.sh

==================================================
DOCKER COMPOSE RULES
==================================================

Services:

- mysql
- backend
- frontend
- nginx

Rules:

- MySQL data in named volume
- Backend waits for MySQL
- Flyway runs automatically on startup
- Nginx reverse proxies:
  /api → backend
  / → frontend
- KDS WebSocket/SSE supported
- Expose only ports 80/443

==================================================
MYSQL RULES
==================================================

- Image: mysql:8
- utf8mb4 charset
- No root password in files
- Use env variables
- Healthcheck enabled

==================================================
BACKEND CONTAINER
==================================================

- Base image: eclipse-temurin:21-jre
- Expose port 8080
- Read env vars:
  DB_URL
  DB_USER
  DB_PASS
  JWT_SECRET
- Run jar directly

==================================================
FRONTEND CONTAINER
==================================================

- Multi-stage build
- Node 20 build stage
- Nginx alpine serve stage
- Serve Angular build from /usr/share/nginx/html

==================================================
NGINX RULES
==================================================

- Reverse proxy to backend
- Support WebSocket/SSE
- Gzip enabled
- Security headers enabled
- Client max body size suitable for POS

==================================================
BACKUP RULES
==================================================

backup.sh:

- Daily MySQL dump
- Timestamped filenames
- Gzip compression

restore.sh:

- Restore from backup file

==================================================
OUTPUT FORMAT
==================================================

- One file per code block
- Correct folder paths
- No comments
- No placeholders
- Files must work together

START IMMEDIATELY.
