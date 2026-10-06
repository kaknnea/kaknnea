# Financial reporting model

How KAKNNEA's profit reports are calculated, and what they can and cannot tell you.
Code: `FinancialReportService`, `SaleFinancials`, `SaleCostMath`, `PurchaseCostReportService`
(backend, `com.kaknnea.pos.service`).

## Formulas

| Figure | Definition |
|---|---|
| Sales revenue | Finalized sales (`PAID`, `CREDIT`, and refunded ones netted): `grandTotal - taxAmount`, minus refunds. Delivery/other charges are revenue. Recognized when the sale is made, **not** when cash arrives. |
| Other income | `other_incomes` rows with status `APPROVED`. Never mixed into sales revenue. |
| Total income | Sales revenue + other income |
| COGS | `sale_lines.cost_price_at_sale x (quantity - refundedQuantity)` |
| Gross profit | Sales revenue - COGS |
| Operating expenses | Approved `expenses` + payroll runs (`APPROVED`/`PAID`, gross pay) + employee expense claims (`APPROVED`/`PAID`) + daily purchases (**your choice**, see *Include Daily Purchases* below) |
| Net profit | Gross profit + other income - operating expenses |
| Gross margin % | Gross profit / sales revenue |
| Net margin % | Net profit / total income |

Zero denominators give 0%, never NaN/Infinity.

## Not profit

* **Purchases** (supplier bills, goods receipts) are *purchase cost*, reported by `/api/reports/purchase-cost`.
  Stock bought is an asset until sold; it reaches profit through COGS.
* **Supplier payments** are cash out, never an expense (the bill is the liability).
* **Customer repayments of credit sales** are cash, never revenue. `/api/reports/income` shows
  revenue, cash received and the amount still owed side by side.
* **Tax** is collected for the tax authority. It is shown as a memo and never counted as revenue or profit.
* **Purchase returns** lower net purchase cost (`netPurchaseCost`) and the supplier payable. They never touch
  revenue, and COGS only moves when stock is sold or refunded by a customer.

## Cost method (read this before trusting COGS)

The system keeps **one weighted-average `products.cost` per product, global across stores**, rewritten each time
stock is received (`PurchasingWorkflowService.receiveIntoStock`). It is **not FIFO and has no cost layers**.

When stock is deducted for a sale (`SaleService.applyStockForSale`, same transaction as the stock movement)
the line freezes that figure into `sale_lines.cost_price_at_sale` (cost of one *sale unit*; unit conversions
applied; an assembled bundle = sum of its components; an item that doesn't track inventory uses its configured
cost). It never changes afterwards, so changing `products.cost` later does not rewrite history.

Known limits:

* **Sales made before migration V148 have no cost.** They are reported as "cost not recorded", counted in
  `uncostedLines`/`uncostedRevenue`, contribute 0 to COGS, and the reports warn that gross profit is
  overstated. Today's product cost is never substituted.
* Weighted-average cost is global, but stock is per store. If stores buy the same item at different prices the
  average blends them. Per-store cost would be a larger redesign and is not done.
* An untracked item whose configured cost is 0 is treated as a known zero cost.
* A refund that names no items reverses revenue but not COGS (no stock came back).
* Refunds are netted against the **original sale's date**, not the refund date (see *Financial Reporting Refund Date*).
* Daily purchases are expensed when bought because they never enter stock. If the same ingredients also sit in
  an item's configured cost, switch Include Daily Purchases OFF to avoid counting them twice.
* Single currency: amounts are in the shop's base currency; `sales.exchange_rate_khr` is only for printing.
* Dates are business dates in `Asia/Phnom_Penh` (`BusinessTime`), including the end-of-day (EOD/Z) reports,
  payment-movement queries and the default "today" of new sales, daily purchases and reports: a transaction at
  2026-10-01 23:30 Phnom Penh is October 1, and one at 2026-10-02 00:30 is October 2. Stored timestamps are never
  changed, only the bucketing. `LocalDateTime` columns (e.g. `payments.created_at`) hold wall-clock time in the
  server's zone (UTC when deployed), so they are read back in that zone before converting to Phnom Penh.

## Customer credit (accounts receivable)

`Sale(status CREDIT, paidAmount grows)` -> repayments (`/api/pos/sales/{id}/repayments` or
`/api/customers/{id}/collections`) -> a `Payment` (COMPLETED) + `customer_credit_allocations` rows ->
sale flips to `PAID` when `paidAmount >= grandTotal`. A customer's balance is recomputed from
`grandTotal - paidAmount` of their CREDIT sales + opening balances + credit/debit notes.

