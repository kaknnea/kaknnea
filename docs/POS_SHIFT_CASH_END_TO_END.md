# POS Shift, Cash, and End-to-End Flow

This document explains how the POS day works in Kaknnea POS: opening a shift, selling, holding tickets, collecting cash, closing the drawer, handling variance, and reviewing end-of-day results.

## 1. Business Goal

A shift is the cashier's working session for one store. It connects:

- The cashier who is responsible for the drawer.
- The store where sales happen.
- The opening cash float.
- Cash sales, refunds, and manual cash movements.
- Held/open tickets created during the shift.
- The final counted cash and any variance.

This makes the system able to answer a simple business question at the end of the day:

> How much cash should be in the drawer, how much was actually counted, and which sales or tickets explain the difference?

## 2. Main Screens

- POS: `http://localhost:4300/pos`
- Shifts: `http://localhost:4300/shifts`
- Cash Drawer: `http://localhost:4300/pos/cashdrawer`
- Day End Report: `http://localhost:4300/reports/day-end`
- Shift Report: `http://localhost:4300/reports/shifts`
- Transactions: `http://localhost:4300/pos/transactions`
- Stock Transfers: `http://localhost:4300/transfers`

## 3. Shift Lifecycle

The system supports two POS operating modes from General Settings:

- Shift required: cashier must open a shift before payment, credit sale, refund, or customer repayment. This is recommended for real stores because every cash movement is tied to a drawer.
- Shift optional: cashier can sell without opening a shift. This is useful for demos, admin-only back office sales, or small businesses that do not reconcile cash by cashier.

Setting:

```text
Settings > General > Require Shift for Sales
```

Backend setting field:

```text
business_settings.require_shift_for_sales
```

When shift is optional, sales still work end to end, but shift cash drawer reports will not include sales that were not attached to a shift. Use sales reports, payment reports, customer reports, and day-end sales totals for those transactions.

### Open Shift

Before selling, the cashier opens a shift with:

- Store
- Opening cash amount

Backend endpoint:

```text
POST /api/shifts/open
```

Rules:

- One cashier can have only one open shift per store.
- The system records an internal cash event:

```text
OPEN_SHIFT = opening cash
```

Example:

```text
Opening cash = 100,000 KHR
Expected cash starts at 100,000 KHR
```

### During Shift

The cashier can:

- Sell and collect cash, KHQR, ABA, card, or other methods.
- Create credit sales for customers who pay later.
- Hold a sale ticket and recall it later.
- Make cash-in or cash-out adjustments.
- Refund when allowed by the sale state.

Important statuses:

- `PAID`: sale is fully paid.
- `CREDIT`: customer owes balance.
- `HOLD`: ticket is saved for later; it does not block shift close.
- `DRAFT` or `IN_PROGRESS`: active unfinished tickets; they block shift close unless manager/owner overrides.
- `VOID`: cancelled sale.
- `REFUNDED` / `PARTIALLY_REFUNDED`: refund flow states.

### Close Shift

At the end, cashier enters counted cash.

Backend endpoint:

```text
POST /api/shifts/{id}/close
```

Before closing, the system runs:

```text
GET /api/shifts/{id}/close-precheck
```

Precheck reviews:

- Held tickets
- In-progress or draft tickets
- Outstanding credit amount

Closing rules:

- Held tickets show a warning only.
- `DRAFT` and `IN_PROGRESS` tickets must be completed, held, or voided before closing.
- Cashiers cannot close with in-progress tickets unless manager credentials are provided.
- Manager/owner can override with a reason.
- Large cash variance needs approval.

If the business turns off `Require Shift for Sales`, the close-shift process is only used for shifts that were actually opened. Sales without a shift do not need shift close.

## 4. Cash Calculation

Expected cash is calculated by the backend in `ShiftService`.

This calculation applies only when the shift module is being used and sales/payments are attached to a shift.

Formula:

```text
Expected Cash =
  Opening Cash
  + SALE_CASH
  + REFUND_CASH
  + Manual Cash Events
```

Manual cash events include:

```text
CASH_IN
CASH_OUT
PAID_IN
PAID_OUT
```

