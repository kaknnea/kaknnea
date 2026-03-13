# KAKNNEA POS – UI/UX Improvement Proposal
Version: 1.0  
Author: Software Development Unit  
System: KAKNNEA POS  
Date: 2026-02-22  

---

# 1. Current UI Overview

The current POS Console includes:

- Online status indicator
- Sidebar navigation (POS, Dashboard, Shifts, Products, etc.)
- Order control section (Customer, Table, Order Mode)
- Category filter buttons
- Product grid
- Customer selector
- Cart section
- Total summary

System is functional but needs enterprise-level polish.

---

# 2. UI/UX Improvement Objectives

1. Improve visual hierarchy
2. Increase cashier speed
3. Reduce visual noise (emoji overuse)
4. Improve mobile & tablet layout
5. Support Cambodian market (KHR, KHQR)
6. Prepare system for enterprise deployment

---

# 3. Visual Improvements

## 3.1 Reduce Emoji Usage

Replace emojis with:
- Material Icons
- SVG icon system
- Consistent icon size (20px / 24px)

Example:
- 🧾 POS → <mat-icon>point_of_sale</mat-icon>
- 📦 Products → <mat-icon>inventory</mat-icon>

---

## 3.2 Improve Button Hierarchy

### Current:
All buttons appear similar weight.

### Improve:
- Primary action: Solid brand color
- Secondary action: Outline
- Danger action: Red
- Disabled: Gray

Example:

[ Cancel ] [ HOLD ] [ PAY NOW ]

---

## 3.3 Category Bar Redesign

Replace stacked emoji-style buttons with:

Horizontal scrollable pill tabs:

[ All ] [ Beverages ] [ Food ] [ Accessories ]

Active state:
- Background: Primary 100
- Border bottom: Primary 600

---

# 4. Layout Improvements

## 4.1 Recommended POS Grid Layout

-----------------------------------------------------
| Categories (Horizontal Scroll)                    |
-----------------------------------------------------
| Product Grid (70%)        | Cart Panel (30%)     |
|                            |                      |
|                            |                      |
-----------------------------------------------------
| Sticky Footer: Total | Tax | Discount | Pay      |
-----------------------------------------------------

Cart must always be visible.
Total must always be visible.

---

## 4.2 Product Card Enhancement

Each product card should include:

- Product image
- Product name (Khmer + English)
- Category tag
- Price (Large font)
- Add button (Large tap area)

Example:

[ Image ]
Iced Coffee
៛ 3
[ + Add ]

Enhancements:
- Low stock badge
- Out of stock overlay
- Quick add animation

---

## 4.3 Cart Panel Upgrade

Current: Empty cart message only.

Enterprise Version:

---------------------------------
Iced Coffee      x2    ៛ 6
  - Size: Large
  - Sugar: 50%
---------------------------------
Subtotal: ៛ 6
Tax: ៛ 0
Discount: ៛ 0
TOTAL: ៛ 6
---------------------------------
[ HOLD ] [ PAY ]

Features:
- Inline quantity +/- controls
- Swipe to remove
- Modifier detail display

---

# 5. Workflow Improvements

## 5.1 Credit Sale UX

Current: Disabled until customer selected.

Improvement:
- Tooltip explaining requirement
- Clicking auto-opens customer selector

Flow:
Click Credit → Select Customer → Confirm → Enable

---

## 5.2 Dynamic Order Mode UI

Dining In:
- Show table selector

Takeaway:
- Hide table

Delivery:
- Show address input
- Show delivery fee

---

## 5.3 Smart Search Upgrade

Search should support:
- Name
- SKU
- Barcode
- Category

Add:
- Barcode scanner support
- Keyboard shortcut (Ctrl + F)

---

# 6. Enterprise Enhancements

## 6.1 Floating Quick Actions

Right side quick tools:
- Discount %
- Fixed discount
- Add note
- Split bill
- Merge table

---

## 6.2 Real-Time Status Bar

Add status indicators:

- Shift status (OPEN / CLOSED)
- Printer status
- Offline queue count

Example:

🟢 Online | Shift: OPEN | 0 Pending Sync

