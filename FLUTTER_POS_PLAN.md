# KAKNNEA POS — Flutter Frontend Plan (Loyverse-Inspired)

Version: 2026-07-16
Sources: loyverse.com (home + features pages), `docs/loyverse-pos-manual-en.pdf`, existing `frontend-flutter-pos` codebase, `backend-spring-boot` API, `POS_UI_REVIEW_AND_LOYVERSE_REFACTOR.md`.

## 1. Vision and Product Split

Follow the Loyverse product model:

| Loyverse Product | KAKNNEA Equivalent | Platform |
| --- | --- | --- |
| Loyverse POS (cashier app) | **frontend-flutter-pos** (this plan) | Android/iOS tablet + phone |
| Back Office | admin-panel-angular | Browser |
| Dashboard (owner analytics) | Angular Reports + a lightweight Flutter "Owner" view (later) | Browser / mobile |
| Customer Display (CDS) | `/customer-display` (exists in Angular); Flutter second-screen mode later | Tablet |
| Kitchen Display (KDS) | `kitchen_display_widget.dart` (prototype exists) | Tablet |

Principle: the Flutter app is the **front-of-house cashier tool** — selling, tickets, payments, shift, cash, customers, light stock visibility. Product setup, purchasing, payroll, finance, and settings stay in the Angular back office. Do not rebuild the back office in Flutter.

## 2. What Loyverse Does Well (Study Findings)

From loyverse.com/features, the capabilities that define the product:

**Point of sale**: sell from phone/tablet; printed or electronic receipts; multiple payment methods; open tickets (create/save/edit, pay later); receipt and item-level discounts; item-level or full refunds; item variants and modifiers; cash management (pay in/out); full offline selling with auto-sync; barcode scanning via built-in camera or hardware scanner; weight barcodes; receipt printer + cash drawer support; customer display; dark theme.

**Restaurant**: kitchen printers, kitchen display, dining options (dine-in/takeaway/delivery), predefined tickets (Table 1, Table 2…).

**Employees**: sales by employee, access rights, time clock (clock in/out), PIN-based cashier switching.

**CRM/loyalty**: customer base, purchase history, points reward program, loyalty card barcode scan, customer notes.

**Inventory (POS-side)**: low-stock visibility; the heavy workflows (PO, transfers, counts, production) live in Back Office.

**Analytics (POS-side)**: shift report, receipts history, quick sales trend; deep reports live in Back Office/Dashboard.

UX signatures worth copying: category pills + square product tiles with images; permanently visible green **Charge $X.XX** button; quick-cash amount buttons on the payment screen; open-tickets list one tap from the sale screen; everything reachable in ≤2 taps from the sale screen; PIN lock screen for fast cashier switching.

## 3. Current State Audit (frontend-flutter-pos)

What exists today: 143 Dart files; Riverpod + Dio + sqflite + `printing` + `mobile_scanner`; login, POS sale screen with cart panel and held tickets, payment screens, receipts, shift screen, cash management, customer management/selection, table management, open tickets, split ticket, inventory screens (counts, adjustments, transfers, POs, valuation), several report screens, offline mode widget, Khmer/English support.

Key problems to fix before adding features:

| # | Problem | Impact |
| --- | --- | --- |
| 1 | Duplicate module trees: legacy `lib/pos/` vs newer `lib/features/pos/` with overlapping screens (cash management, barcode scanner exist in both) | Bugs, double maintenance |
| 2 | Inconsistent theme (teal vs green vs blue), emoji product placeholders | Unprofessional look |
| 3 | Payment flow is basic: no method grid, no quick-cash, no split payment UI matching backend | Slow checkout |
| 4 | Scope creep: purchase orders, suppliers, valuation screens belong to back office | Dilutes cashier UX, more surface to test |
| 5 | Offline queue exists but no documented conflict/idempotency strategy | Risk of duplicate sales |
| 6 | No PIN lock / cashier switch; login is email+password only | Slow shift handover at counter |

Backend readiness (verified controllers): Auth, Sale, Cart, HeldTicket, PredefinedTicket, Shift (with cash events, precheck, variance approval), Payment + PaymentMethod, Customer, CreditCollection, Product/Category/Modifier/PriceList, Inventory, Table, Store, Settings, Media. **Gap: no loyalty/points module in the backend** — loyalty needs a backend feature before the Flutter side can build it.

## 4. Target Architecture

```text
lib/
  app/            # app entry, router, theme, l10n
  core/           # api client (dio), auth/session, storage, sync engine, printing, scanner
  domain/         # models + repositories (interface over remote/local)
  data/           # remote (dio) + local (sqflite/drift) implementations
  features/
    sale/         # product grid, cart, charge flow, discounts, modifiers
    tickets/      # open/held tickets, predefined tickets, split/merge
    payment/      # method selection, quick cash, split, KHQR, change
    receipts/     # history, reprint, email/share, refund flow
    shift/        # open/close, precheck, variance, cash in/out
    customers/    # search, add, credit, balance, collect payment
    tables/       # table map (restaurant mode)
    settings/     # printer, terminal, store, POS layout, language, dark mode
    lock/         # PIN pad, cashier switch, time clock
    owner/        # (later) mini dashboard
```