Variance:

```text
Variance = Closing Cash - Expected Cash
```

Example:

```text
Opening cash:     100,000
Cash sales:        60,000
Cash refunds:           0
Cash in/out:            0
Expected cash:    160,000
Counted cash:     158,000
Variance:          -2,000
```

## 5. Variance Approval

Current threshold:

```text
10.00
```

If absolute variance is greater than `10.00`:

- Manager/owner can close directly.
- Cashier close becomes `PENDING_APPROVAL`.
- Manager approval endpoint can complete the close:

```text
POST /api/shifts/{id}/approve-variance
```

The system records audit logs for:

- Shift close
- Shift close pending approval
- Manager override
- Variance approval

## 6. Hold Sale Flow

Hold sale is used when a customer is not ready to pay yet.

Typical flow:

1. Cashier adds products in POS.
2. Cashier holds the ticket.
3. Sale status becomes `HOLD`.
4. Ticket stays connected to the shift.
5. Cashier recalls the ticket later.
6. Cashier completes payment or voids it.

Business rule:

- `HOLD` tickets do not deduct stock yet.
- `HOLD` tickets do not add cash.
- `HOLD` tickets warn on shift close but do not block close.

This is useful for retail counters, wholesale customer pickups, and orders waiting for confirmation.

## 7. Credit Sale Flow

Credit sale is used when a customer takes goods now and pays later.

Typical flow:

1. Select customer.
2. Add items.
3. Complete as credit.
4. Sale status becomes `CREDIT`.
5. Customer balance increases.
6. Reports and collection screens show outstanding balance.

Business rule:

- Credit sales count as sales revenue.
- Credit sales do not increase cash drawer unless payment is collected.
- Shift close precheck reports outstanding credit, but it is not the same as missing cash.
- If shift control is required, creating credit sales and collecting credit repayments require an open shift.
- If shift control is optional, credit sales and repayments can be processed without a shift; they still update customer balances and payment history.

## 8. Cash Events

Cash events explain why drawer cash changed.

System-created events:

- `OPEN_SHIFT`: opening float.
- `SALE_CASH`: cash collected from sale.
- `REFUND_CASH`: cash paid back for refund.
- `CLOSE_SHIFT`: closing count recorded.

Manual events:

- `CASH_IN`: money added to drawer.
- `CASH_OUT`: money removed from drawer.
- `PAID_IN`: business cash received outside normal sale.
- `PAID_OUT`: business cash paid from drawer.

Every cash event stores:

- Shift
- Type
- Amount
- Reason
- Related sale when applicable
- User
- Created time

Cash events require a shift. In no-shift mode, POS sales and payments are still recorded, but drawer-specific cash events are not created because there is no drawer session to attach them to.

## 9. End-to-End Retail Example

1. Cashier opens shift with `100,000 KHR`.
2. Customer buys water, cola, oil, and snacks.
3. Customer pays `60,000 KHR` cash.
4. Sale becomes `PAID`.
5. Cash event `SALE_CASH = 60,000` is recorded.
6. Expected drawer cash becomes `160,000 KHR`.
7. Cashier counts drawer and enters closing cash.
8. System calculates variance.
9. If variance is acceptable, shift closes.
10. Day-end report shows sales, cash, expected cash, closing cash, and variance.

## 10. End-to-End Wholesale Example

1. Cashier opens shift.
2. Wholesale customer buys rice, noodles, frozen food, and bags.
3. Customer uses `Net 15` terms.
4. Sale becomes `CREDIT`.
5. Customer outstanding balance increases.
6. No cash is added to expected drawer cash.
7. Shift close precheck shows outstanding credit.
8. Customer payment is collected later through receive payment/collection flow.

## 11. Transfer Orders

Transfer orders are inventory documents, not POS cash documents. They move stock from one store or warehouse to another and do not require an open shift.

Typical flow:

1. Create a draft transfer from source store to destination store.
2. Add tracked inventory products and quantities.
3. Complete the transfer when goods physically move.
4. System deducts stock from the source store.
5. System adds stock to the destination store.
6. System writes stock movement history:

```text
TRANSFER_OUT = source store deduction
TRANSFER_IN  = destination store addition
```

