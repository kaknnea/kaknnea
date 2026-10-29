# KAKNNEA POS - Tablet-First POS + ERP System

A production-ready **tablet-first Point-of-Sale (POS) and Enterprise Resource Planning (ERP)** system built for retail, restaurant, and clinic operations in Cambodia (and beyond).

**Tech Stack:**

- **Backend:** Java 25 (LTS), Spring Boot 3.5, Spring Security (JWT), Spring Data JPA, MySQL 8, Flyway, MapStruct, Lombok
- **Frontend:** Angular 17 (standalone components), Tailwind CSS, Angular Signals, offline-tolerant localStorage queue
- **Infrastructure:** Docker Compose, MySQL 8, Nginx (optional), Bash scripts
- **Deployment:** Production-ready Docker images, .env configuration
- **Performance:** Angular route-level lazy loading with hashed production bundles

---

## Live Environments

| Environment | URL | Notes |
| ----------- | --- | ----- |
| Production | https://kpos001.kaknnea.com | Real business data |
| UAT | https://kposuat.kaknnea.com | Separate UAT database and Docker volumes |

Production and UAT run on the same VPS but stay isolated. UAT uses its own MySQL schema (`kaknnea_pos_uat`), containers (`kaknnea-*-uat`), and volumes. Production deploys must use `SYNC_DB=0` unless the explicit goal is to replace production data.

Safe deploy examples:

```bash
# Production code update, keep production data
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh

# UAT code update, keep UAT data
DEPLOY_ENV=uat SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

Frontend performance note: Angular routes are lazy-loaded in `admin-panel-angular/src/app/app.routes.ts`. A production build should keep the initial `main-*.js` small and move feature pages into lazy chunks.

## Quick Start (3 Steps)

### 1. Clone and Navigate

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos
```

### 2. Create Environment File

```bash
cp .env.example .env
# OR manually create .env:
cat > .env << EOF
DB_NAME=kaknnea_pos
DB_USER=kaknnea
DB_PASSWORD=kaknnea
# generate with: openssl rand -base64 48   (required, at least 32 bytes, unique per environment)
JWT_SECRET=<paste-generated-secret-here>
EOF
```

### 3. Start All Services

```bash
./scripts/dev-up.sh
# OR directly:
docker compose up --build -d
```

**That's it!** The system will be ready in ~30 seconds.

---

## Access URLs

| Service             | URL                                   | Note                      |
| ------------------- | ------------------------------------- | ------------------------- |
| **Frontend (UI)**   | http://localhost:4200                 | Main POS application      |
| **Backend API**     | http://localhost:8080                 | REST API endpoints        |
| **Swagger/OpenAPI** | http://localhost:8080/swagger-ui.html | Interactive API docs      |
| **Database**        | localhost:3306                        | MySQL connection          |
| **Nginx Proxy**     | http://localhost                      | Optional production proxy |

---

## Demo Users

All users have password: **`Password123!`**

| Email                      | Role       | Permissions                           |
| -------------------------- | ---------- | ------------------------------------- |
| `owner@kaknnea.local`      | Owner      | Full system access, reports, settings |
| `manager@kaknnea.local`    | Manager    | Sales reports, user management        |
| `cashier@kaknnea.local`    | Cashier    | POS, inventory, customer management   |
| `accountant@kaknnea.local` | Accountant | Financial reports, audit logs         |

---

## Demo Workflow (Complete POS Flow)

1. **Open Frontend:** http://localhost:4200
2. **Login:** Use any demo user above
3. **Open Shift:**
   - Click "Open Shift"
   - Enter opening cash amount (e.g., 100 KHR)
   - Click "Open"
4. **Make a Sale:**
   - Search and select products from categories
   - Adjust quantities
   - Apply discounts (line or invoice level)
   - Select customer (or walk-in)
   - Click "Pay"
5. **Payment:**
   - Choose payment method (Cash/KHQR/Bank Transfer/Split)
   - Review change
   - Confirm payment
6. **Finish:**
   - Receipt displays and can be reprinted
   - Sale logged in database
7. **Close Shift:**
   - Count cash in register
   - Click "Close Shift"
   - System calculates variance
   - Manager approves

---

## System Modules (MVP Fully Implemented)