* Revenue, COGS and gross profit are recognized **on the sale date**, whether paid, part-paid or on credit.
* A repayment is **cash received + less receivable**. It is never revenue, COGS, profit, or other income.
  `/api/reports/income` shows it under `collectionTotals` (by payment date) and never in `totals`.
* Returning goods from a CREDIT sale (`SaleService.refundCreditSale`) cancels debt first: `grandTotal`,
  `totalAmount` and `taxAmount` drop by the returned value (originals kept in `credit_return_*`, V149),
  so every `grandTotal - paidAmount` balance stays right and never negative. Only cash already paid beyond the
  reduced total goes back (a REFUNDED payment). Revenue/COGS reverse for the returned quantity; stock returns.
* Voiding a sale gives its deducted stock back, but a void never reverses payments, so **a sale with any recorded
  payment cannot be voided**: a PAID, partially paid, or refunded sale, any sale with a payment row, and a credit
  sale with repayments are all rejected ("Cannot void a sale that has recorded payments — refund it instead").
  Unpaid sales and unpaid credit sales (balance reversed) can still be voided. Refund is the path that reverses
  money.
* Statement: `/api/customers/{id}/credit-ledger` (CREDIT_SALE billed originally, COLLECTION, CREDIT_RETURN,
  SALE_RETURN, notes). `/api/finance/ar-summary` rows carry paid, outstanding, returned and last payment date.
* `/api/reports/payment-in-out` marks debt-settling payments `CUSTOMER_COLLECTION`, not `SALE`.

## Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/reports/profit-loss?from&to&includeDailyPurchases` | Full P&L with daily rows and expense breakdown |
| `GET /api/reports/cogs?from&to&productId&categoryId&storeId&channel` | COGS per sale line |
| `GET /api/reports/income?from&to&channel` | Sales revenue vs other income, channel, cash vs owed |
| `GET /api/reports/gross-profit?from&to` | By day / product / category / channel / store |
| `GET /api/reports/expense` | Expenses by category, payment method, day, month |
| `GET /api/reports/sales-by-item` | Adds category, revenue, COGS, gross profit, margin |
| `GET /api/reports/purchase-cost?from&to&costBasis` | Purchase cost (supplier, day, item lines, returns) - **not COGS** |
| `/api/expenses`, `/api/other-incomes` (+ `-categories`) | Management (unchanged) |

All report endpoints need `PERM_REPORTS_VIEW`, OWNER or MANAGER. The seeded ACCOUNTANT role has `REPORTS_VIEW`,
so an accountant reads every financial report; that does **not** let them change anything.

## Apps

`frontend-flutter-pos` (the main POS) and `frontend_flutter_mobile_app` show the same reports from the same
endpoints and parse them with the same models (`ProfitLossReport`, `CogsReport`, `IncomeReport`, `SalesByItemRow`);
neither computes any financial figure itself, so for the same range they cannot disagree. The profit-and-cost
screens (Profit & Loss, Income, COGS, Purchase cost, Expenses, Other income) are shown to anyone with
`REPORTS_VIEW` (OWNER, MANAGER, ACCOUNTANT) in the POS drawer, the POS Reports menu and the mobile Reports menu
(`FinancialAccess.canViewFinancialReports`), and the backend enforces the same on every endpoint.
Viewing and managing are separate: the Expenses / Other income screens only show Add, Edit and Delete to someone
who may manage them (`FinancialAccess.canManageExpenses` / `canManageOtherIncome`, mirroring the backend's
`EXPENSE_MANAGE` / role rules), so a report-only accountant can read the lists but not change them.
The P&L screen has an **Include Daily Purchases ON / OFF** switch. It sends `includeDailyPurchases=true/false`
to `/api/reports/profit-loss` and the report states "Daily Purchases: Included" or "Daily Purchases: Excluded".
The apps never guess; the backend formula is unchanged.

Waiter and QR menu apps have no financial screens: their orders become ordinary sales and appear in the reports
with channel `WAITER` / `QR`.

## Rules that were ambiguous, now fixed

