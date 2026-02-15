# SA PACK

## Modules
- Auth & RBAC: JWT login, roles OWNER/MANAGER/CASHIER/ACCOUNTANT/ADMIN
- Security: password reset tokens, login audit, brute-force lockout, device/terminal binding
- Permissions: per-role permission matrix, permission-based UI visibility
- Settings: business profile, tax, currency, language, invoice settings
- Catalog: categories, products, product images
- Inventory: stock items, stock movements, valuation
- POS: sales, discounts, taxes, hold/resume, void, pay, refund
- Payments: split payments, partials, refund as negative payment
- Customers: CRM + credit accounts
- Shifts: open/close, cash variance
- Reports: daily summary, top products, cashier performance, payment breakdown
- Suppliers & Purchases: supplier CRUD, purchase receive/pay
- Multi-store: stores list, stock transfers between stores
- Audit Logs: key actions persisted in `audit_logs`

## Core Flows
1. Login -> JWT
2. Open Shift -> Cashier sets opening cash
3. Create Sale -> Draft
4. Pay -> payments recorded, stock adjusted on PAID
5. Close Shift -> variance check

## Offline-First Strategy (MVP-lite)
- If `/api/pos/sales` or `/pay` fails, queue sale draft in localStorage
- Provide retry button to sync queued drafts when online
- Idempotency: clientRef prevents duplicate sales on retry
- Device registry: terminalId saved on login
