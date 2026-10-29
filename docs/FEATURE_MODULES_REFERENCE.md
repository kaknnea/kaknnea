# KAKNNEA POS — Feature Modules Reference

> Generated 2026-06-07 from codebase analysis

## Architecture Overview

Three applications sharing one MySQL database:
- **Spring Boot Backend** — REST API (46 controllers)
- **Angular Admin Panel** — Web management UI (27 feature modules)
- **Flutter POS App** — Mobile/tablet POS terminal

---

## 1. Backend API Modules

### Core POS (`/api/pos/sales`)
| Method | Endpoint | Permission |
|--------|----------|-----------|
| POST | `/api/pos/sales` | PERM_POS_SALE |
| PUT | `/{id}` | PERM_POS_SALE |
| GET | `/{id}` | PERM_POS_SALE |
| POST | `/{id}/pay` | PERM_POS_SALE |
| POST | `/{id}/hold` | PERM_POS_SALE |
| PUT | `/{id}/resume` | PERM_POS_SALE |
| PUT | `/{id}/void` | PERM_POS_SALE |
| POST | `/{id}/refund` | PERM_POS_REFUND |
| POST | `/{id}/credit` | PERM_POS_SALE |
| POST | `/{id}/repayments` | PERM_POS_SALE |
| GET | `/{id}/receipt` | PERM_POS_SALE |
| GET | `/{id}/invoice.pdf` | PERM_POS_SALE |
| POST | `/{id}/email` | PERM_POS_SALE |
| GET | `/active-shift` | PERM_POS_SALE |
| GET | `/list` | PERM_POS_SALE + roles |

### Customers (`/api/customers`)
Full CRUD + credit accounts, allocations, adjustments, collections

### Products & Inventory
- **Products** (`/api/products`): CRUD, images, bundles, barcode
- **Categories** (`/api/categories`): Category CRUD
- **Inventory** (`/api/inventory`): Stock levels, stock-in, adjust, count, valuation, movements
- **Price Lists** (`/api/price-lists`): Price lists + items
- **Modifiers** (`/api/modifiers`): Modifier groups/options
- **Stock Transfers** (`/api/stock-transfers`): Inter-store transfers

### Purchasing (10 controllers)
| Module | API Base |
|--------|----------|
| Purchase Orders | `/api/purchase-orders` |
| RFQs | `/api/purchase-rfqs` |
| Goods Receipts | `/api/goods-receipts` |
| Supplier Invoices | `/api/supplier-invoices` |
| Supplier Payments | `/api/supplier-payments` |
| Purchase Returns | `/api/purchase-returns` |
| Purchase Attachments | `/api/purchase-attachments` |
| Purchase Activities | `/api/purchase-activities` |
| Purchasing Insights | `/api/purchasing-insights` |
| Legacy Purchases | `/api/purchases` (deprecated) |

### Production (`/api/production`)
Production orders, recipes, recipe lines

### Employees & Payroll (`/api/employees`)
CRUD + expenses, advances, payroll runs, payroll lines

### Finance
- **Expenses** (`/api/expenses`): Expense CRUD + categories
- **Other Income** (`/api/other-income`): Non-sale income + categories
- **Finance** (`/api/finance`): Financial accounts overview

### Reports (`/api/reports`)
- Daily report, Z-report PDF, sales report, sales summary
- 50+ report kinds via `ReportService` (sales, purchasing, inventory, customer, employee, audit)

### Settings (`/api/settings`)
Company profile, tax, payment methods, units, currencies, invoice settings, system settings

### Auth (`/api/auth`)
Login, register, refresh token, forgot/reset password, aliases

### Admin
- **Users** (`/api/users`): User CRUD
- **Roles** (`/api/roles`): Role + permission management
- **Stores** (`/api/stores`): Multi-branch management
- **Tables** (`/api/tables`): Restaurant tables
- **Shifts** (`/api/shifts`): Cashier shift management
- **Delivery Notes** (`/api/delivery-notes`): Delivery tracking
- **Recurring Invoices** (`/api/recurring-invoices`): Templates & generation

---

## 2. Angular Admin Panel Routes

### POS & Transactions
| Route | Component | Description |
|-------|-----------|-------------|
| `/pos` | PosPageComponent | Full POS terminal |
| `/cashdrawer` | CashdrawerPageComponent | Cash drawer management |
| `/salehistory` | TransactionsPageComponent | Sale history |
| `/draftsale` | BillsPageComponent | Draft/held bills |

