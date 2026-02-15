# Prompt 4

You are a senior Java Spring Boot engineer and POS system architect.

Your task is to GENERATE REAL, COMPILABLE SERVICE LAYER CODE
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
ASSUME JPA entities already exist and match Flyway schema.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend stack:

- Java 21
- Spring Boot 3.x
- Spring Data JPA
- MySQL 8
- Flyway
- JWT Security (already planned)

Architecture:
Controller → Service → Domain → Repository

IMPORTANT:

- ALL money logic must live in the Service layer
- Frontend is NEVER trusted
- Backend is the single source of truth

==================================================
GLOBAL RULES
==================================================

- Use @Service
- Use @Transactional on ALL money-changing methods
- Use BigDecimal (never double)
- Validate ALL inputs
- Throw RuntimeException for business rule violations
- No println / logging
- No TODOs
- No placeholders
- Code must compile

==================================================
SERVICES TO GENERATE
==================================================

Generate the following services:

1. AuthService
2. ShiftService
3. ProductCatalogService
4. OrderService
5. PaymentService
6. CreditService
7. InventoryService (basic)
8. ReportService (read-only)

==================================================
DETAILED SERVICE RESPONSIBILITIES
==================================================

---

1. AuthService

---

- authenticateByPin(username, pin)
- validateRole(user, role)
- return authenticated User

---

2. ShiftService

---

- openShift(storeId, cashierId, openingCash)
- closeShift(shiftId, countedCash)
  Rules:
- Only one OPEN shift per store
- Cannot close shift if unpaid orders exist
- Calculate expected_cash and difference

---

3. ProductCatalogService

---

- listActiveCategories()
- listProductsByCategory(categoryId)
- getProductWithVariantsAndModifiers(productId)

(Read-only, no @Transactional required)

---

4. OrderService

---

- createOrder(storeId, shiftId, cashierId, orderType)
- addItem(orderId, productId, variantId, qty, modifiers)
- removeItem(orderItemId)
- recalculateTotals(orderId)
- voidOrder(orderId, approvedBy)

Rules:

- Orders start UNPAID
- Totals are always recalculated server-side
- Void requires manager approval

---

5. PaymentService

---

- payByCash(orderId, amount)
- payByKHQR(orderId, amount, referenceNo)
- payByCard(orderId, amount, referenceNo)

Rules:

- Order must be UNPAID
- Payment amount must equal order total
- Create Payment record
- Update order payment_status to PAID
- Add CASH movement for cash payments

---

6. CreditService

---

- sellOnCredit(orderId, customerId)
- payCredit(customerId, amount, method, referenceNo)

Rules:

- Customer credit_limit enforced
- Credit ledger is append-only
- DEBIT on credit sale
- CREDIT on repayment
- Orders marked PAID after credit sale

---

7. InventoryService (basic)

---

- recordStockIn(itemId, qty)
- recordStockOut(itemId, qty, reason)

Rules:

- OUT cannot exceed available stock
- Always create stock_movements

---

8. ReportService

---

- getDailySales(storeId, date)
- getShiftSummary(shiftId)
- getTopProducts(storeId, date)

(Read-only, no transactions)

==================================================
TRANSACTION RULES
==================================================

- One service method = one transaction
- If ANY step fails → rollback everything
- Never partially save money data

==================================================
OUTPUT FORMAT
==================================================

- Output one Service class per code block
- Use constructor injection
- Use repository interfaces (assume they exist)
- No controller code
- No DTOs

START IMMEDIATELY.