### A. **Authentication & Security**

- JWT-based login
- Role-Based Access Control (RBAC): Owner, Manager, Cashier, Accountant
- Device/terminal binding (optional)
- Login audit logs
- Endpoints: `POST /api/auth/login`, `GET /api/users`, `PUT /api/users/{id}/status`

### B. **Business Settings**

- Business profile (name, address, phone, email, tax ID)
- Currency (KHR/USD)
- Language defaults (Khmer/English i18n)
- Invoice & receipt configuration
- Endpoints: `GET /api/settings`, `PUT /api/settings/business`

### C. **Products & Categories**

- Hierarchical categories (Beverages, Food, Accessories, etc.)
- Product management (SKU, barcode, Khmer/English names, price, cost, images)
- Search & pagination
- Endpoints: `GET /api/categories`, `POST /api/categories`, `GET /api/products`, `POST /api/products`, `PUT /api/products/{id}`

### D. **Inventory Management**

- Stock per product with FIFO costing
- Stock movements (IN, OUT, ADJUST, SALE)
- Prevent negative stock (override for Manager/Owner)
- Stock valuation reports
- Endpoints: `GET /api/inventory/stocks`, `POST /api/inventory/stock-in`, `POST /api/inventory/adjust`

### E. **POS Sales (Core)**

- Draft sales
- Add/remove line items
- Quantity adjustments
- Line discounts & invoice discounts
- Hold/Resume sales
- Void sales with reason
- Sale states: DRAFT, HOLD, PAID, VOID, REFUNDED
- Endpoints: `POST /api/pos/sales`, `PUT /api/pos/sales/{id}`, `PUT /api/pos/sales/{id}/hold`, `PUT /api/pos/sales/{id}/void`

### F. **Payments**

- Multiple payment methods: Cash, KHQR, Bank Transfer, Credit
- Split payments
- Partial payments
- Refunds (negative payment records)
- Endpoints: `POST /api/pos/sales/{id}/pay`, `POST /api/pos/sales/{id}/refund`

### G. **Customers**

- Individual & Business customer types
- Phone, address, email
- Credit limits and balances
- Purchase history
- Endpoints: `GET /api/customers`, `POST /api/customers`, `GET /api/customers/{id}/sales`

### H. **Shifts & Cash Control**

- Open shift (opening cash)
- Close shift (cash count, variance detection)
- Over/short variance approval
- Endpoints: `POST /api/shifts/open`, `POST /api/shifts/{id}/close`, `GET /api/shifts/history`

### I. **Reports**

- Daily sales report
- Top products sold
- Cashier performance
- Inventory valuation
- CSV export
- Endpoints: `GET /api/reports/daily-sales`, `GET /api/reports/top-products`, `GET /api/reports/cashier-performance`

### J. **Audit Logs**

- Track all user actions (who, what, when)
- Before/after JSON values
- Immutable audit trail

---

## Project Structure

```
kaknnea-pos/
├── backend/                           # Spring Boot Application
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/kaknnea/pos/
│   │   │   │   ├── controller/        # REST Controllers
│   │   │   │   ├── service/           # Business Logic
│   │   │   │   ├── entity/            # JPA Entities
│   │   │   │   ├── repository/        # Data Access Layer
│   │   │   │   ├── dto/               # Data Transfer Objects
│   │   │   │   ├── config/            # Spring Configuration
│   │   │   │   ├── security/          # JWT, Auth
│   │   │   │   ├── exception/         # Exception Handlers
│   │   │   │   └── util/              # Utilities
│   │   │   └── resources/
│   │   │       ├── application.yml    # Spring configuration
│   │   │       └── db/migration/      # Flyway migrations
│   │   └── test/
│   ├── pom.xml                        # Maven dependencies
│   └── Dockerfile                     # Multi-stage build
│
├── frontend/                          # Angular Application
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/                  # Auth, Guards, Interceptors, Services
│   │   │   ├── features/              # Feature modules
│   │   │   ├── shared/                # Shared components
│   │   │   ├── app.component.ts       # Root component
│   │   │   └── app.routes.ts          # Routing
│   │   ├── assets/
│   │   │   └── i18n/                  # Translations (km.json, en.json)
│   │   ├── main.ts                    # Bootstrap
│   │   ├── styles.css                 # Global styles
│   │   └── index.html
│   ├── package.json                   # npm dependencies
│   ├── tailwind.config.js             # Tailwind CSS
│   ├── angular.json
│   ├── Dockerfile                     # Multi-stage build
│   └── nginx.conf                     # Frontend web server config
│
├── docker/
│   └── nginx/
│       └── default.conf               # Optional reverse proxy
│
├── docs/
│   ├── README.md                      # THIS FILE
│   ├── SA_PACK.md                     # Architecture & Design
│   ├── API.md                         # API Endpoints & Examples
│   └── DB_ERD.md                      # Entity Relationship Diagram
│
├── scripts/
│   ├── dev-up.sh                      # Start development stack
│   ├── dev-down.sh                    # Stop services
│   ├── reset-db.sh                    # Reset database
│   └── db-backup.sh                   # Backup database
│
├── postman/
│   └── KAKNNEA_POS.postman_collection.json  # API test collection
│
├── docker-compose.yml                 # Docker orchestration
├── .env.example                       # Environment template
└── LICENSE
```

