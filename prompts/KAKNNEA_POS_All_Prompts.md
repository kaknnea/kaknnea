# KAKNNEA POS – COMPLETE PROMPT SET (END-TO-END)

This document contains **ALL prompts (1–10)** required to generate a **production‑ready Coffee Shop POS system**
using **Java Spring Boot + Angular**, step by step.

Use **one prompt per AI chat** for best results.

---

## PROMPT 1 – SYSTEM ARCHITECTURE & PROJECT STRUCTURE

[Prompt 1 text intentionally summarized – already confirmed in system]
Purpose:
- Define backend & frontend architecture
- Clean Architecture
- Technology stack alignment

---

## PROMPT 2 – FLYWAY SQL MIGRATIONS + SEED DATA

```text
You are a senior database engineer and Spring Boot architect.

Your task is to GENERATE REAL, PRODUCTION-READY
Flyway SQL migration files for the Coffee Shop POS system:

System: KAKNNEA POS

Rules:
- MySQL 8
- utf8mb4
- DECIMAL(19,2) for money
- Foreign keys everywhere
- Payments immutable
- Credit ledger append-only

Generate:
V1__create_stores.sql
V2__create_users_roles.sql
V3__create_shifts_cash_movements.sql
V4__create_products_modifiers.sql
V5__create_orders_order_items.sql
V6__create_payments_adjustments.sql
V7__create_credit_ledger.sql
V8__create_inventory_basic.sql
V9__seed_demo_data.sql

Output SQL only. Start immediately.
```

---

## PROMPT 3 – JPA ENTITIES

```text
You are a senior Java Spring Boot engineer.

Generate REAL, COMPILABLE JPA ENTITIES
matching Flyway schema exactly.

Rules:
- Java 21
- Spring Boot 3
- BigDecimal for money
- Enums for status/type
- LAZY relationships
- No Lombok tricks

Generate entities for:
User, Role, Store, Shift, CashMovement,
ProductCategory, Product, ProductVariant,
ModifierSet, Modifier,
Order, OrderItem, OrderItemModifier,
Payment, Adjustment,
Customer, CustomerLedger,
InventoryItem, StockMovement

Output code only. Start immediately.
```

---

## PROMPT 4 – SERVICE LAYER (@Transactional)

```text
You are a senior Java Spring Boot engineer.

Generate SERVICE LAYER code only.

Rules:
- @Service
- @Transactional on money logic
- Backend is single source of truth
- One transaction per method

Services:
AuthService
ShiftService
ProductCatalogService
OrderService
PaymentService
CreditService
InventoryService
ReportService

No controllers. No DTOs. Code only.
```

---

## PROMPT 5 – CONTROLLERS + REST APIs

```text
You are a senior Spring Boot backend engineer.

Generate REST CONTROLLERS + DTOs.

Rules:
- Controllers are thin
- No business logic
- Use DTOs
- Proper HTTP status codes

Controllers:
AuthController
ShiftController
CatalogController
OrderController
PaymentController
CreditController
InventoryController
ReportController

Code only. Start immediately.
```

---

## PROMPT 6 – JWT SECURITY + RBAC

```text
You are a Spring Security architect.

Generate JWT + RBAC security code.

Rules:
- Spring Security 6
- Stateless JWT
- PIN login
- Roles: ADMIN, MANAGER, CASHIER, BARISTA
- 8h token expiry

Generate:
SecurityConfig
JwtTokenProvider
JwtAuthenticationFilter
UserDetailsService
AccessDeniedHandler
AuthEntryPoint

Code only.
```

---

## PROMPT 7 – KDS REAL-TIME (SSE / WEBSOCKET)

```text
You are a backend engineer building a KDS system.

Generate real-time KDS backend.

Rules:
- SSE preferred
- @TransactionalEventListener(AFTER_COMMIT)
- Read-only KDS
- No money data sent

Generate:
KdsEventPublisher
KdsEventPayload
KdsController
KdsEventType enum

Endpoint:
GET /api/kds/stream

Code only.
```

---

## PROMPT 8 – ANGULAR POS + KDS FRONTEND

```text
You are a senior Angular engineer.

Generate Angular 17 POS frontend.

Rules:
- Standalone components
- Angular Signals
- Tailwind CSS
- Mobile-first POS UI
- No money logic in frontend

Features:
Login
Shift
POS screen
Cart
Payment
Receipt
Dashboard
KDS screen

Generate components, services, routing.
Code only.
```

---

## PROMPT 9 – DOCKER COMPOSE + NGINX

```text
You are a DevOps engineer.

Generate Docker deployment.

Services:
- MySQL 8
- Spring Boot backend
- Angular frontend
- Nginx reverse proxy

Generate:
docker-compose.yml
Dockerfiles
nginx.conf
.env.example
backup.sh
restore.sh

One file per block.
```

---

## PROMPT 10 – PRODUCTION HARDENING CHECKLIST

```text
You are a production architect.

Generate PRINTABLE checklists for:

- Security
- Database safety
- Money integrity
- Performance
- Backups
- Monitoring
- POS operations
- Deployment
- Incident response
- Go-live

Checklist only. No explanations.
```

---

## END

This prompt set is sufficient to build a **real, auditable, production-ready POS system**.

© KAKNNEA POS
