# KAKNNEA POS User Manual

Version: 2026-07-16

This manual is for cashiers, managers, owners, accountants, and back-office staff who use KAKNNEA POS in daily business operations. It explains what each module is for, when to use it, and the normal steps to complete real work safely.

For developer setup, deployment, and API details, use `README.md`, `DEVELOPMENT.md`, and `docs/API.md`. This document is focused on business users.

## Table of Contents

1. [System Overview](#system-overview)
2. [Access, Login, and Roles](#access-login-and-roles)
3. [Navigation Map](#navigation-map)
4. [Workflow and Screen Guide](#workflow-and-screen-guide)
5. [Daily Cashier Workflow](#daily-cashier-workflow)
6. [POS Sales](#pos-sales)
7. [Customer Accounts and Credit](#customer-accounts-and-credit)
8. [Sales Documents](#sales-documents)
9. [Cash Drawer and Shifts](#cash-drawer-and-shifts)
10. [Products, Prices, and Inventory](#products-prices-and-inventory)
11. [Purchasing and Supplier Bills](#purchasing-and-supplier-bills)
12. [Expenses, Other Income, and Finance](#expenses-other-income-and-finance)
13. [Production, Bundles, and Tables](#production-bundles-and-tables)
14. [Staff, Advances, and Payroll](#staff-advances-and-payroll)
15. [Reports](#reports)
16. [Settings and Administration](#settings-and-administration)
17. [End-of-Day Checklist](#end-of-day-checklist)
18. [Troubleshooting](#troubleshooting)
19. [Good Operating Practices](#good-operating-practices)

## System Overview

KAKNNEA POS is a tablet-first point-of-sale and business management system for retail, restaurant, wholesale, clinic, and service operations. The system connects the front counter to the back office so that sales, payments, customer balances, stock, supplier bills, expenses, staff advances, payroll, and reports are all recorded in one place.

Main capabilities:

- POS checkout with product search, cart management, discounting, payment, receipt preview, held tickets, and an offline queue with retry and sync.
- Customer accounts with invoices, repayments, refunds, opening balances, adjustments, credit limits, and account history.
- Sales documents including sale receipts, sales orders, invoices, quotations, recurring invoices, delivery notes, refunds, and all sales activity.
- Shift and cash drawer control with opening cash, cash in/out, close-shift precheck, expected cash, counted cash, variance, and manager approval.
- Product and inventory management with categories, units, modifiers, price lists, composites, stock levels, stock adjustments, stock counts, movement history, transfers, and low-stock reporting.
- Purchasing workflows for vendors, purchase orders, supplier bills, goods received, payments, returns, and supplier reports.
- Finance modules for expenses, other income, profit/loss reporting, payment-in/out review, and day-end reporting.
- Staff modules for employees, employee expenses, advances, payroll runs, payroll deductions, and staff reports.
- Restaurant support with tables, table-held tickets, QR menu, and customer display.
- Settings for business profile, tax, currency, payment methods, units, printers, POS layout, branches, users, and system controls.

## Access, Login, and Roles

Open the system in a supported browser. For local development the usual address is:

```text
http://localhost:4200
```

Production and UAT addresses are listed in `README.md`.

### Login Steps

1. Open the application URL.
2. Enter your email and password.
3. Select the correct terminal or store if your installation asks for it.
4. Confirm that the sidebar shows only the modules assigned to your role.

### Demo Users

Use demo accounts only in development or UAT. Do not use shared demo passwords in production.

| Email | Role | Typical Access |
| --- | --- | --- |
| `owner@kaknnea.local` | Owner | Full business access |
| `manager@kaknnea.local` | Manager | Daily operations, reports, inventory, approvals |
| `cashier@kaknnea.local` | Cashier | POS, customer lookup, shift operation |
| `accountant@kaknnea.local` | Accountant | Finance, reports, audit, payroll where assigned |
| `system.admin@kaknnea.local` | System Admin | Full system configuration and all permissions |

Default demo password:

```text
Password123!
```

### Role Guide

The standard roles shipped with the system are Owner, Manager, Cashier, Accountant, and System Admin.

| Role | Main Responsibility | Typical Restrictions |
| --- | --- | --- |
| Owner | Owns the full business system, settings, users, reporting, approvals, and finance. | None unless custom permissions are configured. |
| System Admin | Maintains settings, users, branches, products, and system configuration. | Technical role; normally not used for daily selling. |
| Manager | Supervises sales, stock, staff activity, shift variance, and daily reports. Can approve shift variances and override close-shift blockers. | Usually cannot change critical settings unless granted. |
| Accountant | Reviews money movement, customer/vendor balances, expenses, payroll, and audit reports. | Usually does not perform cashier selling unless granted. |
| Cashier | Opens shift, sells, collects payment, holds tickets, prints receipts, and closes shift. | Cannot approve variances or force-close a shift without manager credentials. |

If a menu item is missing, your role probably does not have that permission. Ask an owner or admin to check your user permissions.

## Navigation Map

The sidebar is organized by business area. Labels below match the current application.

| Sidebar Area | Use It For |
| --- | --- |
| Home | Dashboard and main working entry point. |
| Create | Fast actions: New Sale (POS), New Sale Receipt, New Sale Invoice, New Customer, New Expense, New Product, New Purchase Order, New Bill, New Vendor. |
| Lists | Customers, Vendors, Products & Services, and Balance Invoices. |
| Sales | Sale Receipts, Sales Orders, Invoices, Quotations, Sale Invoices, Receive Payments, Customer Repayments, Refunds, All Sales Activity, Deliveries, Recurring Invoices. |
| Purchases | Vendor List, Purchase Orders, Bills, Expenses, Pay Bills, Vendor Credits, and Vendor Reports. |
| Inventory | Dashboard, Product List, Categories, Brands, Units, Barcode, Stock In, Stock Out, Adjustments, Transfers, Stock Count, Warehouses, and inventory Settings (import/export). |
| Production | Production Orders and Recipes & BOM for made or bundled products. |
| Reports | Reports Center plus sales, customer, purchase, payment, expense, inventory, shift, day-end, profit & loss, audit, and staff reports. |
| Staff | Employees, Payroll, Employee Expenses, Advances / Loans, and staff reports. |
| Other | Other Income and Expenses. |
| Setting | General Settings, Company Profile, Tax Center, Payment Methods, Currencies, Units of Measure, POS Layout, Printers, Users & Roles, Shifts, Branches, and Tables. |

Keyboard shortcuts (also listed on the in-app Help page at `/help`):

| Shortcut | Action |
| --- | --- |
| `Alt` + `1` | Open POS |
| `Alt` + `3` | Open transactions |
| `Alt` + `4` | Open bills / held orders |
| `Esc` | Close sidebar on mobile |

## Workflow and Screen Guide

This section shows which screens staff should use for common business workflows. Screen names match the sidebar labels where possible. If your user cannot see a screen, check role and permission settings.

### Main Screen Map

| Screen | Sidebar / URL Path | Main Users | Use This Screen To |
| --- | --- | --- | --- |
| Login | `/login` | All users | Sign in with assigned user account. |
| POS | Create > New Sale (POS), `/pos` | Cashier, Manager | Sell products, hold tickets, select customer, collect payment, print receipt. |
| Sale Receipts | Sales > Sale Receipts, `/sales-receipts` | Cashier, Manager, Accountant | Review paid-at-sale receipts. |
| Sales Orders | Sales > Sales Orders, `/sales-orders` | Sales staff, Manager | Track confirmed customer orders before final invoice/payment. |
| Invoices | Sales > Invoices, `/sales-invoices` | Sales staff, Accountant | Manage customer invoices and open balances. |
| Balance Invoices | Lists > Balance Invoices, `/sales-invoices` | Cashier, Accountant | Find invoices that customers still owe (filter by unpaid/overdue). |
| Sale Invoices | Sales > Sale Invoices, `/sales-invoice-transactions` | Accountant, Manager | Review invoice transactions. |
| Receive Payments | Sales > Receive Payments, `/sales-payments/new` | Cashier, Accountant | Record money received from customers after invoice creation. |
| Customer Repayments | Sales > Customer Repayments, `/sales-payments` | Manager, Accountant | Review customer payment history. |
| Refunds | Sales > Refunds, `/sales-refunds` | Manager, Cashier with permission | Review or process refunded sales. |
| All Sales Activity | Sales > All Sales Activity, `/sales-transactions` | Manager, Accountant | Review every sales transaction in one list. |
| Quotations | Sales > Quotations, `/estimates` | Sales staff, Manager | Prepare price offers before customer approval. |
| Delivery Notes | Sales > Deliveries, `/delivery-notes` | Sales staff, Warehouse | Record delivered goods. |
| Recurring Invoices | Sales > Recurring Invoices, `/recurring-invoices` | Accountant, Manager | Manage repeated customer invoices. |
| Customers | Lists > Customers, `/customers` | Cashier, Sales staff, Accountant | Add customers, review balances, history, notes, and credit. |
| Products | Lists > Products & Services, `/products` | Manager, Inventory staff | Add and edit products, prices, images, SKUs, barcodes, and stock behavior. |
| Product Detail | `/products/:id` | Manager, Inventory staff | Review one product's details, stock, pricing, and history. |
| Price Lists | `/price-lists` | Manager | Maintain special prices for customer groups, wholesale, or promotions. |
| Modifiers | `/modifiers` | Manager | Manage product options such as size, sugar level, or topping. |
| Composites | `/composites` | Manager | Manage bundles and composite products. |
| Inventory | Inventory > Dashboard, `/inventory` | Manager, Inventory staff | Review stock status, low stock, value, and movements. |
| Stock Levels | Inventory > Stock In / Stock Out, `/inventory/stock-levels` | Inventory staff | Check current stock by product and location. |
| Stock Adjustments | Inventory > Adjustments, `/inventory/stock-adjustments` | Manager, Inventory staff | Correct stock with approved reason. |
| Stock Count | Inventory > Stock Count, `/inventory/count` | Inventory staff | Compare physical count to system stock. |
| Inventory History | `/inventory/history` | Manager, Inventory staff | Review stock movement history. |
| Transfers | Inventory > Transfers, `/transfers` | Inventory staff | Move stock between branches or warehouses. |
| Import / Export | Inventory > Settings, `/import-export` | Admin, Manager | Import or export product and stock data. |
| Vendors | Purchases > Vendor List, `/suppliers` | Purchasing staff, Accountant | Add suppliers and review supplier records. |
| Purchase Orders | Purchases > Purchase Orders, `/purchases/orders` | Purchasing staff, Manager | Request products from suppliers. |
| Purchase Receipts | `/purchases/receipts` | Purchasing staff | Record goods received against purchase orders. |
| Supplier Bills | Purchases > Bills, `/purchases/bills` | Purchasing staff, Accountant | Record supplier invoices and payable amounts. |
| Pay Bills | Purchases > Pay Bills, `/purchases/payments` | Accountant, Owner | Pay supplier debt. |
| Vendor Credits | Purchases > Vendor Credits, `/purchases/returns` | Purchasing staff, Accountant | Record supplier returns, credits, or refunds. |
| RFQs | `/purchases/rfqs` | Purchasing staff | Request quotations from suppliers before ordering. |
| Expenses | Purchases > Expenses, `/expenses` | Accountant, Manager | Record business expenses. |
| Other Income | Other > Other Income, `/other-income` | Accountant, Owner | Record non-sale income. |
| Cash Drawer | `/cashdrawer` | Cashier, Manager | Record cash in/out and review drawer activity. |
| Shifts | Setting > Shifts, `/shifts` | Cashier, Manager | Review open/closed shifts and shift status. |
| Day End | Reports > Day-End Summary, `/reports/day-end` | Manager, Owner, Accountant | Review daily totals before closing business day. |
| Shift Reports | Reports > Shift Report, `/reports/shifts` | Manager, Owner | Review shift totals and variances. |
| Reports Hub | Reports > Reports Center, `/reports` | Manager, Owner, Accountant | Open sales, customer, purchase, inventory, finance, audit, and staff reports. |
| Finance | `/finance` | Accountant, Owner | Review receivables, payables, income, expenses, and financial summary. |
| Employees | Staff > Employees, `/employees` | Manager, HR, Owner | Manage employee records. |
| Employee Expenses | Staff > Employee Expenses, `/employee-expenses` | Manager, Accountant | Record staff-related expenses. |
| Advances / Loans | Staff > Advances / Loans, `/employee-advances` | Manager, Accountant | Record staff salary advances and repayments. |
| Payroll | Staff > Payroll, `/payroll` | Accountant, Owner | Create, approve, and mark payroll as paid. |
| Settings | Setting > General Settings, `/settings` | Owner, Admin | Configure business rules, tax, company profile, payment methods, units, printers, and POS layout. |
| Users | Setting > Users & Roles, `/users` | Owner, Admin | Manage staff accounts, roles, status, and permissions. |
| Branches | Setting > Branches, `/stores` | Owner, Admin | Manage locations and stock/reporting separation. |
| Tables | Setting > Tables, `/tables` | Owner, Admin | Manage restaurant or table-based sale areas. |
| QR Menu | `/qr-menu` | Owner, Manager | Configure the customer-facing QR menu. |
| Customer Display | `/customer-display` | Cashier | Show sale details on a customer-facing screen. |
| Help | `/help` | All users | Review modules, shortcuts, and roadmap. |

### Workflow 1: Normal Counter Sale

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Login | Cashier signs in. | User session starts. |
| 2 | POS | Open shift if required. | Drawer is linked to cashier and store. |
| 3 | POS | Search/scan products and add to cart. | Cart total is calculated. |
| 4 | POS | Select customer if needed. | Sale is linked to customer history. |
| 5 | POS | Select Pay and choose payment method. | Payment is recorded. |
| 6 | Receipt Preview / Invoice View | Print or share receipt. | Customer receives proof of sale. |
| 7 | Sale Receipts / All Sales Activity | Review transaction if needed. | Sale can be found later for audit or refund. |

Flow:

```text
Login -> POS -> Open Shift -> Add Products -> Pay -> Receipt -> Sale Receipts
```

### Workflow 2: Credit Sale and Later Collection

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Customers | Confirm customer exists and credit is allowed. | Customer account is ready. |
| 2 | Sales Invoices or POS | Create invoice or credit sale. | Customer balance increases. |
| 3 | Invoices / Balance Invoices | Review outstanding balance. | Collection team knows what is owed. |
| 4 | Receive Payments | Record partial or full payment. | Customer balance decreases. |
| 5 | Customer Detail | Review Account History / Open Balance. | Balance can be explained clearly. |

Flow:

```text
Customer -> Invoice -> Balance Invoice -> Receive Payment -> Customer Ledger
```

### Workflow 3: Quotation to Customer Invoice

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Quotations | Create quotation with products, quantities, and price. | Customer receives offer. |
| 2 | Quotation Preview | Review and send/print. | Customer can approve. |
| 3 | Sales Orders or Invoices | Convert or recreate approved quotation as order/invoice. | Approved sale is recorded. |
| 4 | Receive Payments | Collect deposit or final payment. | Balance is paid or reduced. |
| 5 | Delivery Notes | Record delivery if goods are delivered later. | Fulfillment is tracked. |

Flow:

```text
Quotation -> Approval -> Sales Order / Invoice -> Payment -> Delivery Note
```

### Workflow 4: Inventory Replenishment

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Inventory / Low Stock Report | Review low-stock and out-of-stock products. | Purchase need is identified. |
| 2 | Vendors | Confirm supplier details. | Supplier is ready for purchase. |
| 3 | Purchase Orders | Create order for needed items. | Supplier request is recorded. |
| 4 | Purchase Receipts / Supplier Bills | Record received products and supplier invoice. | Stock and payable are updated. |
| 5 | Pay Bills | Pay supplier when due. | Supplier balance decreases. |
| 6 | Stock Levels | Confirm stock quantity. | Inventory is ready for sale. |

Flow:

```text
Low Stock -> Purchase Order -> Receive Goods / Bill -> Pay Supplier -> Stock Levels
```

### Workflow 5: Stock Correction

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Stock Levels | Check system quantity. | Current system stock is known. |
| 2 | Stock Count | Count physical stock. | Difference is identified. |
| 3 | Stock Adjustments | Enter adjustment with reason. | Stock is corrected. |
| 4 | Inventory History / Stock Movement Report | Review movement. | Audit trail explains the correction. |

Flow:

```text
Stock Levels -> Physical Count -> Stock Adjustment -> Stock Movement Report
```

### Workflow 6: End of Shift and End of Day

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | POS / Bills | Complete, hold, or void unfinished tickets. | Close-shift blockers are cleared. |
| 2 | Cash Drawer | Review cash in/out and cash payments. | Drawer activity is checked. |
| 3 | POS / Shifts | Close shift and enter counted cash. | Expected cash and variance are calculated. |
| 4 | Shifts | Manager approves variance if required. | Shift is finalized. |
| 5 | Day End Report | Review total sales, payments, refunds, expenses, and credit. | Business day is verified. |
| 6 | Reports Hub | Export reports if needed. | Accounting records are ready. |

Flow:

```text
Finish Tickets -> Cash Drawer -> Close Shift -> Approve Variance -> Day End -> Reports
```

### Workflow 7: Payroll with Employee Advance Deduction

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Employees | Confirm employee is active and salary is correct. | Employee can be included in payroll. |
| 2 | Advances / Loans | Record advance with payroll deduction method if needed. | Open advance balance is tracked. |
| 3 | Payroll | Create payroll run and generate lines. | Employee pay lines are created. |
| 4 | Payroll Detail | Review base pay, bonus, deductions, and advance deduction. | Net pay is calculated. |
| 5 | Payroll Detail | Approve payroll. | Payroll is locked for review. |
| 6 | Payroll Detail | Mark paid. | Payroll is final and advances are repaid. |

Flow:

```text
Employee -> Advance -> Payroll Run -> Generate Lines -> Approve -> Mark Paid
```

### Workflow 8: Manager Daily Review

| Step | Screen | Action | Result |
| --- | --- | --- | --- |
| 1 | Reports > Sales Summary | Review sales total and discounts. | Revenue is checked. |
| 2 | Reports > Payment In / Out | Compare cash, KHQR, bank, card, refunds, and payments. | Money movement is checked. |
| 3 | Reports > Shift Report | Review cash variance by cashier. | Cash issues are identified. |
| 4 | Reports > Outstanding / Aging | Review unpaid customer balances. | Collection work is planned. |
| 5 | Inventory / Low Stock Report | Review low stock and out-of-stock items. | Purchase or transfer action is planned. |
| 6 | Reports > Profit & Loss or Finance | Review expenses and profit. | Owner/accountant gets business picture. |

Flow:

```text
Sales Summary -> Payment In/Out -> Shifts -> Customer Aging -> Low Stock -> Profit/Loss
```

## Daily Cashier Workflow

### Start of Day

1. Log in with your assigned user account.
2. Open the POS screen.
3. If shift control is enabled, select Open Shift.
4. Select the store if required.
5. Count the cash float in the drawer.
6. Enter the opening cash amount.
7. Confirm the shift is open before accepting payments.
8. Check receipt printer, barcode scanner, payment terminal, and internet connection if used.

### During the Day

1. Search or scan products.
2. Add items to the cart.
3. Confirm quantity, price, discounts, customer, and notes.
4. Choose whether the customer pays now or later.
5. Complete payment, create an invoice, or hold the ticket.
6. Give the receipt or invoice to the customer.
7. Record refunds, cash drawer movements, and customer payments as soon as they happen.

### End of Day

1. Finish, hold, or void unfinished tickets.
2. Count cash in the drawer.
3. Close the shift.
4. Enter counted cash.
5. Review expected cash, counted cash, and variance.
6. Ask a manager to approve variance or override unfinished tickets if needed.
7. Print or save the shift summary.
8. Confirm the Day End and Shift reports.

## POS Sales

Use POS for fast counter sales, retail sales, restaurant/table sales, and paid-at-sale receipts.

### Create a Normal Paid Sale

1. Go to Create > New Sale (POS) or press `Alt` + `1`.
2. Search by product name, SKU, barcode, or category.
3. Select each product to add it to the cart.
4. Adjust quantity if needed.
5. Apply line discount or invoice discount only when authorized.
6. Select customer if the sale should be linked to a customer account.
7. Select Pay.
8. Choose payment method such as Cash, KHQR, bank transfer, card, or split payment.
9. Confirm amount received and change.
10. Complete payment.
11. Print, preview, or share the receipt.

### Hold and Resume a Sale

Use Hold when the customer is not ready to pay or an order must wait.

1. Add items to the cart.
2. Select Hold.
3. Add a clear note, table, or customer if useful.
4. Later, open held bills or drafts (`Alt` + `4`).
5. Resume the correct ticket.
6. Complete payment, convert to invoice, or void it.

Held tickets do not count as paid sales. They appear as a warning during close-shift precheck but do not block closing.

### Void a Sale

Use Void only when the sale should not count.

1. Open the transaction or current sale.
2. Select Void.
3. Enter a clear reason.
4. Get manager approval if required.
5. Confirm that the sale status is Void.

Do not void a completed sale when the correct business action is a refund or credit note.

### Refund a Sale

Use Refund when money is returned to the customer after a completed sale.

1. Open Sales > Refunds or the original transaction.
2. Select the sale to refund.
3. Choose full or partial refund where supported.
4. Confirm returned items and amount.
5. Select the refund payment method.
6. Save and print the refund record.

Refunds reduce cash or payment totals. Depending on configuration, stock and customer balance may also be updated.

### Offline or Slow Connection

The POS keeps an offline queue when the connection drops. If the system shows offline or queue messages:

1. Continue only if the business allows offline operation.
2. Confirm every queued order before letting the customer leave.
3. Do not refresh repeatedly during payment confirmation.
4. When internet returns, open the Offline Queue panel and use Retry to sync queued transactions. The system confirms how many sales were synced.
5. If a transaction is uncertain, check All Sales Activity before creating it again.

## Customer Accounts and Credit

Customer balance answers one question:

```text
How much does this customer still owe the business?
```

### Customer Money Flow

| Business Event | Cash Movement | Customer Balance |
| --- | ---: | ---: |
| Sale receipt paid now | Cash increases | No balance remains |
| Sale invoice or credit sale | No cash yet, or partial cash | Balance increases or remains |
| Customer payment | Cash increases | Balance decreases |
| Refund | Cash decreases | Customer receives money back |
| Credit note | No cash movement | Balance decreases |
| Debit note | No cash movement | Balance increases |
| Opening balance | No cash movement | Balance increases |
| Write-off | No cash received | Balance decreases as business loss |

### Create or Update a Customer

1. Go to Lists > Customers or Create > New Customer.
2. Enter customer name, phone, address, email, and type if available.
3. Set credit limit only when approved by management.
4. Save the customer.
5. Use the customer detail page to review balance, invoices, payments, refunds, notes, and account history.

### During a Sale

Ask:

```text
Is the customer paying now or later?
```

If paying now, use POS or Sale Receipt.

If paying later, create a Sale Invoice so the customer balance is tracked.

If paying part now and part later, create an invoice with the deposit or partial payment recorded.

### Receive Customer Payment

1. Go to Sales > Receive Payments.
2. Select the customer.
3. Select the invoice or open balance items being paid.
4. Enter the amount received.
5. Select payment method.
6. Save.
7. Confirm the customer balance decreased.

### Customer Detail Tabs

| Tab | Use It For |
| --- | --- |
| Overview | Quick balance, sales, payments, credit, contact, and aging summary. |
| Sales Receipts | Paid-at-sale transactions. |
| Invoices | Customer bills, unpaid invoices, partial invoices, paid invoices, and overdue invoices. |
| Customer Payments | Later payments against invoices or opening balances. |
| Refunds | Money returned to the customer. |
| Adjustments | Opening balances, debit notes, credit notes, and balance corrections. |
| Open Balance | What should be collected now. |
| Account History / Ledger | Full explanation of why the balance is what it is. |
| Notes | Internal follow-up notes and promises to pay. |

## Sales Documents

Use the correct document type so reports and customer balances stay accurate.

| Document | Use When |
| --- | --- |
| Sale Receipt | Customer pays now. |
| Sale Invoice | Customer will pay later or pays partly now. |
| Sales Order | Customer order is confirmed but may not be fulfilled or invoiced yet. |
| Quotation / Estimate | Customer asks for price before approval. |
| Delivery Note | Goods are delivered and delivery needs to be recorded. |
| Recurring Invoice | Same customer needs repeated invoice on a schedule. |
| Refund | Business returns money to customer. |

### Quotation to Invoice Flow

1. Go to Sales > Quotations.
2. Create a new quotation.
3. Add customer, products, quantities, prices, and terms.
4. Save or preview.
5. When customer approves, convert or recreate as a sales order/invoice according to the configured workflow.
6. Collect payment when due.

### Invoice Collection Flow

1. Go to Sales > Invoices or Lists > Balance Invoices.
2. Filter unpaid or overdue invoices.
3. Open the invoice.
4. Receive payment.
5. Confirm status changes to paid or partially paid.

### Recurring Invoices

Use recurring invoices for memberships, regular service fees, rental, maintenance, or monthly charges.

1. Go to Sales > Recurring Invoices.
2. Create a template.
3. Select customer, items, amount, schedule, and start date.
4. Review generated invoices regularly.
5. Collect payments like normal invoices.

## Cash Drawer and Shifts

Shift control connects the cashier, store, opening cash, sales, refunds, cash movements, counted cash, and variance.

### Shift Required vs Optional

The business setting `Require Shift for Sales` controls whether cashiers must open a shift before selling. It is enabled by default.

Recommended production setting:

```text
Settings > General > Require Shift for Sales = On
```

When shift is optional, sales can be completed without an open shift, but shift cash reports will not include sales that were not attached to a shift.

### Cash Calculation

Expected cash is calculated as:

```text
Opening Cash
+ Cash Sales
- Cash Refunds
+ Cash In / Paid In
- Cash Out / Paid Out
= Expected Cash
```

Variance is:

```text
Counted Cash - Expected Cash
```

### Cash In and Cash Out

Use Cash Drawer for non-sale cash movements.

Examples of Cash In:

- Owner adds extra float.
- Customer payment is recorded as cash outside normal POS flow.
- Cash correction approved by manager.

Examples of Cash Out:

- Small petty cash payment.
- Cash removed from drawer and deposited.
- Approved drawer correction.

Always enter a clear reason.

### Close-Shift Precheck

Before closing a shift, the system checks for:

- Held tickets (warning only — they do not block closing).
- Draft or in-progress tickets (these block closing).
- Outstanding credit amount.
- Cash movements and refunds.

If in-progress tickets remain:

- A manager or owner closing the shift can override automatically; a reason is recorded.
- A cashier cannot close until the tickets are resolved, or a manager enters their own email and password on the cashier's screen together with an override reason (force close).

### Variance Approval

If counted cash is different from expected cash:

1. Recount the drawer.
2. Review cash payments, refunds, and cash in/out.
3. Check if any transaction was entered with the wrong payment method.
4. Enter the counted cash.
5. If the variance (over or short) is more than 10.00, approval is required:
   - A manager or owner closing their own shift is approved automatically.
   - A cashier's shift moves to Pending Approval until a manager or owner approves or rejects it with a reason.

## Products, Prices, and Inventory

### Product Setup

Use Products for items and services that can be sold, purchased, stocked, or reported.

Required product information usually includes:

- Product name.
- SKU or barcode.
- Category.
- Unit.
- Sale price.
- Cost where applicable.
- Stock tracking setting.
- Tax setting where applicable.
- Image where useful.

### Categories, Units, Modifiers, and Price Lists

| Module | Use It For |
| --- | --- |
| Categories | Group products for search, reports, and POS browsing. |
| Units | Define sale, purchase, and stock units such as each, box, kg, or bottle. |
| Modifiers | Add options such as size, sugar level, topping, preparation, or service variant. |
| Price Lists | Maintain special prices for customer groups, wholesale, promotions, or alternate pricing. |

### Stock Levels

Use Inventory > Stock In / Stock Out (Stock Levels) to answer:

- How many units are available?
- Which products are low stock?
- Which products are out of stock?
- What is the stock value?
- What moved in or out?

### Stock Adjustment

Use Stock Adjustment when physical stock does not match system stock.

1. Go to Inventory > Adjustments.
2. Select product and branch/warehouse.
3. Enter adjustment quantity.
4. Choose reason such as count correction, damage, expiry, loss, or internal use.
5. Save.
6. Review stock movement history.

### Stock Count

1. Go to Inventory > Stock Count.
2. Count actual physical stock.
3. Compare physical count with system quantity.
4. Record differences.
5. Review variance.
6. Submit only after manager review.

### Stock Transfers

Use Transfers when moving stock between branches or warehouses.

1. Go to Inventory > Transfers.
2. Select source and destination.
3. Add products and quantities.
4. Confirm transfer.
5. Verify both locations show the correct stock after completion.

### Import and Export

Use Inventory > Settings (Import / Export) to bulk-import products or export product and stock data. Verify a small test file first, and back up before a large import.

## Purchasing and Supplier Bills

### Vendor Setup

1. Go to Purchases > Vendor List or Lists > Vendors.
2. Create vendor with name, phone, address, contact person, and payment terms.
3. Add supplier catalog items where available.
4. Save before creating purchase documents.

### Purchase Order Flow

Use Purchase Orders to request goods from a supplier before receiving a bill. Use RFQs first if you need supplier quotations before ordering.

1. Go to Purchases > Purchase Orders.
2. Create a purchase order.
3. Select vendor.
4. Add products, quantities, costs, and expected date.
5. Save or send to supplier.
6. When goods arrive, record a purchase receipt or create a supplier bill depending on your workflow.

### Supplier Bill Flow

Use Bills when the supplier has charged the business.

1. Go to Purchases > Bills or Create > New Bill.
2. Select supplier.
3. Enter bill date, reference number, due date, and items.
4. Confirm quantities and costs.
5. Attach supplier invoice image or file if supported.
6. Save.
7. Pay immediately or leave as outstanding.

### Pay Supplier Bills

1. Go to Purchases > Pay Bills.
2. Select supplier or open bill.
3. Enter payment amount.
4. Select payment method.
5. Save.
6. Confirm supplier outstanding balance decreased.

### Vendor Credits and Returns

Use Vendor Credits when goods are returned to supplier or supplier gives a refund/credit.

1. Go to Purchases > Vendor Credits.
2. Select supplier.
3. Select bill or products if applicable.
4. Enter returned quantity or credit amount.
5. Save.
6. Confirm stock and supplier balance update correctly.

## Expenses, Other Income, and Finance

### Expenses

Use Expenses for costs already paid or costs that should be recorded outside supplier stock purchases.

Examples: rent, utilities, transport, staff meals, cleaning, marketing, and bank fees.

Steps:

1. Go to Purchases > Expenses or Other > Expenses.
2. Create a new expense.
3. Select date, category, amount, payment method, and note.
4. Attach receipt where available.
5. Save.

### Other Income

Use Other Income for income that is not from product sales.

Examples: rental income, service charges not sold through POS, supplier rebates, and miscellaneous income.

Steps:

1. Go to Other > Other Income.
2. Select category.
3. Enter amount, date, payer, payment method, and note.
4. Save.

### Finance Page

Use Finance (`/finance`) to review money movement, receivables, payables, income, expenses, and business totals. Accountants and owners should use this together with Reports > Profit & Loss, Payment In / Out, Expense Report, and Day-End Summary.

## Production, Bundles, and Tables

### Production

Use Production when raw materials are consumed to create finished goods. Recipes and bills of materials (BOM) are managed under Production > Recipes & BOM.

Typical flow:

1. Create or review recipe.
2. Start production order.
3. Add finished product quantity.
4. Confirm raw material usage.
5. Complete production.
6. Review stock movements for raw materials and finished goods.

### Bundles and Composites

Use Composites when one sellable product is made from multiple products or components.

Examples: gift sets, meal combos, package services, and product bundles.

### Tables

Use Tables for restaurant or table-based operations.

1. Admin creates tables in Setting > Tables.
2. Cashier selects table during sale.
3. Orders can be held by table.
4. Cashier resumes table ticket when customer pays.

### QR Menu and Customer Display

- QR Menu (`/qr-menu`) lets customers browse the menu from their phone via a QR code.
- Customer Display (`/customer-display`) shows the current sale on a second, customer-facing screen at the counter.

## Staff, Advances, and Payroll

### Employees

Use Staff > Employees for employee records.

Recommended fields: name, phone, role or department, salary or wage information, employment status, start date, and notes.

### Employee Expenses

Use Employee Expenses for staff-related reimbursements or costs.

1. Go to Staff > Employee Expenses.
2. Select employee.
3. Enter amount, category, date, and note.
4. Save.
5. Review in staff or expense reports.

### Employee Advances

Use Staff > Advances / Loans when the business gives money to an employee before salary payment.

Repayment methods:

| Method | Meaning |
| --- | --- |
| `PAYROLL_DEDUCTION` | Deduct from payroll automatically when the payroll run is marked paid. This is the default. |
| `MANUAL` | Repayment is handled manually and recorded separately. |

Steps:

1. Go to Staff > Advances / Loans.
2. Create a new advance.
3. Select employee.
4. Enter date, amount, repayment method, installment count, and note.
5. Save.
6. Review open advance balance before payroll.

### Payroll

Payroll runs follow this lifecycle:

```text
DRAFT -> APPROVED -> PAID
```

Only Draft runs can be edited, regenerated, or deleted. Marking a Draft run as paid approves it automatically in the same step, so always review lines before selecting Mark Paid.

Create payroll run:

1. Go to Staff > Payroll.
2. Select New Run.
3. Enter period start, period end, and pay date.
4. Save.
5. Open the run.
6. Generate lines for active employees.
7. Review base pay, bonus, deductions, advance deduction, and net pay.
8. Save line changes.

Approve payroll:

1. Confirm all employee lines are correct.
2. Select Approve.
3. Confirm total net amount.
4. The system records approver and approval time.

Mark payroll paid:

1. Open an Approved payroll run.
2. Select Mark Paid.
3. Confirm payment.
4. The system records paid time.
5. Payroll-deduction advances are repaid according to line deductions.

Net pay formula:

```text
Base Pay + Bonus - Deductions - Advance Deduction = Net Pay
```

## Reports

Reports should be reviewed daily by managers and regularly by owners/accountants. Open them from Reports > Reports Center.

### Core Daily Reports

| Report | Use It For |
| --- | --- |
| Day-End Summary | Daily sales, payments, cash, credit, expenses, and closing review. |
| Shift Report | Cashier shift totals, expected cash, counted cash, and variance. |
| Sales Summary | Gross sales, discounts, tax, net sales, and trends. |
| Payment In / Out | Cash, bank, KHQR, card, customer payments, supplier payments, refunds, and money movement. |
| Sales Detail | Transaction-level sale detail. |
| Owner EOD | Owner-level end-of-day review. |

### Sales and Customer Reports

Sales by product, sales by customer, customer sales, sales by category, sales by salesperson, daily sales, discount report, tax/VAT report, sales trends, customer outstanding, customer aging, customer collection, customer statement, customer credit limit, customer sales trend, customer returns, inactive customers, customer geographic, top customers, customer activity, and customer profitability.

### Purchase and Vendor Reports

Purchase summary, vendor list, purchases by vendor, purchases by product, vendor outstanding, vendor aging, and top vendors.

### Inventory Reports

Stock summary, inventory valuation, stock movement, low stock, out of stock, fast/slow moving, inventory variance, stock count variance, warehouse transfer, stock adjustment report, and price change audit.

### Finance and Audit Reports

Expense report, profit & loss, profit & loss detail, payment report, audit trail, activity log, deleted transactions, login history, cash adjustment, financial adjustment, approval history, user permission changes, device session log, API integration log, error log, and data change history.

### Staff Reports

Employee master, headcount, department salary cost, employee loan/advance, employee expense, and attendance, turnover, leave, and late/early leave reports where configured.

### Using Filters and Exports

1. Open the report.
2. Select date range.
3. Select store, cashier, customer, supplier, product, category, or status if available.
4. Apply filter.
5. Review totals before exporting.
6. Export CSV/PDF only after confirming the report period.

## Settings and Administration

Settings are usually limited to Owner, Admin, or system administrator roles.

### General Settings

Use Setting > General Settings for business controls such as:

- Default language.
- Default currency.
- Require Shift for Sales (recommended On for production).
- Receipt/invoice behavior.
- Business workflow preferences.

### Company Profile

Use Setting > Company Profile for business name, address, phone, email, tax ID, and logo or branding where supported.

This information appears on receipts, invoices, quotations, and reports.

### Tax Center

Use Setting > Tax Center for:

- VAT or tax rate.
- Tax-inclusive or tax-exclusive pricing.
- Tax labels.
- Reporting configuration.

Only authorized staff should change tax settings.

### Payment Methods

Use Setting > Payment Methods to manage Cash, KHQR, bank transfer, card, credit, and other custom methods.

Make sure payment methods used by cashiers match accounting and bank reconciliation needs.

### Units and Currencies

Use Units of Measure for item measurement and Currencies for money display. Update these before creating many products because products and reports depend on consistent units and currency.

### Printers and POS Layout

Use Printers to configure receipt printing. Use POS Layout to adjust the counter workflow and screen behavior according to business preference.

### Branches, Users, and Tables

| Module | Use It For |
| --- | --- |
| Branches | Business locations, stock locations, and reporting separation. |
| Users & Roles | Staff login accounts, roles, active status, and permissions. |
| Tables | Restaurant table list and table-based POS flow. |

### User Management

Create a user:

1. Go to Setting > Users & Roles.
2. Select New User.
3. Enter name, email, and role.
4. Set temporary password.
5. Assign permissions if custom permissions are used.
6. Save.
7. Ask the user to change password if the deployment supports it.

Deactivate a user:

1. Open the user.
2. Change status to inactive.
3. Save.
4. Do not delete users needed for audit history.

## End-of-Day Checklist

### Cashier Checklist

- All sales are completed, held, or voided.
- All refunds are recorded.
- All cash in/out movements have reasons.
- Customer payments received during shift are recorded.
- Drawer cash is counted carefully.
- Shift is closed.
- Variance is reviewed and explained.
- Receipt printer and payment terminal are ready for next shift.

### Manager Checklist

- Review open or held tickets.
- Review cash variance and approve only with reason.
- Approve any shifts in Pending Approval status.
- Review shift report.
- Review day-end report.
- Check refunds and voids.
- Check discounts.
- Check unpaid invoices and customer collections.
- Check low stock and out-of-stock items.
- Confirm backup or sync process is healthy if you are responsible for operations.

### Owner or Accountant Checklist

- Review sales totals against cash/bank/KHQR/card collections.
- Review customer outstanding and aging.
- Review supplier outstanding.
- Review expenses and other income.
- Review profit & loss.
- Review payroll or advances if payroll was processed.
- Export required reports for accounting records.

## Troubleshooting

### Cannot Log In

Check:

- Email is correct.
- Password is correct.
- User account is active.
- Browser has internet or local network access.
- Backend service is running.

If still blocked, ask an admin or owner to reset the account.

### Menu Item Missing

Likely causes:

- Your role does not have permission.
- The feature is hidden for your account.
- You are in the wrong environment.

Ask an owner/admin to check user role and permissions.

### Cannot Pay in POS

Check:

- Cart has at least one item.
- Shift is open if required (Require Shift for Sales is On by default).
- Product has valid price.
- Product is in stock or manager override is allowed.
- Payment amount is correct.
- Network is available or offline queue is allowed.

### Cannot Close Shift

Check:

- In-progress or draft tickets remain — complete, hold, or void them first.
- A cashier force-closing needs a manager's email, password, and an override reason.
- Variance over 10.00 puts a cashier's shift into Pending Approval — a manager or owner must approve it before it is final.

### Product Does Not Appear

Check:

- Product is active.
- Product name, SKU, or barcode is correct.
- Product category filter is not hiding it.
- Product belongs to the correct branch or stock location if configured.
- User has product/POS permission.

### Stock Looks Wrong

Check:

- Recent sales.
- Recent stock adjustments.
- Supplier bills or goods receipts.
- Stock transfers.
- Production orders.
- Refunds or returns.
- Stock count records.

Use Inventory > History or the Stock Movement report before making another adjustment.

### Customer Balance Looks Wrong

Check:

- Customer invoices.
- Customer payments.
- Refunds.
- Opening balance.
- Debit notes and credit notes.
- Write-offs.
- Account history ledger.

Do not manually adjust balance until the ledger has been reviewed.

### Cash Variance

Check:

- Opening cash.
- Cash sale payments.
- Non-cash payments accidentally entered as cash.
- Refunds.
- Cash in/out.
- Customer payments.
- Held or draft tickets.
- Manual drawer removals.

Recount the drawer before requesting approval.

### Receipt or Invoice Printing Fails

Check:

- Printer is powered on.
- Printer has paper.
- Device is connected to the correct printer.
- Printer settings are configured.
- Browser print dialog is not blocked.
- Receipt preview loads correctly.

### Page Is Slow or Frozen

Try:

1. Wait for loading to finish.
2. Save or confirm current transaction status before refreshing.
3. Check internet or local network.
4. Refresh once.
5. Log out and log back in.
6. Report the exact page, time, user, and action to support.

## Good Operating Practices

- Use each staff member's own login. Do not share accounts.
- Open and close shifts on time.
- Select the correct payment method every time.
- Use customer accounts for credit, invoices, and collections.
- Use Sale Receipt for paid-now sales and Sale Invoice for pay-later sales.
- Record refunds instead of deleting or hiding mistakes.
- Use void only when the sale should not count.
- Add clear reasons for discounts, voids, refunds, cash movements, and adjustments.
- Keep product names, units, SKUs, barcodes, and categories consistent.
- Review low stock daily.
- Reconcile cash, bank, KHQR, and card totals every day.
- Keep settings changes limited to trained admins.
- Deactivate former staff accounts immediately.
- Review audit and activity reports regularly.
