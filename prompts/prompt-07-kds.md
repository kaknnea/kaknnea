# Prompt 7

You are a senior Java Spring Boot backend engineer
with experience building real-time POS systems.

Your task is to GENERATE REAL, COMPILABLE CODE
for the KDS (Kitchen Display System) of KAKNNEA POS.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
Assume entities, services, security already exist.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21
- Spring Boot 3.x
- Spring WebSocket OR Server-Sent Events (SSE)
- Spring Security 6
- JWT Authentication
- MySQL 8

Frontend:

- Angular 17 (POS + KDS screens)
- KDS runs on tablet / TV screen

==================================================
KDS GOALS
==================================================

- Barista sees orders in REAL TIME
- No page refresh
- Simple, fast, reliable
- Read-only (KDS never changes money)

==================================================
REAL-TIME STRATEGY
==================================================

Use ONE of the following (choose best practice):

- Server-Sent Events (SSE) preferred
  OR
- WebSocket (STOMP)

Backend pushes updates when:

- New order created
- Order status changes
- Order is voided

==================================================
COMPONENTS TO GENERATE
==================================================

Generate the following:

1. KdsEventPublisher (service)
2. KdsEventPayload (DTO)
3. KdsController (SSE or WebSocket endpoint)
4. KdsEventType enum

==================================================
EVENT TYPES
==================================================

Define enum KdsEventType:

- ORDER_NEW
- ORDER_UPDATED
- ORDER_VOID

==================================================
DATA SENT TO KDS
==================================================

Each event payload must include:

- orderId
- orderNo
- orderType
- createdAt
- status
- items:
  - product name
  - size
  - temperature
  - modifiers
  - qty
- notes

DO NOT include:

- prices
- payments
- customer credit

==================================================
SECURITY RULES
==================================================

- KDS endpoint requires authentication
- Only BARISTA, MANAGER, ADMIN roles allowed
- KDS is read-only

==================================================
INTEGRATION RULES
==================================================

- OrderService must publish events AFTER successful commit
- Use @TransactionalEventListener (AFTER_COMMIT)
- KDS must not break order flow if disconnected

==================================================
ENDPOINTS
==================================================

If SSE:

- GET /api/kds/stream

If WebSocket:

- /ws/kds
- Topic: /topic/kds/orders

==================================================
OUTPUT FORMAT
==================================================

- One class per code block
- Correct packages:
  com.kaknnea.pos.kds
- No comments
- No placeholders
- Code must compile
- Start immediately
