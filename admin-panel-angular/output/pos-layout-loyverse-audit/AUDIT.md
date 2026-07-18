# POS Layout Review Against Loyverse

Date: 2026-06-11

Reference: https://loyverse.com/ and https://loyverse.com/download-loyverse

## Captured Steps

1. POS shell, desktop viewport
   - Screenshot: `01-pos-shell-desktop.png`
   - Health: usable shell, but product grid could not load because the backend API was unavailable.

2. POS layout settings, desktop viewport
   - Screenshot: `02-pos-layout-settings-desktop.png`
   - Health: strong configuration coverage, but the settings screen is visually dense and overexposes implementation controls.

## Loyverse Fit

The product direction is close. Loyverse emphasizes a tablet/smartphone POS, fast order processing, customizable sales screens, discounts/refunds, saved/editable orders, cash movement tracking, barcode/printer/cash drawer support, customer display, and customer loyalty. Your default `LOYVERSE_RESTAURANT` preset already points at that same restaurant/cafe workflow.

## Findings

1. The sale screen has too much chrome before the cashier reaches products.
   - Evidence: top app nav, sticky POS toolbar, mode controls, table controls, category row, product search header, then search input.
   - Impact: a cashier has to visually pass several navigation/action layers before the product grid. Loyverse's selling model is fast scan/tap/add/pay, so the product area should feel like the main stage immediately.
   - Recommendation: keep only mode/table/customer essentials above products. Move low-frequency actions like keyboard shortcuts, sales activity, refund, credit, note, and print bill into a compact action menu or cart action area.

2. The right column splits attention across customer, other charges, and cart.
   - Evidence: customer panel, other charges panel, and cart all stack in the 360px side column.
   - Impact: the cart is the cashier's key decision surface, but it starts below two panels. In Loyverse-style POS, order contents and checkout status should dominate the side column.
   - Recommendation: make cart first and sticky. Convert customer assignment and charges into inline rows or expandable sections inside the cart, visible only when relevant.

3. The layout settings page has useful controls but feels like an admin form, not a guided POS layout builder.
   - Evidence: 11 quick actions, multiple icon fields, per-action restaurant/retail toggles, order modes, cashier navigation, charges, category quick bar, draft ticket rules.
   - Impact: the feature is powerful, but a manager trying to “follow Loyverse” may not know what to turn off.
   - Recommendation: add a clear “Loyverse simple restaurant” preset that hides most advanced controls by default and exposes advanced controls behind a collapsible section.

4. Product categories are not helping yet in the captured state.
   - Evidence: settings says “No categories found,” and the POS screenshot only shows “All.”
   - Impact: Loyverse relies heavily on easy item/category tapping. Without configured categories and product imagery/color, the POS becomes mostly search-driven.
   - Recommendation: seed category presentation for the main store types: Food, Drinks, Snacks, Service, Retail, Popular. Give each product tile a stable image/color treatment and large name/price targets.

5. Visual style is clean but too soft and card-heavy for repeated cashier work.
   - Evidence: large rounded surfaces, shadows, pale green panels, and repeated white cards.
   - Impact: pleasant, but it costs vertical space and weakens the action hierarchy. Cashier tools need faster scanning and stronger contrast between browse, cart, and pay.
   - Recommendation: reduce panel radius/shadow, tighten toolbar height, use flatter separators, and reserve the strongest green for active mode, selected category, and Pay.

6. Error handling is too prominent for the cashier screen.
   - Evidence: the API toast overlays the upper-right workspace and covers the toolbar/settings content.
   - Impact: useful for developers, but in-store cashiers need operational language: offline mode, reconnect, retry, continue selling if offline is supported.
   - Recommendation: replace the large developer-style API toast on POS with a compact offline/retry banner that does not block primary controls.

## Priority Changes

1. Reorder the right column: Cart first, customer/charges inside cart.
2. Collapse quick actions: keep Pay, Hold/Save Draft, Discount, Clear visible; move the rest to More.
3. Compress the top toolbar into one row on desktop/tablet: order mode, table, customer, More.
4. Seed a Loyverse-like category/product demo set so layout quality can be judged without blank API data.
5. Add a simplified preset in POS Layout settings with advanced options collapsed.

## Accessibility Risks From Screenshots

- Some controls rely on icon plus small text; verify accessible names for More, table change, barcode, and quick actions.
- Green-on-pale-green controls may be low contrast in inactive states; check WCAG contrast for Khmer and English labels.
- The full settings page is long and dense; keyboard focus order and sticky save controls should be tested.

## Limits

- Docker/MySQL was not running, so the backend API was unavailable.
- Product cards, real categories, loaded customers, cart item rows, payment modal, modifiers, refunds, and table selector behavior could not be fully audited from live data.
- Screenshots support layout and visual hierarchy review only; full accessibility and cashier speed need runtime interaction with seeded data.