---

## Database Schema

**Tables:**

- `roles`, `users`, `user_roles`, `login_audit_logs`
- `business_settings`
- `categories`, `products`, `stocks`, `stock_movements`
- `customers`
- `sales`, `sale_items`, `payments`
- `shifts`
- `audit_logs`

**Key Features:**

- InnoDB engine
- UTF-8MB4 encoding
- DECIMAL(18,2) for money fields
- Foreign keys with proper constraints
- Indexed for performance
- Flyway migrations with seed data

---

## Available Scripts

### Start Development Stack

```bash
./scripts/dev-up.sh
```

Starts MySQL, backend (Java), frontend (Node), and optional Nginx.

### Stop Stack

```bash
./scripts/dev-down.sh
```

### Reset Database (Destroy & Recreate)

```bash
./scripts/reset-db.sh
```

⚠️ **Caution:** Deletes all data and recreates fresh schema with seed data.

### Backup Database

```bash
./scripts/db-backup.sh
```

Creates `.sql` backup file.

---

## Build & Development

### Backend

```bash
cd backend

# Compile
mvn clean compile

# Build JAR
mvn clean package -DskipTests

# Run locally
mvn spring-boot:run

# Run tests
mvn test
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Development server
npm start
# Access: http://localhost:4200

# Build for production
npm run build

# Run tests
npm test
```

---

## Docker Build & Push

```bash
# Build images locally
docker compose build

# View images
docker images | grep kaknnea

# Push to Docker Hub (optional)
docker tag kaknnea-pos-backend:latest YOUR_DOCKER_USER/kaknnea-pos-backend
docker push YOUR_DOCKER_USER/kaknnea-pos-backend
```

---

## Configuration

### Environment Variables (.env)

```bash
# Database
DB_NAME=kaknnea_pos
DB_USER=kaknnea
DB_PASSWORD=kaknnea

# Security
# generate with: openssl rand -base64 48   (required, at least 32 bytes, unique per environment)
JWT_SECRET=<paste-generated-secret-here>

# Application
SPRING_PROFILES_ACTIVE=development
```

### Application Configuration (application.yml)

- Spring Data JPA with Hibernate
- Flyway database migrations
- JWT authentication
- Swagger/OpenAPI documentation
- CORS enabled for frontend

---

## Troubleshooting

### MySQL Connection Refused

```bash
# Check MySQL is running
docker compose ps

# View MySQL logs
docker compose logs mysql

# Restart MySQL
docker compose restart mysql
```

### Backend Not Responding

```bash
# Check backend logs
docker compose logs backend

# Verify migrations ran
docker compose exec mysql mysql -u kaknnea -pkaknnea kaknnea_pos -e "SHOW TABLES;"
```

### Frontend Build Error

```bash
cd frontend
rm -rf node_modules package-lock.json
npm install
npm run build
```

### Port Already in Use

```bash
# Find process on port 8080
lsof -i :8080

# Kill it
kill -9 <PID>

# Or use different port
docker compose up -e BACKEND_PORT=8081
```

---

## Production Deployment