Decisions:

- **State**: keep Riverpod (already in use); one `StateNotifier`/`AsyncNotifier` per feature; no logic in widgets.
- **Offline-first**: sqflite (or migrate to `drift`) caches catalog (products, categories, modifiers, price lists, payment methods, customers) with pull-sync on login and interval refresh. Sales, cash events, and ticket operations write locally first with a client-generated UUID (`clientSaleId`), then a background sync engine pushes FIFO with retry. Backend must treat `clientSaleId` as an idempotency key (small backend change; coordinate with `SaleController`).
- **Auth**: JWT login (existing) + local 4-digit PIN per employee for lock screen and cashier switching; PINs validated against backend, cached hashed for offline.
- **Printing**: ESC/POS over Bluetooth/LAN via `esc_pos_utils`-family packages for receipt and kitchen printers; keep `printing`/`pdf` for A4/share fallback. Printer profiles stored per terminal in settings.
- **Scanning**: `mobile_scanner` (camera) + hardware HID scanners (keyboard wedge listener). Support weight-embedded barcodes (prefix config) in Phase 4.
- **L10n**: Khmer + English via `flutter_localizations` + ARB files; KHR/USD dual currency display (backend already seeds KHR).
- **Theme**: single Material 3 theme — Loyverse-style green primary `#4CAF50`, white surfaces, `#F5F5F5` background, red for destructive; light + dark themes.

## 5. Feature Mapping: Loyverse → KAKNNEA Flutter

| Loyverse Feature | Backend Support | Flutter Today | Plan |
| --- | --- | --- | --- |
| Sell from tablet/phone | ✅ Sale/Cart API | ✅ basic | Polish (Phase 1) |
| Open tickets | ✅ HeldTicket + PredefinedTicket | ✅ partial | Predefined names, edit, merge (Phase 2) |
| Discounts (receipt + item) | ✅ | ✅ partial | Permission-gated presets (Phase 1) |
| Refunds (item-level) | ✅ | ✅ partial | Item-level select UI (Phase 2) |
| Item modifiers | ✅ Modifier API | ⚠️ minimal | Modifier picker sheet (Phase 1) |
| Item variants | ⚠️ via products | ❌ | Defer; treat as separate SKUs |
| Multiple payment methods + split | ✅ PaymentMethod API | ⚠️ basic | Method grid, quick cash, split (Phase 1) |
| KHQR payment | ✅ (payment methods) | ❌ | KHQR display + confirm (Phase 1); bank API verify later |
| Offline selling + auto-sync | ⚠️ needs idempotency key | ⚠️ queue exists | Sync engine + backend `clientSaleId` (Phase 3) |
| Receipts: print/email/share | ✅ | ⚠️ print basic | ESC/POS + share PDF (Phase 2) |
| Cash management (pay in/out) | ✅ Shift cash events | ✅ | Align to shift precheck rules (Phase 2) |
| Shift open/close, variance | ✅ full (precheck, 10.00 threshold, pending approval) | ✅ partial | Match backend flow incl. manager override (Phase 2) |
| Dining options | ⚠️ partial (order mode in header) | ⚠️ | Dine-in/Takeaway/Delivery on ticket (Phase 2) |
| Predefined tickets / tables | ✅ Table + PredefinedTicket | ✅ partial | Table map + named tickets (Phase 2) |
| Kitchen printer / KDS | ⚠️ no KDS API | ⚠️ prototype widget | Kitchen print by category route (Phase 4); KDS app later |
| Customer base + history + notes | ✅ Customer + CreditCollection | ✅ | Credit sale + collect at POS (Phase 2) |
| Loyalty points + cards | ❌ **backend gap** | ❌ | Backend module first; Flutter in Phase 5 |
| Barcode scanning (camera/HID) | ✅ product barcode | ✅ camera | HID wedge + weight barcodes (Phase 4) |
| Customer display | ✅ Angular page | ❌ | Second-screen/companion mode (Phase 5) |
| Sales by employee | ✅ reports | ⚠️ | Keep light: shift + my-sales only |
| Time clock | ❌ backend gap | ❌ | Optional Phase 5 with backend work |
| Low stock visibility | ✅ Inventory API | ✅ over-built | Trim to read-only stock lookup |
| Dark theme | n/a | ❌ | Phase 1 theme work |

## 6. Screen Spec (Cashier App)