**Daily purchases** (`daily_purchases`, `/api/daily-purchases`) are things bought day to day with no supplier —
market vegetables, ice, small supplies — that never enter stock and are consumed straight away. They are not
inventory, so no stock movement and no sale ever costs them. In the P&L they are an **operating expense on the day
they were bought** (a line of their own, "Daily purchases", inside operating expenses — never inside COGS).
The one way to double count is to ALSO put those same ingredients into an item's configured cost (for an item that
doesn't track inventory, `products.cost` becomes COGS when sold). So:
* items that track stock → cost comes from purchases/GRN, daily purchases are separate → keep `includeDailyPurchases=true` (default);
* items that don't track stock **and carry a hand-entered cost that already includes market ingredients** → turn
  **Include Daily Purchases OFF** (`includeDailyPurchases=false`), otherwise those ingredients are counted twice
  and net profit is understated. The system cannot tell which of your daily purchases are already inside an item's
  cost, so the owner chooses explicitly.

**Expenses are recognized on their own date**, not when paid: `expenses.expense_date`, payroll `pay_date`,
employee claims `expense_date`. Payment method is recorded and filterable but never moves an expense to another day.
Only `APPROVED` expenses count (the backend creates them approved; there is no draft state any more). Payroll
counts once, as a payroll run (`APPROVED`/`PAID`, gross pay); it is not an `expenses` row. Employee expense claims
(`APPROVED`/`PAID`) are separate rows from payroll and from `expenses`; entering the same claim again as an
ordinary expense would count it twice. Neither table carries the other's id, so there is no source link to block
on. The only stable link is a **reference typed on both**: when a new/edited expense (or claim) has a reference that
is already on an active claim (or expense), the API response carries a `warnings` entry and still saves. Same
amount + same date is deliberately **not** treated as a duplicate — two real expenses can share both.

**Tax** is added on top of the price (`grandTotal = subtotal - discount + tax + charges`), so it is a liability:
revenue is `grandTotal - tax`. **Discounts** (line and invoice) lower revenue; COGS uses the frozen cost and does not move.

**Refund limits** are enforced by the backend under a row lock (`SaleService.refund`): a refund can never exceed
what the sale is still worth, a second refund sees the first one's result, and a sale's payment cannot be refunded
behind the sale's back (`/api/payments/{id}/refund` now refuses a payment that belongs to a sale).

**Customer collections** (`/api/customers/{id}/collections`): one payment is spread oldest-due-first over opening
balances then credit sales (or by explicit allocations); the preview is the same logic; an amount above what is owed
is refused (there is no unapplied balance / customer credit); a repeated `idempotencyKey` returns the first payment.

**Permissions:** reports and the expense/other-income screens are `PERM_REPORTS_VIEW`, OWNER or MANAGER (expenses
also ACCOUNTANT/ADMIN roles on read; writes need `PERM_EXPENSE_MANAGE` or OWNER/ADMIN/MANAGER). The seeded roles: OWNER and MANAGER and ACCOUNTANT hold
`PERM_REPORTS_VIEW`; CASHIER does not. A role named ADMIN does not by itself open the report endpoints — it needs
`PERM_REPORTS_VIEW` granted (not verified for the seeded system-admin account).

## Financial Reporting Refund Date

Refunds are reported on the **original sale's date**, on purpose, so a month's revenue, COGS and gross profit always
describe what was sold in that month. Example: a 10,000 sale on October 1, 4,000 of it refunded on October 5:

| View | October 1 | October 5 |
|---|---|---|
| Profit & Loss / Gross profit / COGS (`/api/reports/profit-loss`, `gross-profit`, `cogs`) | revenue 6,000 (net of the refund) | unchanged (0) |
| Cash view (`/api/reports/income`, `collectionTotals.refundsPaid`, `netCashFromCustomers`) | unchanged | refund of 4,000 paid out |

So both views are supported: profit follows the sale date, cash follows the day the money went out (the refund is
its own `REFUNDED` payment row with its own timestamp). A closed month's profit therefore changes if a refund of one
of its sales is made later; this is the accepted behavior. Regression tests:
`FinancialReportServiceTest.aRefundMadeLaterReducesTheOriginalSaleDayNotTheRefundDay` and
`theCashViewDatesARefundByTheDayTheMoneyWentOut`.

An amount-only refund (the POS/mobile refund dialog) returns **money only**: no stock comes back and COGS is not
reversed. The dialog says so ("Amount Refund: refunds money only. Inventory and cost of goods sold (COGS) are not
returned."). The backend can reverse specific lines (`lines` on the refund request), but neither app has an
item-return screen yet.
