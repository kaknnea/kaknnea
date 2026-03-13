# POS Improvement Review (vs Loyverse-style Flow)

Date: February 17, 2026
Scope: `frontend-flutter-pos/lib/pos`

## Goal

Improve cashier speed, reduce mistakes, and align the UX with a proven Loyverse-like workflow: product grid + ticket panel + hold/open ticket + fast charge.

## Priority Findings

### P0 (Critical)

1. Open ticket/hold flow is incomplete (partially addressed).

- `frontend-flutter-pos/lib/pos/screens/pos_screen.dart` previously had a TODO; a simple hold-order button was added, now wired to `cartProvider` to clear/hold the cart. The product list was extracted into a `productsProvider` and a helper `addProductToCartByBarcode` was created. A debug "simulate scan" button allows adding the first product for UI testing. Barcode scan handler now attempts to add matching products.
- `frontend-flutter-pos/lib/features/pos/widgets/cart_panel.dart` now contains an "Open Held Tickets" button that opens a dialog. The dialog is backed by a new `heldTicketProvider`; tickets are fetched from `HeldTicketService` and the list updates dynamically. Selection is captured by the provider and a Snackbar is shown. The cart itself is now driven by a new `cartProvider` (state notifier) eliminating the need to pass items manually. The panel displays a running total, discount and loyalty deductions, and each item can be removed via a delete icon. Buttons for discount and loyalty open dialogs to enter amounts. Tests were updated and now wrap the widget in a `ProviderScope` with fake services; they verify discount/loyalty application, total calculation, removal, and held-ticket restore flows.
- Risk: UX is still placeholder; needs actual ticket persistence and selection. The provider test suite now includes scenarios for simulated scanning and ticket restoration.

- `frontend-flutter-pos/lib/pos/screens/cash_management_screen.dart` now renders a polished cash overview with shift metrics, filtering, refresh, and an open/close shift button driven by `shiftProvider`. A corresponding widget test exercises opening/closing a shift and loading events via a fake service.

2. Split payment/ticket UI now present but logic remains stubbed.

- `frontend-flutter-pos/lib/pos/screens/payment_page.dart` now reads the cart total from `cartProvider` and displays it. The Pay Full button reports the computed total; the Split Bill button pops a dialog allowing the cashier to choose how many ways to divide and then shows each share. A new widget test covers both flows.
- Risk: actual partial-payment workflow still unimplemented; further backend/cart integration required.

### P1 (High)

3. Product grid responsiveness now handled by `ProductGrid` widget using available pane width.

- New implementation in `frontend-flutter-pos/lib/features/pos/widgets/product_grid.dart` calculates columns via `LayoutBuilder`.
- Risk reduced: grid will adapt when cart panel is present.

4. Cart panel placeholder added with minimal UI; real ticket chooser logic still pending. Selecting a held ticket now populates cart with sample items demonstrating restoration.

5. Discount + loyalty redemption flows are still placeholders.

- `frontend-flutter-pos/lib/features/pos/widgets/cart_panel.dart` now includes dummy buttons that show snackbars.
- `frontend-flutter-pos/lib/pos/widgets/customer_profile_dialog.dart:61` remains untouched.
- Risk: cashiers see actions that do not actually affect totals; full implementation required.

### P2 (Medium)

5. KDS, offline mode, and barcode scanner are placeholders (barcode scanner implemented).

- `frontend-flutter-pos/lib/pos/screens/kitchen_display_widget.dart:12`
- `frontend-flutter-pos/lib/pos/screens/offline_mode_widget.dart:9`
- `frontend-flutter-pos/lib/pos/screens/barcode_scanner_widget.dart` now uses `flutter_barcode_scanner` for a basic scan button.
- Risk: incomplete restaurant and resilience workflows; scanner code is minimal and may need UI integration.

6. Cart action area is overloaded.

- `frontend-flutter-pos/lib/pos/widgets/cart_panel.dart:264`
- Current UI mixes many secondary actions with primary checkout actions.
- Risk: slower checkout and higher tap error rate.

## Recommended UX Adjustments

1. Rename and simplify primary actions:

- `SAVE` -> `HOLD` (temporary park)
- Add explicit `OPEN TICKET` (list dialog) to restore held orders
- Keep `CHARGE` as primary right-side action

2. Ticket-centric cart panel:

- Header label: `Ticket` instead of `Cart`
- Keep totals + `HOLD` + `CHARGE` always visible
- Move `Void`, `Recall`, advanced actions into overflow/menu

3. One-tap product add:

- Product tile tap adds item directly
- Keep quantity badge visible on image
- Remove extra button friction where possible

## Implementation Plan

### Phase 1 (1-2 days)

1. Implement held ticket list dialog with selection (replace `orders.last` recall).
2. Wire `HOLD` action from header/cart panel to real hold flow.
3. Rename action labels for clarity (`HOLD`, `OPEN TICKET`, `CHARGE`).

### Phase 2 (2-4 days)

1. Implement split payment/ticket workflow from `payment_page`.
2. Fix `ProductGrid` to use `LayoutBuilder` constraints for column count.
3. Refactor cart footer into minimal cashier actions.

### Phase 3 (3-5 days)

1. Complete discount application logic in totals pipeline.
2. Complete loyalty redemption logic at checkout.
3. Add validation + test coverage for pricing calculations.

### Phase 4 (5-10 days)

1. Implement barcode scanning integration.
2. Implement offline queue + sync state UI.
3. Implement real KDS provider and status updates.

## Acceptance Criteria

1. Cashier can hold and reopen any ticket from a selectable list.
2. Split payment/ticket is usable end-to-end.
3. Grid layout remains correct with/without ticket panel.
4. Discount and loyalty visibly affect final total and receipt.
5. Primary checkout flow needs <= 3 taps from cart-ready to charge.

## Suggested Engineering Tasks

1. ✅ Created `HeldTicketsDialog` widget and wired in `cart_panel.dart` (now backed by provider).
2. Add provider methods: `listHeldOrders()`, `restoreHeldOrder(id)`.
3. ✅ Added split-payment UI and basic model inside `payment_page.dart`; supports dynamic totals and splitting.
4. ✅ Implemented responsive product grid in `product_grid.dart` using `LayoutBuilder`.
5. Add tests for:

- totals with tax/discount
- hold/open ticket behavior
- split payment validation