### Security Checklist

- [ ] Set JWT_SECRET in .env to a freshly generated random value (`openssl rand -base64 48`); the app will not start without one
- [ ] Change database password
- [ ] Set `SPRING_PROFILES_ACTIVE=production`
- [ ] Enable HTTPS (Nginx, Let's Encrypt)
- [ ] Set proper CORS origins
- [ ] Configure firewall rules
- [ ] Enable database backups
- [ ] Monitor logs

### Scale Backend

```yaml
# docker-compose.yml
backend-1:
  build: ./backend
  environment: ...
backend-2:
  build: ./backend
  environment: ...
# Scale horizontally behind Nginx
```

### Kubernetes Deployment (Optional)

Check `docs/SA_PACK.md` for K8s manifests.

---

## API Documentation

Interactive Swagger UI: http://localhost:8080/swagger-ui.html

**Example API Calls:**

```bash
# Login
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@kaknnea.local","password":"Password123!"}'

# Create Sale
curl -X POST http://localhost:8080/api/pos/sales \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
      {"productId": 1, "quantity": 2, "unitPrice": 2.50}
    ],
    "customerId": 1
  }'

# Close Shift
curl -X POST http://localhost:8080/api/shifts/1/close \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"closingCash": 500}'
```

Full API documentation in `docs/API.md`

---

## i18n (Internationalization)

Supports **Khmer** and **English** with easy extension.

```typescript
// Frontend
import { TranslateService } from '@ngx-translate/core';

constructor(private translate: TranslateService) {
  this.translate.use('km'); // 'km' or 'en'
}
```

Translation files: `frontend/src/assets/i18n/{en,km}.json`

---

## Testing

### Backend Integration Tests

```bash
cd backend
mvn test
```

Uses Testcontainers for MySQL integration tests.

### Frontend Unit Tests

```bash
cd frontend
npm test
```

### E2E Tests (Optional)

```bash
cd frontend
npm run e2e
```

---

## Performance & Optimization

- **Frontend:** Lazy loading, OnPush change detection, service workers for offline
- **Backend:** Database connection pooling, caching layers, indexed queries
- **Database:** DECIMAL for precision, proper FK constraints, query optimization
- **Docker:** Multi-stage builds, minimal base images, layer caching

---

## Metrics & Monitoring

**Actuator endpoints:** http://localhost:8080/actuator

- Health: `/actuator/health`
- Metrics: `/actuator/metrics`
- Info: `/actuator/info`

**Enable in production:**

```yaml
# application.yml
management:
  endpoints:
    web:
      exposure:
        include: health,metrics,info,prometheus
```

---

## Support & Contributing

- **Issues:** Report bugs on GitHub
- **Docs:** Update `docs/` folder for changes
- **Code Standards:**
  - Java: Google Java Style Guide
  - TypeScript: Angular Style Guide
  - SQL: Flyway naming conventions

---

## License

**MIT License** - See LICENSE file

---

## Contact & Support

- **Email:** info@kaknnea.local
- **Website:** https://kaknnea.local
- **Repository:** https://github.com/kaknnea/pos

---

## Changelog

### v1.0.0 (2024-02)

- ✅ MVP Complete
- ✅ All 10 core modules implemented
- ✅ Tablet-first UI
- ✅ Offline support
- ✅ Docker Compose ready
- ✅ Full i18n (Khmer/English)
- ✅ JWT authentication & RBAC
- ✅ Comprehensive API with Swagger
- ✅ Database migrations with seed data

---

**Last Updated:** February 5, 2026
**Maintained by:** KAKNNEA Engineering Team
cp .env.example .env
./scripts/dev-up.sh

# Stop

./scripts/dev-down.sh

# Reset DB

./scripts/reset-db.sh

```

## Demo Flow
1. Login as `cashier@kaknnea.local`.
2. Open Shift (enter opening cash).
3. Add products to cart and Pay.
4. View Transactions and Reports.
5. Close Shift with cash count.

## Project Structure
```

/backend
/frontend
/docker
/scripts
/docs
/postman

```

## Notes
- Offline-tolerant: frontend queues sale drafts in localStorage when API fails.
- KHQR is disabled while offline; cash orders are allowed.
```