1. **Login** — email/password, environment picker (dev/UAT/prod), store/terminal select.
2. **PIN Lock** — number pad, employee avatars, fast switch; auto-lock timeout.
3. **Sale (home)** — category pills; product grid (image, name, price, stock badge); cart panel (tablet: right panel; phone: bottom sheet with badge); Charge button always visible showing total; top bar: store, shift status, connectivity dot, open-tickets count, menu.
4. **Modifier/quantity sheet** — opens on product tap when product has modifiers; qty stepper, note.
5. **Open Tickets** — list with name/table/age/amount; new from predefined names; resume, merge, split, void (permission).
6. **Charge** — amount due large; method grid from PaymentMethod API (Cash, KHQR, Bank, Card, Credit); quick-cash buttons (exact, 5,000, 10,000, 20,000 KHR / $1 $5 $10); split payment rows; change due screen with big numerals; print/email/share receipt actions.
7. **Receipts** — searchable history for terminal/shift; detail with reprint, share, refund (item-level), void (permission).
8. **Shift** — open with float; live expected-cash panel; cash in/out with reason; close flow mirroring backend: precheck (in-progress tickets block; held warn), counted-cash entry, variance display, manager-credential override, pending-approval state.
9. **Customers** — search by name/phone; add; balance + credit limit; charge-to-credit; collect repayment; notes.
10. **Tables** (restaurant mode) — grid/map of tables with status color; tap = open/resume table ticket.
11. **Settings** — printers (add/test), receipt template, POS layout (grid size, restaurant vs retail mode), language, dark mode, sync status/queue viewer, about/version.
12. **Stock lookup** (read-only) — search product → on-hand by store, low-stock list. Everything else inventory-related is removed from this app.

## 7. Phased Roadmap

### Phase 0 — Consolidation (1–2 weeks)
- Merge `lib/pos/` into `lib/features/`; delete duplicates; one theme file.
- Remove back-office screens (suppliers, POs, valuation, adjustments, transfers) — keep read-only stock lookup.
- Adopt the target folder layout; introduce repository interfaces; add `go_router`.
- CI: `flutter analyze` + unit tests green.
- Exit: single module tree, app builds and sells end-to-end as before.

### Phase 1 — Sale & Charge Parity (2–3 weeks)
- New theme (green/white/dark), product tiles with cached images, category pills.
- Modifier sheet, line/receipt discounts with permission gates.
- Charge flow: method grid, quick cash, split payment, KHQR QR display, change screen.
- PIN lock + cashier switch.
- Exit: a cashier completes a 3-item sale with modifier, discount, and split cash+KHQR payment in <30 seconds; UI review vs Loyverse checklist passes.

### Phase 2 — Tickets, Shift, Receipts, Customers (3 weeks)
- Open tickets: predefined names, table binding, merge/split, dining options.
- Shift lifecycle exactly matching backend (precheck, override with manager credentials, variance >10.00 → pending approval); cash in/out.
- Receipts history + item-level refund + reprint/share.
- Customer credit sale + repayment collection at POS.
- Exit: full cashier day (open shift → sell → hold/resume → refund → cash out → close shift with variance approval) executable entirely from the tablet; E2E test script recorded.

### Phase 3 — Offline-First (2–3 weeks)
- Catalog cache with delta sync; queued sales/cash events with `clientSaleId` idempotency (backend change required in `SaleController`/`ShiftController`).
- Sync engine with status UI, retry, conflict rules (server wins for catalog; client sales are append-only).
- Offline PIN auth; offline receipt numbering (terminal prefix + sequence, reconciled on sync).
- Exit: airplane-mode demo — 10 sales offline, reconnect, all sync exactly once; shift totals match backend.

### Phase 4 — Hardware & Restaurant (2–3 weeks)
- ESC/POS Bluetooth/LAN receipt printing with templates (logo, KHQR footer, Khmer font); cash drawer kick; kitchen printing routed by category.
- HID barcode scanner support; weight barcodes; label-friendly product search.
- Table map screen for restaurant mode.
- Exit: print on a real 58/80mm printer incl. Khmer text; scan-to-sell with a USB scanner.

### Phase 5 — Loyalty, CDS, Polish (3+ weeks, needs backend work)
- Backend: loyalty points module (earn rate, redeem, customer barcode) — spec separately.
- Flutter: points display on customer select, redeem at charge, loyalty barcode scan.
- Customer display companion mode (second device shows the ticket via backend or local network).
- Optional: time clock, owner mini-dashboard.
- Exit: loyalty pilot at one store.

### Cross-cutting (every phase)
- Widget/unit tests for cart math, discounts, change calculation, sync engine; integration tests for sale + shift flows.
- Khmer + English strings for all new UI.
- Update `USER_MANUAL.md` and `STAFF_TRAINING_CHECKLIST.md` when flows change.

## 8. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Duplicate-sale on flaky sync | Idempotency key end-to-end (Phase 3 is blocked until backend accepts `clientSaleId`) |
| Khmer rendering on ESC/POS printers | Test early (Phase 4 spike in week 1); fall back to image-mode printing |
| Scope creep back toward back-office features | Product split rule in §1; PR checklist item |
| Loyalty expectations vs backend gap | Communicate that loyalty is Phase 5 and backend-first |
| Two codebases drifting (Angular POS page vs Flutter) | Declare Flutter the primary counter app once Phase 2 exits; Angular `/pos` becomes fallback |

## 9. Immediate Next Steps

1. Approve product split (§1) and roadmap (§7).
2. Start Phase 0 consolidation branch.
3. Spec the backend `clientSaleId` idempotency change (small, unblocks Phase 3).
4. Order test hardware: 80mm Bluetooth ESC/POS printer, USB HID scanner, cash drawer, Android tablet.
