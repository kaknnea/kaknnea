# API

Base URL: `http://localhost:8081`

## Canonical Workflow Policy

- Angular Admin is the primary production back office.
- Product, inventory, purchasing, settings, and reporting should integrate with the canonical APIs below.
- Legacy compatibility APIs may remain available temporarily, but must not receive new feature work.
- Never edit an already-applied Flyway migration; all schema evolution must go in new migration versions.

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

- `GET /api/settings/general`
- `PUT /api/settings/general`
- `GET /api/settings/company-profile`
- `PUT /api/settings/company-profile`
- `GET /api/settings/tax`
- `PUT /api/settings/tax`
- `GET /api/settings/payment-methods`
- `POST /api/settings/payment-methods`
- `PUT /api/settings/payment-methods/{id}`
- `DELETE /api/settings/payment-methods/{id}`
- `GET /api/settings/currencies`
- `POST /api/settings/currencies`
- `PUT /api/settings/currencies/{id}`
- `DELETE /api/settings/currencies/{id}`
- `GET /api/settings/units`
- `GET /api/settings/printers`
- `PUT /api/settings/printers`
- `GET /api/settings/business`
- `PUT /api/settings/business`
- `GET /api/settings/invoice`
- `PUT /api/settings/invoice`

## Catalog

- `GET /api/categories`
- `POST /api/categories`
- `GET /api/products?q=&categoryId=&active=&sellable=&stockTracked=&purchasable=&productType=&page=&size=`
- `POST /api/products`
- `PUT /api/products/{id}`
- `POST /api/products/{id}/archive`
- `GET /api/products/pos-catalog` (optional `page` + `size` return one page in name order, max 500 per page; without them, the whole catalog)
- `GET /api/products/inventory-catalog`
- `GET /api/products/purchasable-catalog`
- `GET /api/products/{id}/history`
- `GET /api/price-lists`
- `POST /api/price-lists`
- `PUT /api/price-lists/{id}`
- `GET /api/product-conversions`
- `POST /api/product-conversions`
- `POST /api/product-conversions/execute`

## Inventory

- `GET /api/inventory/stocks`
- `POST /api/inventory/stocks/in`
- `POST /api/inventory/stocks/adjust`
- `POST /api/inventory/stock-in`
- `POST /api/inventory/adjust`
- `GET /api/inventory/valuation`
- `GET /api/inventory/movements`
- `POST /api/inventory/snapshots?date=YYYY-MM-DD`
- `GET /api/inventory/counts?date=YYYY-MM-DD&storeId=`
- `POST /api/inventory/counts/entry`
- `POST /api/inventory/counts/post`
- `GET /api/inventory/transfers`
- `POST /api/inventory/transfers`
- `POST /api/inventory/transfers/{id}/complete`

## Purchasing

Canonical purchasing document flow:

- `GET /api/suppliers`
- `POST /api/suppliers`
- `PUT /api/suppliers/{id}`
- `GET /api/supplier-catalog?supplierId=`
- `POST /api/supplier-catalog`
- `PUT /api/supplier-catalog/{id}`
- `GET /api/purchase-orders`
- `POST /api/purchase-orders`
- `PUT /api/purchase-orders/{id}`
- `POST /api/purchase-orders/{id}/{action}`
- `GET /api/goods-receipts`
- `POST /api/goods-receipts`
- `GET /api/supplier-invoices`
- `POST /api/supplier-invoices`
- `GET /api/supplier-payments`
- `POST /api/supplier-payments`
- `GET /api/purchase-returns`
- `POST /api/purchase-returns`

Legacy compatibility only:

- `GET /api/purchases`
- `POST /api/purchases`
- `POST /api/purchases/{id}/receive`
- `POST /api/purchases/{id}/pay`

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

## POS Open Tickets

Canonical open-ticket workflow:

- Use `/api/pos/open-tickets` as the preferred endpoint namespace.
- `/api/pos/held-tickets` remains available as a backward-compatible alias for
  older clients.
- Open tickets are the restaurant/retail "save for later" workflow, similar to
  Loyverse open tickets.
- A ticket can be named, assigned to a table slot, moved, split, merged,
  reassigned, or deleted before final payment.

Request/response compatibility:

- Newer clients may send `items`.
- Older POS clients may send `cart`.
- The API accepts both and returns both `items` and `cart` in responses for
  compatibility.
- `status=open` from older clients is normalized server-side to `HOLD`.

Preferred endpoints:

- `GET /api/pos/open-tickets?storeId=&terminalId=&shiftId=`
- `POST /api/pos/open-tickets`
- `PATCH /api/pos/open-tickets/{id}`
- `POST /api/pos/open-tickets/{id}/split`
- `POST /api/pos/open-tickets/merge`
- `POST /api/pos/open-tickets/{id}/move`
- `POST /api/pos/open-tickets/{id}/assign`
- `DELETE /api/pos/open-tickets/{id}`

Legacy-compatible aliases:

- `GET /api/pos/held-tickets?storeId=&terminalId=&shiftId=`
- `POST /api/pos/held-tickets`
- `PATCH /api/pos/held-tickets/{id}`
- `POST /api/pos/held-tickets/{id}/split`
- `POST /api/pos/held-tickets/merge`
- `POST /api/pos/held-tickets/{id}/move`
- `POST /api/pos/held-tickets/{id}/assign`
- `DELETE /api/pos/held-tickets/{id}`

Related endpoints:

- `GET /api/pos/predefined-tickets`
- `GET /api/pos/predefined-tickets/occupancy`

(see backend DTOs for the canonical JSON schema)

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