---

## 6.3 Keyboard Shortcuts

F1 = Dining In  
F2 = Takeaway  
F3 = Delivery  
F4 = Hold  
F5 = Pay  

---

# 7. Cambodian Market Enhancements

- KHQR Quick Pay button
- USD/KHR dual currency toggle
- Khmer large font mode
- Dark mode (for café/night usage)

---

# 8. Priority Upgrade Roadmap

Phase 1:
- Product card redesign
- Cart redesign
- Sticky footer total

Phase 2:
- Modifier modal
- Split payment UI
- Keyboard shortcuts

Phase 3:
- KHQR integration
- Offline queue system
- Advanced reporting UI

---

# 9. Expected Impact

Before Upgrade: 7.5/10  
After Upgrade: 9.5/10  

- Faster cashier operations
- Cleaner enterprise look
- Improved scalability
- Better Cambodian localization

---

# 10. SA (Sales Admin) End-to-End Sale Lifecycle

This lifecycle defines how Sales Admin should manage a complete sale journey in KAKNNEA POS.

## 10.1 Scope

Applies to modules in `Sales - Admin`:
- POS (Admin)
- Sales Orders
- Quotations / Estimates
- Invoices
- Payments
- Sales Returns
- Credit Notes
- Subscriptions & Contracts
- Price Lists

## 10.2 Lifecycle Stages

1. Lead to Quotation
- Create customer quote with products, price list, tax, discount, validity date.
- Output: `Quotation (Draft -> Sent -> Approved/Rejected)`.

2. Quotation to Sales Order
- Convert approved quotation into `Sales Order`.
- Reserve stock (if policy enabled).
- Output: `Sales Order (Draft -> Confirmed)`.

3. Fulfillment Planning
- Choose fulfillment path:
  - Immediate POS fulfillment (walk-in/quick checkout), or
  - Delivery-based fulfillment using Delivery Notes.
- Output: `Delivery Plan`.

4. Invoice Generation
- Generate invoice from Sales Order (full or partial).
- Validate tax rules, currency, and rounding.
- Output: `Invoice (Draft -> Posted)`.

5. Payment Collection
- Collect payment (cash, bank, KHQR, mixed).
- Support full payment, partial payment, and outstanding balance.
- Output: `Payment Entry + Updated AR Balance`.

6. Delivery Confirmation
- Issue delivery note and confirm delivered quantity.
- Handle partial delivery if needed.
- Output: `Delivery Note (Open -> Delivered)`.

7. Exception Handling
- If customer returns item:
  - Create Sales Return document.
  - Re-stock returned item (based on condition).
  - Create Credit Note or refund.
- Output: `Return + Credit Note/Refund`.

8. Close and Reconcile
- Mark order complete after delivery and payment settlement.
- Reconcile AR/AP impact in Finance.
- Output: `Closed Sale Transaction`.

9. Reporting and Audit
- Reflect transaction in:
  - Sales report
  - Sales detail report
  - Tax/day-end report
  - Owner EOD / profit report
- Output: `Traceable audit-ready sale history`.

## 10.3 Suggested Status Model

- Quotation: `Draft -> Sent -> Approved -> Converted / Expired`
- Sales Order: `Draft -> Confirmed -> In Fulfillment -> Completed`
- Invoice: `Draft -> Posted -> Paid / Partially Paid -> Cancelled`
- Delivery: `Pending -> In Transit -> Delivered -> Returned`
- Return: `Requested -> Approved -> Received -> Credited`

## 10.4 UI/UX Requirements for Lifecycle Integrity

- Persistent timeline on Sales Order page.
- Linked-document panel (Quote, SO, Invoice, Payment, Delivery, Return).
- Status color system:
  - Success: green
  - Pending: amber
  - Exception: red
- Action guards:
  - Cannot post invoice without confirmed order.
  - Cannot close order with unpaid balance unless credit policy allows.

## 10.5 KPI for SA Lifecycle

- Quote-to-order conversion rate
- Average order-to-delivery time
- Invoice collection cycle (DSO)
- Return rate by product/category
- Gross margin by order
