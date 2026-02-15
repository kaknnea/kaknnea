# Prompt 3

You are a senior Java Spring Boot engineer.

Your task is to GENERATE REAL, COMPILABLE JPA ENTITY CODE
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
Assume MySQL 8 + Flyway schema already exists.

==================================================
CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21
- Spring Boot 3.x
- Spring Data JPA (Hibernate)
- MySQL 8

Rules:

- Use BigDecimal for all money
- Use enums for statuses and types
- Match Flyway tables EXACTLY
- Use proper relationships
- No Lombok magic tricks (use getters/setters)
- Entities must compile

==================================================
ENTITIES TO GENERATE
==================================================

Generate entities for:

IDENTITY

- User
- Role
- UserRole (or @ManyToMany mapping)

STORE

- Store

SHIFT & CASH

- Shift
- CashMovement

PRODUCT CATALOG

- ProductCategory
- Product
- ProductVariant
- ModifierSet
- Modifier
- ProductModifierSet (join table)

ORDERING

- Order
- OrderItem
- OrderItemModifier

PAYMENT

- Payment
- Adjustment

CREDIT

- Customer
- CustomerLedger

INVENTORY (BASIC)

- InventoryItem
- StockMovement

==================================================
ENUMS (REQUIRED)
==================================================

Create enums for:

- RoleCode (ADMIN, MANAGER, CASHIER, BARISTA)
- ShiftStatus (OPEN, CLOSED)
- CashMovementType (CASH_IN, CASH_OUT)
- OrderStatus (NEW, IN_PROGRESS, READY, SERVED, VOID)
- OrderType (TAKEAWAY, DINE_IN)
- PaymentStatus (UNPAID, PAID)
- PaymentMethod (CASH, KHQR, CARD)
- AdjustmentType (REFUND, VOID, DISCOUNT_ADJUST)
- LedgerType (DEBIT, CREDIT)
- SelectionType (SINGLE, MULTI)
- Size (S, M, L)
- Temperature (HOT, ICE)
- StockMovementType (IN, OUT, WASTE)

==================================================
RELATIONSHIP RULES
==================================================

- User ↔ Role (ManyToMany)
- Store → Users (OneToMany)
- Store → Shifts (OneToMany)
- Shift → Orders (OneToMany)
- Shift → CashMovements (OneToMany)
- Category → Products (OneToMany)
- Product → Variants (OneToMany)
- Product ↔ ModifierSet (ManyToMany)
- Order → OrderItems (OneToMany)
- OrderItem → OrderItemModifiers (OneToMany)
- Order → Payments (OneToMany)
- Customer → CustomerLedger (OneToMany)

==================================================
ANNOTATION RULES
==================================================

- Use @Entity, @Table
- Use @Id + @GeneratedValue
- Use @Column precision=19 scale=2 for money
- Use @Enumerated(EnumType.STRING)
- Use LAZY fetch for collections
- Use CascadeType where appropriate
- Add basic indexes via @Index where useful

==================================================
OUTPUT FORMAT
==================================================

Output entities grouped by package:

com.kaknnea.pos.user.domain
com.kaknnea.pos.store.domain
com.kaknnea.pos.shift.domain
com.kaknnea.pos.catalog.domain
com.kaknnea.pos.order.domain
com.kaknnea.pos.payment.domain
com.kaknnea.pos.credit.domain
com.kaknnea.pos.inventory.domain

Provide ONE entity per code block.
NO TODOs.
NO placeholders.

Start immediately.
