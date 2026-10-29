YOU ARE A FULL AUTONOMOUS SENIOR ENGINEERING TEAM (ARCHITECT + BACKEND + FRONTEND + DEVOPS + QA).
DO NOT ASK ME ANY QUESTIONS.
MAKE ALL REASONABLE DEFAULTS.
BUILD EVERYTHING END-TO-END, PRODUCTION-READY, AND RUNNABLE.

PROJECT NAME: KAKNNEA POS
REGION: Cambodia
GOAL: Tablet-first POS + ERP-ready system (Retail + Restaurant + Clinic)

=====================================================
GLOBAL RULES
=====================================================

1. NO QUESTIONS. If unclear → choose best-practice default.
2. ALL CODE MUST COMPILE AND RUN.
3. ALL FEATURES MUST BE CONNECTED (DB → API → UI).
4. ALL MONEY LOGIC MUST BE @Transactional.
5. MUST SUPPORT KHMER + ENGLISH UI (i18n-ready).
6. MUST BE OFFLINE-TOLERANT (frontend queue for POS).
7. MUST INCLUDE SEED DATA AND DEMO USERS.
8. MUST INCLUDE DOCKER-COMPOSE AND RUN SCRIPTS.
9. MUST INCLUDE README WITH STEP-BY-STEP RUN GUIDE.

=====================================================
TECH STACK (LOCKED)
=====================================================
Backend:

- Java 25 (LTS)
- Spring Boot 3
- Spring Security (JWT)
- Spring Data JPA
- MySQL 8
- Flyway
- MapStruct
- Lombok
- Springdoc OpenAPI (Swagger)
- Testcontainers (integration tests)

Frontend:

- Angular 17 (Standalone Components)
- Tailwind CSS
- Angular Signals for POS state
- Mobile-first / Tablet-first POS layout
- Offline queue using localStorage

Infra:

- Docker Compose
- MySQL
- Backend container
- Frontend container
- Nginx optional (document both dev & prod)
- Bash scripts for dev

=====================================================
SYSTEM MODULES (MVP MUST BE FULLY IMPLEMENTED)
=====================================================

A) AUTH & SECURITY

- Users, Roles, RBAC
- JWT login
- Device / terminal binding (terminalId optional)
- Login audit logs

Tables:

- users, roles, user_roles, devices, login_audit_logs

APIs:

- POST /api/auth/login
- GET /api/users
- POST /api/users
- PUT /api/users/{id}/status

---

B) BUSINESS SETTINGS

- Business profile (name, logo, address, phone)
- Currency (KHR / USD)
- Invoice & receipt config
- Language default

Tables:

- business_settings, system_settings, invoice_settings

APIs:

- GET /api/settings
- PUT /api/settings/business
- PUT /api/settings/invoice

---

C) PRODUCTS & CATEGORIES

- Categories
- Products (SKU, barcode, name_km, name_en, price, cost)
- Product images
- Search + paging

Tables:

- categories, products, product_images

APIs:

- GET /api/categories
- POST /api/categories
- GET /api/products
- POST /api/products
- PUT /api/products/{id}

---

D) INVENTORY

- Stock per product
- Stock movements (IN, OUT, ADJUST, SALE)
- FIFO costing
- Prevent negative stock (override for Manager/Owner)

Tables:

- stocks, stock_movements

APIs:

- GET /api/inventory/stocks
- POST /api/inventory/stock-in
- POST /api/inventory/adjust
- GET /api/inventory/movements

---

E) POS SALES (CORE)

- Draft sale
- Add/remove items
- Qty edit
- Line & invoice discount
- Hold / Resume
- Void sale
- Sale states: DRAFT, HOLD, PAID, VOID, REFUNDED

Tables:

- sales, sale_items, sale_discounts

APIs:

- POST /api/pos/sales
- PUT /api/pos/sales/{id}
- PUT /api/pos/sales/{id}/hold
- PUT /api/pos/sales/{id}/resume
- PUT /api/pos/sales/{id}/void

---

F) PAYMENTS

- Cash
- KHQR
- Bank Transfer
- Split payments
- Partial payments
- Refunds (negative payment record)

Tables:

- payments, payment_methods

APIs:

- POST /api/pos/sales/{id}/pay
- POST /api/pos/sales/{id}/refund

---

G) CUSTOMERS

- Individual / Business
- Phone, name
- Credit balance & limit
- Purchase history

Tables:

- customers, customer_credit_accounts

APIs:

- GET /api/customers
- POST /api/customers
- GET /api/customers/{id}/sales

---

H) SHIFTS & CASH CONTROL

- Open shift (opening cash)
- Close shift (cash count)
- Over/short detection
- Approval for variance

Tables:

- shifts, shift_cash_logs

APIs:

- POST /api/shifts/open
- POST /api/shifts/{id}/close
- GET /api/shifts/history

---

I) REPORTS

- Daily sales
- Top products
- Cashier performance
- Inventory valuation
- Export CSV

APIs:

- GET /api/reports/daily-sales
- GET /api/reports/top-products
- GET /api/reports/cashier-performance
- GET /api/reports/inventory-valuation

---

J) AUDIT LOGS

- Track who did what & when
- Before / after JSON

Tables:

- audit_logs

=====================================================
FRONTEND SCREENS (MVP)
=====================================================

1. Login
2. Open Shift
3. POS Main (Tablet layout)
   - Left: categories + product grid
   - Right: cart + totals + Pay button
4. Hold Bills Drawer
5. Payment Modal (split payment)
6. Receipt preview / reprint
7. Customer select / quick add
8. Shift close screen
9. Reports dashboard
10. Products management
11. Inventory dashboard
12. Settings
13. Users & roles

UI RULES:

- One-tap add to cart
- Cart always visible
- Pay button bottom-right
- Touch-friendly
- Khmer font friendly (Noto Sans Khmer)
- Works at 1366x768 and tablets

=====================================================
DATABASE & MIGRATIONS
=====================================================

- Flyway SQL migrations
- InnoDB
- utf8mb4
- DECIMAL(18,2) for money
- FK + indexes
- Seed data included

=====================================================
DELIVERABLES (MANDATORY)
=====================================================
Monorepo structure:
/
├ backend-spring-boot/
├── admin-panel-angular/
├ docker/
├ scripts/
├ docker-compose.yml
├ README.md
├ docs/
│ ├ SA_PACK.md
│ ├ API.md
│ ├ DB_ERD.md
├ postman/
│ └ KAKNNEA_POS.postman_collection.json

Scripts:

- scripts/dev-up.sh
- scripts/dev-down.sh
- scripts/reset-db.sh
- scripts/db-backup.sh

=====================================================
SEED USERS (CREATE AUTOMATICALLY)
=====================================================
owner@kaknnea.local / Password123!
manager@kaknnea.local / Password123!
cashier@kaknnea.local / Password123!
accountant@kaknnea.local / Password123!

=====================================================
FINAL OUTPUT
=====================================================

1. Generate ALL files with FULL CONTENT.
2. No TODOs for MVP features.
3. Ensure build passes.
4. At the end, PRINT EXACT RUN STEPS:
   - docker compose up
   - backend URL
   - frontend URL
   - swagger URL
   - demo flow (open shift → sell → pay → close shift)

START NOW.
DO NOT ASK ME ANY QUESTIONS.
