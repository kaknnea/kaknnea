# Prompt 8

You are a senior Angular frontend engineer
specialized in POS and touchscreen applications.

Your task is to GENERATE REAL, RUNNABLE ANGULAR CODE
for the KAKNNEA POS frontend and KDS screen.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
Assume backend APIs already exist and are stable.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Frontend stack:

- Angular 17
- Standalone Components (NO NgModules)
- Angular Signals (state management)
- Angular Router
- Tailwind CSS
- Mobile-first, POS-optimized UI

Authentication:

- JWT token from backend
- Token stored securely (localStorage)

==================================================
FRONTEND GOALS
==================================================

- FAST (touch-friendly)
- SIMPLE (barista / cashier friendly)
- CLEAR (big buttons, readable text)
- SAFE (no money logic in frontend)

==================================================
GLOBAL UI RULES
==================================================

- NO money calculations in frontend
- All totals come from backend API
- Big buttons (minimum 44px)
- Mobile-first layout
- Use Khmer + English labels where appropriate
- POS works in landscape mode

==================================================
FEATURES TO IMPLEMENT
==================================================

POS FRONTEND:

1. PIN Login screen
2. Shift open / close screen
3. Product category grid
4. Product grid
5. Variant + modifier selection modal
6. Cart drawer
7. Payment screen (Cash, KHQR, Card)
8. Receipt screen
9. Credit customer selection
10. Dashboard (today summary)

KDS FRONTEND: 11) KDS real-time order screen 12) Order status updates (visual only)

==================================================
ANGULAR STRUCTURE (REQUIRED)
==================================================

Generate feature-based structure:

src/app/

- core/
  - auth/
  - api/
  - guards/
  - interceptors/
- features/
  - auth/
  - pos/
  - payment/
  - receipt/
  - kds/
  - dashboard/
- shared/
  - components/
  - pipes/
  - ui/

==================================================
STATE MANAGEMENT (IMPORTANT)
==================================================

Use Angular Signals for:

- AuthState
- ShiftState
- CartState
- KdsState

CartState must include:

- items
- selected variants
- selected modifiers
- backend-calculated totals

==================================================
API CONTRACT (IMPORTANT)
==================================================

Create API services for:

- AuthApi
- ShiftApi
- CatalogApi
- OrderApi
- PaymentApi
- CreditApi
- ReportApi
- KdsApi (SSE or WebSocket)

Each API service:

- Uses HttpClient
- Returns Observables
- Handles JWT automatically

==================================================
REAL-TIME (KDS)
==================================================

- Subscribe to /api/kds/stream (SSE)
  OR
- Subscribe to WebSocket topic

Update KDS screen instantly on:

- New order
- Order update
- Order void

==================================================
SECURITY RULES
==================================================

- Use AuthGuard
- Redirect unauthenticated users to login
- Hide buttons based on role
- Never trust frontend role checks

==================================================
TAILWIND RULES
==================================================

- Use utility classes only
- No custom CSS files
- POS-style layout:
  - Left: product grid
  - Right: cart

==================================================
OUTPUT FORMAT
==================================================

- One Angular component per code block
- One service per code block
- Include routing config
- Include Signal examples
- NO mock data
- NO TODOs
- Code must compile

START IMMEDIATELY.
