# UI Guidelines

This document codifies the design system used across the admin panel. It is intended to help developers and designers maintain consistency when implementing or updating UI components.

## 🎨 Color Palette

| Name         | Variable              | Example |
|--------------|-----------------------|---------|
| Primary Blue | `--color-primary`     | ![#2563EB](https://via.placeholder.com/15/2563EB/000000?text=+) |
| Secondary Green | `--color-secondary` | ![#16A34A](https://via.placeholder.com/15/16A34A/000000?text=+) |
| Neutral Gray | `--color-neutral`     | ![#64748B](https://via.placeholder.com/15/64748B/000000?text=+) |

We also leverage Tailwind utility colors via `tailwind.config.js`.

## 📐 Spacing Scale

Spacing units follow a 4‑point scale and are expressed using Tailwind classes (`p-4`, `m-6`, etc.).

- `xs`: 4px (`p-1`, `m-1`)
- `sm`: 8px (`p-2`, `m-2`)
- `md`: 16px (`p-4`, `m-4`)
- `lg`: 24px (`p-6`, `m-6`)
- `xl`: 32px (`p-8`, `m-8`)

## 💡 Typography

- Base font: `Noto Sans Khmer`, fallback `Inter`, system UI sans-serif.
- Headings use `.pos-heading` class or Tailwind equivalents (`text-2xl font-semibold`).

## 🧩 Components

### Buttons

We provide an `app-button` standalone component which encapsulates the
standard variants (primary, secondary, tertiary, danger, outline) and handles
`disabled` and `routerLink` wiring. Example:

```html
<app-button variant="primary" routerLink="/pos">
  <app-icon name="point_of_sale" ariaHidden="true"></app-icon>
  New Sale
</app-button>
```

The component applies consistent padding, typography, and focus styles. Use it
in preference to hand‑coded `<button>` elements.

(The legacy `.pos-button` utility class still exists for quick styling but
should be phased out in favour of the component.)

For repeated patterns we also use utility classes defined in `styles.css`:

- `.pos-input` – stylized input fields
- `.pos-card` – card container with rounded corners and shadow

Avoid excessive inline Tailwind when an existing helper class suffices.

## ✅ Accessibility

- Always include `role`, `aria-label`, `aria-labelledby`, or `aria-hidden`
  where appropriate.
- Use `.sr-only` for text that should be read by screen readers but hidden
  visually.
- Ensure color contrast meets WCAG 2.1 AA.

## 🖼️ Icons & Emoji

We currently use an `app-icon` component that renders Material Symbols via the
`Material Symbols Outlined` webfont loaded in `index.html`.

This allows us to migrate away from emoji gradually. Usage example:

```html
<app-icon name="point_of_sale" size="1.25rem" ariaHidden="true"></app-icon>
```

For production the icon component can be swapped to use inline SVGs or an
icon sprite. Always mark decorative icons `aria-hidden="true"` or provide an
accessible label when the icon conveys meaning.

### Metric Cards

Dashboard key metrics are rendered using `<app-metric-card>`. Each card accepts
inputs for icon, value, label, subtitle, trend, warning state, and badge text.
The component applies the `.metric-card` styling defined in `dashboard-page` and
emits an accessible `role="group"` with an appropriate ARIA label.

Use this component whenever the same layout appears elsewhere to promote
consistency and reuse.

### Category Tabs

The horizontal category bar at the top of the POS page now uses a pill-style
layout rather than the previous large emoji buttons. Tabs are scrollable on
mobile and display a small icon (via `app-icon`) alongside the Khmer category
name. The active tab is indicated by a `bg-blue-100` background and a
`border-b-2 border-blue-600` underline. This design reduces visual noise and
improves legibility.

### Keyboard Shortcuts

The application listens globally for key combinations and dispatches
`keyboard-shortcut` events. The POS page reacts to several of these:

- `F1`, `F2`, `F3`: switch order mode (Dine‑in, Takeaway, Delivery)
- `F5`: trigger Pay Now action
- `Ctrl+F`: focus product search input
- `F4`: put sale on hold
- `Esc`: cancel/close modal

Shortcuts are registered in `KeyboardShortcutService`, and more can be added by
calling `register(key, callback)` (e.g. `Ctrl+D` for discount). Actions are
handled in `pos-page.component.ts` via a central `handleShortcut` method.

Shortcuts improve cashier speed and are configurable per client needs. Ensure
new shortcuts are documented in this file.

### Product Cards & Cart Panel

The POS product grid is built from `pos-product-card` components. Cards include:

- Lazy‑loaded product image (or placeholder icon)
- Khmer/English names with line‑clamp
- Category tag with icon
- Price display
- Quick‑add floating button
- Stock status badge (low stock/in stock) and out‑of‑stock overlay

The component now uses `app-icon` for all iconography and provides a `lowStock()`
method that highlights items with ≤ 5 units.

The cart panel (`pos-cart-panel`) has also been upgraded:

- Header with item count
- Empty state illustration replaced with icon
- Items list with swipe‑to‑remove and inline qty controls
- Sticky footer containing pay/discount/note/clear buttons, now using
  `app-button` and `app-icon` for consistency
- Out‑of‑stock, low‑stock and modifier notes displayed inline

These components are central to the POS layout; treat them as core UI
elements and avoid duplicating their markup.



### 🧪 Writing component tests

- Whenever a component is created or modified, add a corresponding
  `*.component.spec.ts` file in the same directory.
- The primary focus is verifying structural layout and accessibility, e.g.:
  presence of `role`/`aria` attributes, and that critical icons/rendered
  elements exist.  You can rely on lightweight mocks for services.
- Look at existing specs (`dashboard-page.component.spec.ts`,
  `transactions-page.component.spec.ts`, `reports-page.component.spec.ts`,
  etc.) for examples of how to assert `app-icon` attributes and keyboard
  shortcuts.

---

Feel free to extend this file as the UI evolves.