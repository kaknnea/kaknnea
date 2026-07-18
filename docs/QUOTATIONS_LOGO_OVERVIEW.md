# Quotations & Logo Upload — Implementation Overview

> **Date:** 2026-06-09
> **Author:** GitHub Copilot

---

## 1. Rename: Estimates → Quotations

All user-facing labels were changed from "Estimate"/"estimates" to "Quotation"/"quotations".

### Files Modified

| File | Changes |
|------|---------|
| `src/app/features/invoice/invoice-page.component.ts` | Document title: `QUOTATION`, number: `QTN-XXXXX`, editor title, format label |
| `src/app/features/sales-orders/sales-orders-page.component.ts` | All display labels: headings, buttons, table columns, modals, CSV export, search placeholder, error messages |
| `src/app/features/sales-orders/sales-order-form-page.component.ts` | Form title, date label |
| `src/app/core/navigation/navigation.config.ts` | Sidebar menu label: "Quotations" |

### What changed
- **`QUOTATION`** document title (was `ESTIMATE`)
- **`QTN-00253`** document number (was `EST-00253`)
- **`Quotations`** page heading (was `Estimates`)
- **`New Quotation`** button (was `New Estimate`)
- **`Quotation #`** / **`Quotation Date`** columns
- All action labels: View/Print/Edit/Void **Quotation**
- Search placeholder, empty state, export CSV headers
- Navigation sidebar menu
- A4 format label, preview editor title
- **Route paths remain** `/estimates` (URL change deferred)

---

## 2. Print/Preview Improvement

The "Print or Preview" button on the estimate edit page was upgraded from opening a raw PDF to using the full-featured invoice editor.

### Changes
- `sales-order-form-page.component.ts` — `printOrPreview()` now opens `/estimates/{id}/preview` instead of raw PDF
- `app.routes.ts` — Added route `estimates/:id/preview` → `InvoicePageComponent`
- `invoice-page.component.ts` — Added `isEstimateDocument()` method, estimate-aware PDF endpoint (`/estimate.pdf`), proper back navigation

---

## 3. Estimates List Page Upgrade

Switched from standalone `EstimateListPageComponent` to shared `SalesOrdersPageComponent` with `listMode: 'ESTIMATES'`.

### Gained features
- Rich `invoice-qb-shell` header with eyebrow, heading, actions
- 4-card metric summary (total amount, sent, pending)
- Colored progress bar (blue/green/orange/gray segments)
- Enhanced toolbar with search, status filter, date presets, export
- Better table with pagination
- Action modal with View/Print/Edit/Void/Delete

### Files Modified
- `app.routes.ts` — Route now uses `SalesOrdersPageComponent`
- `sales-orders-page.component.ts` — Hidden "Balance" toggle for estimates mode

---

## 4. Logo Upload & Display

Connected the company profile logo upload to the invoice/quotation preview.

### Backend
- `ReceiptDtos.java` — Added `logoUrl` field to `ReceiptResponse`
- `SaleService.java` — Populates `logoUrl` from business settings

### Frontend
- `invoice-page.component.ts`:
  - Added `logoUrl` to `Receipt` interface
  - Added `IMAGE` option to `LogoMode` type
  - Added "Image" button in logo design panel (disabled until logo uploaded)
  - Added hint link to Company Profile settings when no logo exists
  - Template renders `<img>` when `logoMode === 'IMAGE'` and `logoUrl` exists
  - CSS: `.qbo-a4-logo-img` style for proper sizing

---

## 5. Permission Fix

### Problem
`systemAdminGuard` only checked for `SYSTEM_ADMIN` role, but the owner user has `OWNER` role.

### Fix
`system-admin.guard.ts` — Added fallback checks for `SETTINGS_MANAGE` permission and `OWNER` role.

---

## 6. Demo Accounts

| Email | Password | Role |
|-------|----------|------|
| `owner@kaknnea.local` | `Password123!` | OWNER |
| `system.admin@kaknnea.local` | `Password123!` | SYSTEM_ADMIN |
| `manager@kaknnea.local` | `Password123!` | MANAGER |
| `cashier@kaknnea.local` | `Password123!` | CASHIER |
| `accountant@kaknnea.local` | `Password123!` | ACCOUNTANT |
