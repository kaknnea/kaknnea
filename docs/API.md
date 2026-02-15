# API

Base URL: `http://localhost:8080`

## Auth

- `POST /api/auth/login`
- `POST /api/auth/request-reset`
- `POST /api/auth/reset`

## Users & Roles

- `GET /api/users`
- `POST /api/users`
- `PUT /api/users/{id}/status`
- `GET /api/roles`
- `GET /api/roles/{id}/permissions`
- `PUT /api/roles/{id}/permissions`
- `GET /api/permissions`

## Settings

- `GET /api/settings`
- `PUT /api/settings`
- `GET /api/settings/business`
- `PUT /api/settings/business`
- `GET /api/settings/invoice`
- `PUT /api/settings/invoice`

## Catalog

- `GET /api/categories`
- `POST /api/categories`
- `GET /api/products?q=&categoryId=&page=&size=`
- `POST /api/products`
- `PUT /api/products/{id}`

## Inventory

- `GET /api/inventory/stocks`
- `POST /api/inventory/stocks/in`
- `POST /api/inventory/stocks/adjust`
- `POST /api/inventory/stock-in`
- `POST /api/inventory/adjust`
- `GET /api/inventory/valuation`
- `GET /api/inventory/movements`
- `POST /api/inventory/snapshots?date=YYYY-MM-DD`

## POS Sales

- `POST /api/pos/sales`
- `PUT /api/pos/sales/{id}`
- `PUT /api/pos/sales/{id}/hold`
- `PUT /api/pos/sales/{id}/resume`
- `PUT /api/pos/sales/{id}/void`
- `POST /api/pos/sales/{id}/pay`
- `POST /api/pos/sales/{id}/refund`
- `GET /api/pos/sales?status=HOLD`
- `GET /api/pos/sales/{id}/receipt`
- `GET /api/pos/sales/{id}/invoice.pdf`
- `GET /api/pos/sales/{id}/invoice.pdf?thermal=true|false`

## Payments

- `POST /api/payments`
- `GET /api/payments/{id}`
- `GET /api/payments/cart/{cartId}`
- `GET /api/payments/{id}/status`
- `POST /api/payments/{id}/process`
- `POST /api/payments/{id}/refund`
- `GET /api/payments/customer/{customerId}`
- `GET /api/payments/daily`

## Customers

- `GET /api/customers`
- `POST /api/customers`
- `PUT /api/customers/{id}`
- `GET /api/customers/{id}/history`
- `GET /api/customers/{id}/sales`

## Shifts

- `GET /api/shifts`
- `GET /api/shifts/history`
- `POST /api/shifts/open`
- `POST /api/shifts/{id}/close`
- `POST /api/shifts/{id}/approve-variance`

## Reports

- `GET /api/reports/daily?date=YYYY-MM-DD`
- `GET /api/reports/top-products?date=YYYY-MM-DD`
- `GET /api/reports/cashier-performance?date=YYYY-MM-DD`
- `GET /api/reports/inventory-valuation`
- `GET /api/reports/daily.csv?date=YYYY-MM-DD`
- `GET /api/reports/top-products.csv?date=YYYY-MM-DD`
- `GET /api/reports/cashiers.csv?date=YYYY-MM-DD`
- `GET /api/reports/tax?date=YYYY-MM-DD`
- `GET /api/reports/payables`
- `GET /api/reports/monthly?year=YYYY`
- `GET /api/reports/category-performance?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /api/reports/stock-movements?from=YYYY-MM-DD&to=YYYY-MM-DD`

## Suppliers

- `GET /api/suppliers`
- `POST /api/suppliers`
- `PUT /api/suppliers/{id}`

## Purchases

- `GET /api/purchases`
- `POST /api/purchases`
- `POST /api/purchases/{id}/receive`
- `POST /api/purchases/{id}/pay`

## Stores & Transfers

- `GET /api/stores`
- `GET /api/inventory/transfers`
- `POST /api/inventory/transfers`
- `POST /api/inventory/transfers/{id}/complete`