Business rules:

- Source and destination store must be different.
- Quantity must be greater than zero.
- Only tracked inventory products can be transferred.
- Draft transfers can be cancelled before stock moves.
- Completed transfers cannot be edited through the original document because stock movement history has already been posted.
- If source stock is insufficient at completion time, the transfer is blocked.

Transfer orders are useful for replenishing a branch, moving wholesale stock from warehouse to retail shelf, and documenting internal store-to-store movement.

## 12. Close Shift Problems and Fixes

### Problem: "Resolve in-progress tickets before closing the shift"

Meaning:

- One or more sales are still `DRAFT` or `IN_PROGRESS`.

Fix:

- Open POS or transactions.
- Find the unfinished ticket.
- Complete payment, hold it, or void it.
- Retry close shift.

Manager/owner can override, but daily operation should resolve the ticket so reports stay clean.

### Problem: Held tickets remain open

Meaning:

- One or more tickets are `HOLD`.

Fix:

- This is a warning only.
- You may close the shift if the business allows held tickets to continue.
- Best practice is to review them before closing.

### Problem: Cash variance is too high

Meaning:

- Counted cash does not match expected cash.

Fix:

- Recount drawer.
- Check cash refunds.
- Check cash-in/cash-out entries.
- Add missing cash event reason if needed.
- Manager approves if still correct.

## 13. Operational Checklist

Choose operating mode:

- Use shift required for cashier accountability, daily drawer close, cash variance, and manager approval.
- Use shift optional when the business does not count cash by cashier or when running a demo/training environment.

Opening:

- Confirm correct store.
- Count opening float.
- Open shift.

During sales:

- Use customer selection for credit/wholesale sales.
- Use hold only when the customer/order is not ready.
- Record cash-in/cash-out immediately with a reason.
- Avoid leaving `DRAFT` or `IN_PROGRESS` tickets open.

Before closing:

- Review held tickets.
- Resolve in-progress tickets.
- Count drawer cash.
- Enter closing cash.
- Review variance.
- Get manager approval if required.

After closing:

- Review Day End Report.
- Review Shift Report.
- Follow up credit customer balances.

No-shift mode checklist:

- Confirm `Require Shift for Sales` is off.
- Process POS sales normally.
- Use Transactions, Sales Reports, Payment Reports, and Customer Balance reports for reconciliation.
- Do not expect Cash Drawer or Shift Report to include no-shift sales.

## 14. Technical Summary

Main backend classes:

- `ShiftService`: open, close, precheck, variance approval.
- `CashEventService`: manual and internal cash events.
- `SaleService` / `PaymentService`: sale status, payment, credit, stock application.
- `SaleRepository`: shift sales, held tickets, in-progress tickets, credit totals.
- `ReportService`: day-end and shift reporting.
- `StockTransferService`: store-to-store transfer order creation, cancellation, completion, and movement posting.

Main frontend areas:

- `features/shifts/shifts-page.component.ts`
- `pos/pages/cashdrawer-page.component.ts`
- `pos/components/shift-modal.component.ts`
- `pos/components/shift-summary-modal.component.ts`
- `features/pos/pos-page.component.ts`
- `features/transfers/transfers-page.component.ts`

Core APIs:

```text
GET  /api/shifts/current
POST /api/shifts/open
GET  /api/shifts/{id}/close-precheck
POST /api/shifts/{id}/close
POST /api/shifts/{id}/approve-variance
GET  /api/shifts/{id}/cash-events
POST /api/shifts/{id}/cash-events
GET  /api/settings/business
PUT  /api/settings/business
GET  /api/inventory/transfers
POST /api/inventory/transfers
POST /api/inventory/transfers/{id}/complete
POST /api/inventory/transfers/{id}/cancel
```

## 15. Demo Data

The local demo reset script creates a realistic retail/wholesale sample:

```text
scripts/reset-retail-wholesale-demo.sql
```

It includes:

- Retail products with stock.
- Wholesale customers.
- One paid retail sale.
- One wholesale credit sale.
- Two held tickets.
- One open shift.

Run it only against local/demo databases.