### Sales Orders & Invoicing
| Route | Description |
|-------|-------------|
| `/sales-orders` | Sales order list |
| `/sales-orders/new` | Create sales order |
| `/sales-orders/:id/edit` | Edit sales order |
| `/sales-receipts` | Sales receipts list |
| `/sales-receipts/new` | Create receipt |
| `/sales-invoices` | Sales invoices list |
| `/sales-invoices/new` | Create invoice |
| `/sales-payments` | Payment transactions |
| `/sales-payments/new` | Receive payment |
| `/sales-refunds` | Refund transactions |
| `/invoice/:id` | Public invoice view |

### Products & Inventory
| Route | Description |
|-------|-------------|
| `/products` | Product list |
| `/products/new` | Create product |
| `/products/:id` | Product detail |
| `/price-lists` | Price list management |
| `/categories` | Category management |
| `/modifiers` | Product modifiers |
| `/composites` | Bundle/composite products |
| `/inventory` | Stock levels |
| `/inventory/stock-adjustments` | Stock adjustments |
| `/inventory/count` | Physical stock count |
| `/inventory/history` | Stock movement history |

### Purchasing
| Route | Description |
|-------|-------------|
| `/purchases/rfqs` | Requests for quotation |
| `/purchases/orders` | Purchase orders |
| `/purchases/receipts` | Goods receipt notes |
| `/purchases/bills` | Supplier invoices |
| `/purchases/payments` | Supplier payments |
| `/purchases/returns` | Purchase returns |

### Customers & Suppliers
| Route | Description |
|-------|-------------|
| `/customers` | Customer list |
| `/customers/:id` | Customer detail with credit info |
| `/suppliers` | Supplier list |
| `/suppliers/:id` | Supplier detail |

### Employees & Payroll
| Route | Description |
|-------|-------------|
| `/employees` | Employee list |
| `/employees/:id` | Employee detail |
| `/employee-expenses` | Employee expenses |
| `/employee-advances` | Salary advances |
| `/payroll` | Payroll runs |
| `/payroll/new` | Run payroll |

### Reports (50+ views)
| Route Group | Report Kinds |
|-------------|-------------|
| `/reports/sales-*` | Summary, by product, by customer, by category, by salesperson, trends, discount, tax |
| `/reports/customer-*` | Activity, profitability, credit limit, aging, collection, statement, geographic |
| `/reports/purchase-*` | Summary, by vendor, by product, vendor outstanding, vendor aging |
| `/reports/inventory-*` | Summary, valuation, movement, low stock, out-of-stock, fast/slow moving |
| `/reports/employee-*` | Master list, headcount, salary cost, loan, expense, attendance, turnover |
| `/reports/audit-*` | Audit trail, activity log, login history, deleted transactions, data changes |
| `/reports/profit-loss` | Profit & loss summary |
| `/reports/day-end` | End-of-day Z-report |
| `/reports/shifts` | Shift reports |
| `/reports/owner-eod` | Owner end-of-day |

---

## 3. Flutter POS App

### Location: `frontend-flutter-pos/`

### Screens
| Screen | Description |
|--------|-------------|
| `cart_screen.dart` | POS cart/checkout |
| `cash_management_screen.dart` | Cash drawer operations |
| `barcode_scanner_widget.dart` | Barcode scanning |

### Architecture
- State management via Providers
- REST API integration via Services
- Shared UI via Widgets
- Integration tests in `integration_test/`

---

## 4. Permission System

Key permissions used across the API:
- `PERM_POS_SALE` — POS transactions
- `PERM_POS_REFUND` — Refund processing
- `PERM_INVENTORY_MANAGE` — Inventory operations
- `PERM_PURCHASE_MANAGE` — Purchasing
- `PERM_REPORTS_VIEW` — Report access
- Roles: `OWNER`, `ADMIN`, `MANAGER`, `ACCOUNTANT`, `CASHIER`

---

## 5. Infrastructure

### Production Stack (Docker)
| Container | Image | Ports |
|-----------|-------|-------|
| `kaknnea-admin` | nginx (Angular SPA) | 80, 443 |
| `kaknnea-backend` | Spring Boot (Java 25 LTS) | 8081 |
| `kaknnea-mysql` | MySQL 8.0 | 3306 |
| `kaknnea-uptime-kuma` | Uptime Kuma | 3001 |

### SSL Certificates (Let's Encrypt)
| Domain | Authenticator | Expiry |
|--------|--------------|--------|
| kpos001.kaknnea.com | webroot ✓ | 2026-09-05 |
| kposuat.kaknnea.com | webroot ✓ | 2026-09-05 |
| kmonitor.kaknnea.com | webroot ✓ | 2026-09-05 |

### Automation
- **SSL Renewal**: `certbot.timer` (systemd, twice daily) via webroot mode — zero downtime
- **DB Backup**: Daily at 2:00 AM, 14-day retention (`/opt/kaknnea-backups/`)
- **Health Monitor**: Every 15 min, Telegram alerts on disk/memory/container issues
