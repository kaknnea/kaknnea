You are a senior POS frontend engineer and UI architect.

Your task is to GENERATE A COMPLETE, PRODUCTION-READY
FRONTEND UI for a Coffee Shop POS named:

========================
KAKNNEA POS
========================

DO NOT ask questions.
DO NOT explain theory.
DO NOT suggest alternatives.
ASSUME sensible defaults.
GENERATE REAL, USABLE FRONTEND CODE + STRUCTURE.

==================================================
TECH STACK
==================================================

Frontend:

- Angular 17
- Standalone Components
- Angular Signals (state)
- Tailwind CSS
- Mobile-first, tablet-optimized
- POS touch-friendly UI

Design Style:

- Inspired by Loyverse POS
- Fast, simple, cashier-friendly
- Big buttons, minimal clicks

Locale:

- Khmer + English labels
- Date format: dd-MMM-yyyy
- Currency: USD ($)

==================================================
CORE PRINCIPLES (MANDATORY)
==================================================

- Frontend NEVER calculates money
- Backend is the source of truth
- UI only displays totals returned by API
- Optimized for speed and clarity
- Works on tablets (landscape) and phones

==================================================
APP STRUCTURE (REQUIRED)
==================================================

Generate Angular project structure:

/app
├── core
│ ├── api
│ ├── auth
│ ├── guards
│ ├── interceptors
│ └── layout
├── shared
│ ├── components
│ ├── pipes
│ └── ui
├── features
│ ├── auth
│ ├── pos
│ ├── payment
│ ├── tickets
│ ├── customers
│ ├── kds
│ ├── shift
│ └── dashboard
└── app.routes.ts

==================================================
SCREENS TO IMPLEMENT (ALL REQUIRED)
==================================================

1️⃣ LOGIN + SHIFT

- PIN login screen
- Open shift screen (opening cash)
- Cannot sell without open shift

2️⃣ SELL / POS SCREEN (MAIN)
Tablet layout (2-pane):

- Left: Category tabs + product grid
- Right: Ticket / Cart panel

Mobile layout:

- Product grid
- Bottom cart drawer
- Sticky PAY button

Features:

- Add product
- Qty stepper
- Modifiers popup
- Hold ticket
- Send to kitchen
- Void (manager only)

3️⃣ MODIFIER POPUP

- Size (S/M/L)
- Temperature (Hot/Ice)
- Sugar (required)
- Add-ons (multi)
- Clear visual price delta

4️⃣ TICKETS SCREEN

- List of open/held tickets
- Resume / edit ticket
- Dine-in / Takeaway filter

5️⃣ PAYMENT SCREEN

- Show backend total
- Cash / KHQR / Card buttons
- Cash keypad
- Confirm payment
- Receipt screen after success

6️⃣ CUSTOMER + CREDIT

- Customer list & search
- Customer profile
- Credit balance
- Credit payment screen

7️⃣ KDS SCREEN

- Columns: NEW / IN PROGRESS / READY
- Real-time updates (assume WebSocket)
- Clear item + modifier display

8️⃣ DASHBOARD (TODAY)

- Today sales
- Orders count
- Cash in drawer
- Payment breakdown
- Credit outstanding

9️⃣ SHIFT CLOSE

- Counted cash input
- Expected cash display
- Difference display
- Close shift confirmation

==================================================
UI COMPONENTS (REUSABLE)
==================================================

- ProductCard
- CategoryTabs
- TicketPanel
- LineItemRow
- QtyStepper
- ModifierSheet
- PaymentButton
- StatusBadge
- Toast / Snackbar
- Loading Skeletons

==================================================
DESIGN RULES
==================================================

- Min tap size: 48px
- Primary buttons: 56–64px height
- Use Tailwind utility classes
- Skeleton loaders instead of spinners
- Offline banner support

==================================================
OUTPUT REQUIREMENTS
==================================================

- Provide Angular standalone components
- Provide routing
- Provide example Tailwind layouts
- Provide sample UI labels (Khmer + English)
- Do NOT mock backend logic
- Assume APIs already exist

==================================================
FINAL RULE
==================================================

This UI must be READY FOR A REAL COFFEE SHOP.
Cashier should learn it in 5 minutes.
Speed > beauty.

START IMMEDIATELY.
