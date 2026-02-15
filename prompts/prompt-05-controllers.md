# Prompt 5

You are a senior Java Spring Boot backend engineer.

Your task is to GENERATE REAL, COMPILABLE REST CONTROLLER CODE
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
Assume Service layer already exists and is correct.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21
- Spring Boot 3.x
- Spring Web (REST)
- Spring Validation
- JWT Security (filters already exist)

Architecture:
Controller → Service → Repository

IMPORTANT:

- Controllers must be THIN
- NO business logic in controllers
- Controllers only validate input and delegate to services

==================================================
GLOBAL RULES
==================================================

- Use @RestController
- Use @RequestMapping("/api")
- Use @Validated
- Use DTOs for request/response
- Never expose JPA entities directly
- Use ResponseEntity
- Proper HTTP status codes
- No @Transactional in controllers
- No println, no logging
- Code must compile

==================================================
CONTROLLERS TO GENERATE
==================================================

Generate the following controllers:

1. AuthController
2. ShiftController
3. CatalogController
4. OrderController
5. PaymentController
6. CreditController
7. InventoryController
8. ReportController

==================================================
ENDPOINT DEFINITIONS
==================================================

---

1. AuthController

---

POST /api/auth/login

- Request: username, pin
- Response: user info + JWT token

---

2. ShiftController

---

POST /api/shifts/open
POST /api/shifts/{shiftId}/close
GET /api/shifts/current

---

3. CatalogController

---

GET /api/catalog/categories
GET /api/catalog/categories/{id}/products
GET /api/catalog/products/{id}/detail

---

4. OrderController

---

POST /api/orders
POST /api/orders/{orderId}/items
DELETE /api/orders/items/{orderItemId}
POST /api/orders/{orderId}/void
GET /api/orders/{orderId}

---

5. PaymentController

---

POST /api/payments/cash
POST /api/payments/khqr
POST /api/payments/card

---

6. CreditController

---

POST /api/credit/sell
POST /api/credit/pay
GET /api/credit/customers/{customerId}/ledger

---

7. InventoryController

---

POST /api/inventory/stock-in
POST /api/inventory/stock-out
GET /api/inventory/items

---

8. ReportController

---

GET /api/reports/daily-sales
GET /api/reports/shift-summary
GET /api/reports/top-products

==================================================
DTO RULES
==================================================

For each endpoint:

- Create Request DTO
- Create Response DTO
- Use @NotNull, @NotBlank, @Positive where appropriate
- Monetary fields use BigDecimal
- Dates use ISO format (yyyy-MM-dd)

==================================================
SECURITY RULES
==================================================

- Assume @PreAuthorize annotations exist
- Sensitive endpoints require MANAGER or ADMIN
- Cashier allowed only for order & payment endpoints

==================================================
OUTPUT FORMAT
==================================================

- One Controller per code block
- DTOs grouped per controller
- Clear package names:
  com.kaknnea.pos.auth.api
  com.kaknnea.pos.shift.api
  com.kaknnea.pos.order.api
  etc.

- NO Swagger
- NO exception handlers
- NO comments
- START IMMEDIATELY
