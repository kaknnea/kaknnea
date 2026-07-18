# KAKNNEA POS — System Module Comparison vs Top POS Software

> **Date:** 2026-06-09
> **Scope:** Comparison against Square, Toast, Lightspeed, Shopify POS, QuickBooks/Vend, Zettle by PayPal

---

## 0. Verification Update — 2026-07-18

Re-verified this document's claims directly against the current backend/frontend code (not just re-reading the doc). Findings:

**Confirmed complete since the original review** (all have full Controller → Service → Repository → Domain stacks and applied Flyway migrations):
- **Employee module & full payroll** — `EmployeeController`/`EmployeeService`, `PayrollRun`/`PayrollLine` domain + repos, advances and expenses. Migrations V92–V95.
- **Estimates/Quotes** — full lifecycle (`createEstimate` → `sendEstimate` → `accept/declineEstimate` → `convertEstimateToSale`) live in `SaleController`/`SaleService`, wired to the Angular `estimates` feature. Migration V105.
- **Recurring Invoices** — dedicated `RecurringInvoiceController`/`Service`/`Repository`/`Domain`/DTOs. Migration V104.
- **Other Income** — dedicated `OtherIncomeController` + `OtherIncomeCategoryController`, full service/repo/domain stack. Migration V88.

**Cleanup note:** `backend-spring-boot/.../controller/EstimateController.java.bak` is dead, non-compiling duplicate code left over from an earlier attempt to split estimates into their own controller — the estimate endpoints that actually run live in `SaleController`. Safe to delete.

**Confirmed still NOT implemented** (no matching code found anywhere in `backend-spring-boot` or `admin-panel-angular`): payment gateway integration (Stripe/ACLEDA/Wing/Bakong), customer loyalty/points, gift cards, multiple tax rates, tax-exempt customer flag, dashboard charts, dark mode, autosave. Sections 3, 4, 6, and 8 below are unchanged and still accurate.

**In progress:** the Flutter mobile POS (`frontend-flutter-pos/`) is actively being consolidated — a fresh internal code review dated 2026-07-16 found ~37% of its files were dead migration stubs and two parallel module trees (`lib/pos/` vs `lib/features/pos/`) still coexisted; cleanup of that is underway now.

---

## 1. KAKNNEA POS Module Inventory

| Domain | Modules | Status |
|--------|---------|--------|
| **POS Terminal** | Touch-screen POS, customer display, QR menu (online), cash drawer, bills, draft sales, refunds, voids | ✅ Live |
| **Sales** | Orders, invoices, receipts, estimates/quotes, credit sales, recurring invoices, payment tracking | ✅ Live |
| **Purchases** | Purchase orders, supplier bills, vendor credits, returns, recurring expenses, 1099 contractors | ✅ Live |
| **Inventory** | Stock in/out, adjustments, transfers, stock count, warehouses/branches, barcode, composites, brands | ✅ Live |
| **Production** | Production orders, recipes/BOM (Bill of Materials), assembly | ✅ Live |
| **Customers (CRM)** | Directory, credit limits, balances, statements, aging reports, geographic tracking, activity, profitability | ✅ Live |
| **Employees/Staff** | Records, advances, expenses, full payroll, attendance, leave, turnover, headcount, department costs | ✅ Live |
| **Reporting** | 50+ report types: P&L, sales detail, inventory valuation, stock movement, audit trails, aging, payment in/out | ✅ Live |
| **Settings** | General, company profile, tax, payment methods, currencies, units, printers, POS layout, import/export | ✅ Live |
| **Finance** | Payment in/out, expenses, other income, aging, credit limit tracking | ✅ Live |
| **Multi-store** | Warehouses/branches, inventory transfers, per-store stock | ✅ Live |

---

## 2. Comparison Matrix

### Where KAKNNEA EXCEEDS world standards

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Recurring invoices | ❌ | ❌ | ✅ | ✅ | ✅ |
| Production / BOM | ❌ | ❌ | ❌ | ❌ | ✅ |
| Full payroll | ❌ | ❌ | ❌ | ❌ | ✅ |
| Employee advances | ❌ | ❌ | ❌ | ❌ | ✅ |
| Estimates / Quotes | ❌ | ❌ | ✅ | ❌ | ✅ |
| 50+ report types | ❌ | ❌ | ❌ | ❌ | ✅ |
| Composites / BOM | ❌ | ❌ | ❌ | ❌ | ✅ |
| Vendor credits | ❌ | ❌ | ❌ | ❌ | ✅ |
| Aging reports (AR/AP) | ❌ | ❌ | ✅ | ❌ | ✅ |
| Customer profitability | ❌ | ❌ | ❌ | ❌ | ✅ |
| Department salary cost | ❌ | ❌ | ❌ | ❌ | ✅ |
| Audit trail / activity log | ❌ | ❌ | ❌ | ❌ | ✅ |

### Where KAKNNEA is ON PAR

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Touch-screen POS | ✅ | ✅ | ✅ | ✅ | ✅ |
| Customer management | ✅ | ✅ | ✅ | ✅ | ✅ |
| Inventory tracking | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multi-warehouse | ✅ | ✅ | ✅ | ❌ | ✅ |
| Payment methods | ✅ | ✅ | ✅ | ✅ | ✅ |
| Discounts & promotions | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tax configuration | ✅ | ✅ | ✅ | ✅ | ✅ |
| Receipt printing | ✅ | ✅ | ✅ | ✅ | ✅ |
| Barcode support | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multi-currency | ✅ | ❌ | ✅ | ✅ | ✅ |
| User roles/permissions | ✅ | ✅ | ✅ | ✅ | ✅ |
| Shift management | ✅ | ✅ | ✅ | ❌ | ✅ |

---

## 3. Identified Gaps

### Critical — Payment Processing

| Feature | Industry Standard | **KAKNNEA** |
|---------|-----------------|:-----------:|
| Built-in card processing | ✅ Square, Toast, Lightspeed | ❌ Manual/manual entry |
| Tap-to-pay (NFC) | ✅ Standard | ❌ |
| Digital wallets (Apple Pay, Google Pay) | ✅ Standard | ❌ |
| Self-checkout kiosk | ✅ Square, Toast | ❌ |
| Payment gateway API | ✅ Stripe, Square | ❌ |

### High Priority — Online & Multi-channel

| Feature | Industry Standard | **KAKNNEA** |
|---------|-----------------|:-----------:|
| E-commerce website | ✅ Shopify, Square | ❌ |
| Online ordering | ✅ Toast, Square | ❌ |
| Customer self-service portal | ✅ Standard | ❌ (QR menu only) |
| Mobile order ahead | ✅ Standard | ❌ |
| Delivery tracking | ✅ Standard | ⚠️ Basic delivery notes |
| Third-party delivery (DoorDash, UberEats) | ✅ Toast, Square | ❌ |

### Medium Priority — Marketing & Loyalty

| Feature | Industry Standard | **KAKNNEA** |
|---------|-----------------|:-----------:|
| Customer loyalty / rewards | ✅ Standard | ❌ |
| Gift cards | ✅ Standard | ❌ |
| Email/SMS marketing | ✅ Standard | ❌ |
| Promotional campaigns | ✅ Standard | ❌ |
| Customer feedback/surveys | ✅ Standard | ❌ |

### Medium Priority — Advanced Financials

| Feature | QuickBooks / Xero | **KAKNNEA** |
|---------|------------------|:-----------:|
| Full balance sheet | ✅ | ❌ (P&L only) |
| Chart of accounts | ✅ | ❌ |
| General ledger | ✅ | ❌ |
| Bank reconciliation | ✅ | ❌ |
| Accounting export (QB/Xero) | ✅ | ❌ |

### Lower Priority — Operational

| Feature | Toast / Lightspeed | **KAKNNEA** |
|---------|-------------------|:-----------:|
| Table reservations/booking | ✅ | ❌ |
| Kitchen display system (KDS) | ✅ | ❌ |
| Floor plan / table map | ✅ | ⚠️ Basic tables |
| Employee scheduling | ✅ | ❌ |
| Time clock / clock in-out | ✅ | ⚠️ Basic shifts |

---

## 4. Strategic Recommendations

### Tier 1 — Production Impact (Do First)

1. **Payment Gateway Integration** — `Status: ❌ Not started (verified 2026-07-18)`
   - Integrate with Cambodian payment gateways: ACLEDA, Wing, Bakong
   - Or integrate Stripe for international card payments
   - This is the single biggest missing piece for a production POS

2. **Customer Loyalty Program** — `Status: ❌ Not started (verified 2026-07-18)`
   - Points-based loyalty is standard in every modern POS
   - Relatively easy to add given existing customer data model
   - Drives repeat business and customer retention

3. **Gift Cards** — `Status: ❌ Not started (verified 2026-07-18)`
   - Prepaid gift cards unlock prepaid revenue
   - Customer acquisition tool

### Tier 2 — Strengthen Existing Advantages

4. **Complete Mobile POS (Flutter)** — `Status: 🔄 In progress (as of 2026-07-18)`
   - `frontend-flutter-pos/` directory exists — completing this would surpass most competitors
   - Mobile POS with offline sync would be a standout feature
   - Active cleanup underway: removing ~37% dead stub files and merging the two parallel `lib/pos/` / `lib/features/pos/` trees

5. **E-commerce Sync** — `Status: ❌ Not started (verified 2026-07-18)`
   - Real-time inventory sync with online store
   - Sell online, fulfill from POS inventory

### Tier 3 — Nice-to-Have

6. **Kitchen Display System (KDS)** — Needed for restaurant vertical — `Status: ❌ Not started`
7. **Table reservations** — For restaurant mode — `Status: ❌ Not started`
8. **QuickBooks/Xero export** — CSV export for accounting integration — `Status: ❌ Not started`

---

## 5. Overall Rating

| Aspect | Rating |
|--------|:-----:|
| **POS terminal features** | ⭐⭐⭐⭐⭐ |
| **ERP / back-office features** | ⭐⭐⭐⭐⭐ |
| **Reporting & analytics** | ⭐⭐⭐⭐⭐ |
| **Inventory management** | ⭐⭐⭐⭐⭐ |
| **Payment processing** | ⭐⭐ |
| **Online / e-commerce** | ⭐⭐ |
| **Marketing & loyalty** | ⭐ |
| **Mobile app** | ⭐⭐ |

---

## 6. Settings Module — Deep Comparison

### 6a. General & Company Settings

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Business name/profile | ✅ | ✅ | ✅ | ✅ | ✅ |
| Logo upload (image) | ✅ | ✅ | ✅ | ✅ | ✅ Company Profile |
| Logo on receipts/docs | ✅ | ✅ | ✅ | ✅ | ✅ IMAGE mode on invoice |
| KHQR code image upload | ❌ | ❌ | ❌ | ❌ | ✅ Cambodia-specific |
| Business address/phone | ✅ | ✅ | ✅ | ✅ | ✅ |
| Default language switch | ✅ | ✅ | ❌ | ✅ | ✅ km/en + toggle |
| Receipt footer text | ✅ | ✅ | ✅ | ✅ | ✅ |
| Demo account toggle | ❌ | ❌ | ❌ | ❌ | ✅ Show/hide demo login |
| Shift requirement toggle | ❌ | ❌ | ❌ | ❌ | ✅ Require shift for sales |

### 6b. Tax Configuration

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Tax rate % | ✅ | ✅ | ✅ | ✅ | ✅ |
| Show/hide tax on docs | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multiple tax rates | ✅ | ✅ | ✅ | ✅ | ❌ Single rate only |
| Tax-exempt customers | ✅ | ✅ | ✅ | ✅ | ❌ Not implemented |
| Tax inclusive/exclusive | ✅ | ✅ | ✅ | ✅ | ❌ Always exclusive |
| Auto-calculated tax | ✅ | ✅ | ✅ | ✅ | ✅ |
| Per-product tax override | ✅ | ✅ | ✅ | ✅ | ❌ |
| Tax reporting | ✅ | ✅ | ✅ | ✅ | ⚠️ Basic |

### 6c. Payment Methods

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Cash/credit/other | ✅ | ✅ | ✅ | ✅ | ✅ |
| Active/inactive toggle | ✅ | ✅ | ✅ | ✅ | ✅ |
| Display order | ✅ | ✅ | ✅ | ✅ | ✅ |
| Cash tender flag | ✅ | ✅ | ✅ | ✅ | ✅ |
| Built-in card processing | ✅ | ✅ | ✅ | ✅ | ❌ Manual entry only |
| Digital wallet (Apple Pay) | ✅ | ✅ | ❌ | ✅ | ❌ |
| NFC/Tap-to-pay | ✅ | ✅ | ✅ | ✅ | ❌ |
| Split payment | ✅ | ✅ | ✅ | ✅ | ✅ |
| Partial payment | ✅ | ✅ | ✅ | ✅ | ✅ |
| Custom payment icons | ✅ | ❌ | ❌ | ❌ | ❌ No icon per method |

### 6d. Currencies & Multi-Currency

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Multi-currency support | ✅ | ❌ | ✅ | ✅ | ✅ KHR+USD+others |
| Exchange rate config | ✅ | ❌ | ✅ | ✅ | ✅ |
| Default currency | ✅ | ❌ | ✅ | ✅ | ✅ |
| Active/inactive toggle | ✅ | ❌ | ✅ | ✅ | ✅ |
| Display order | ✅ | ❌ | ✅ | ✅ | ✅ |
| Auto rate update | ✅ | ❌ | ❌ | ❌ | ❌ Manual only |
| Dual-currency display | ❌ | ❌ | ❌ | ❌ | ✅ KHR៛ + USD$ side-by-side |
| Per-product currency | ❌ | ❌ | ❌ | ❌ | ❌ |
| Real-time conversion | ✅ | ❌ | ❌ | ✅ | ❌ |

### 6e. Units & Measurements

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Unit families (count/weight/volume) | ❌ | ❌ | ✅ | ❌ | ✅ COUNT, WEIGHT, VOLUME, LENGTH |
| Base/derived units | ❌ | ❌ | ✅ | ❌ | ✅ With conversion factor |
| Khmer unit names | ❌ | ❌ | ❌ | ❌ | ✅ nameEn + nameKm |
| Unit symbols | ✅ | ✅ | ✅ | ✅ | ✅ |
| Active/inactive toggle | ✅ | ✅ | ✅ | ✅ | ✅ |
| Usage count display | ❌ | ❌ | ❌ | ❌ | ✅ Product/supplier usage tracking |
| Per-product unit override | ✅ | ✅ | ✅ | ✅ | ✅ |
| Multi-unit pricing (per unit/per dozen) | ✅ | ❌ | ✅ | ❌ | ❌ |

### 6f. Printers & Document Format

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Thermal receipt (80mm) | ✅ | ✅ | ✅ | ✅ | ✅ Default THERMAL |
| Standard A4 invoice | ✅ | ✅ | ✅ | ✅ | ✅ STANDARD option |
| Printer type (USB/NET/ BT) | ✅ | ✅ | ✅ | ✅ | ✅ USB, Network, Bluetooth |
| Printer address config | ✅ | ✅ | ✅ | ✅ | ✅ |
| Invoice number prefix | ✅ | ✅ | ✅ | ✅ | ✅ "INV" prefix |
| Next invoice number | ✅ | ✅ | ✅ | ✅ | ✅ Auto-increment |
| Invoice footer text | ✅ | ✅ | ✅ | ✅ | ✅ |
| Separate per-printer config | ✅ | ✅ | ✅ | ❌ | ❌ Single printer only |
| Network printer discovery | ✅ | ✅ | ✅ | ❌ | ❌ Manual address entry |
| Receipt template editor | ✅ | ❌ | ✅ | ❌ | ❌ |
| ESC/POS commands | ✅ | ✅ | ❌ | ❌ | ❌ |
| Cash drawer kick-out | ✅ | ✅ | ✅ | ❌ | ❌ |

### 6g. POS Layout & Cashier Experience

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Layout presets (retail/cafe/restaurant) | ✅ | ✅ | ✅ | ✅ | ✅ 4 presets |
| Order modes (dine-in/takeaway/delivery) | ✅ | ✅ | ✅ | ✅ | ✅ All 3 + reorderable |
| Custom quick actions | ✅ | ✅ | ✅ | ✅ | ✅ 11 actions, reorderable |
| Custom toolbar buttons | ✅ | ✅ | ❌ | ✅ | ✅ showMoreOptionsButton |
| Barcode scan toggle | ✅ | ✅ | ✅ | ✅ | ✅ |
| Customer panel toggle | ✅ | ✅ | ✅ | ✅ | ✅ |
| Held/draft sales toggle | ✅ | ✅ | ✅ | ✅ | ✅ |
| Table management toggle | ✅ | ✅ | ✅ | ❌ | ✅ |
| Other charges panel | ✅ | ✅ | ✅ | ✅ | ✅ FIXED/PERCENT presets |
| Category quick bar | ✅ | ✅ | ✅ | ✅ | ✅ Per-category display config |
| Open ticket rules | ✅ | ✅ | ✅ | ❌ | ✅ Split/merge/transfer |
| Keyboard shortcuts icon | ✅ | ✅ | ✅ | ✅ | ✅ |
| Pay button label/icon | ❌ | ❌ | ❌ | ❌ | ✅ Customizable |
| More options label/icon | ❌ | ❌ | ❌ | ❌ | ✅ Customizable |
| Modifier priority per category | ❌ | ❌ | ❌ | ❌ | ✅ |
| Category colors/images | ✅ | ✅ | ❌ | ❌ | ✅ Hex color + image |
| Production features toggle | ❌ | ✅ | ❌ | ❌ | ✅ showProductionInAdmin |
| Receivables visibility toggle | ❌ | ❌ | ❌ | ❌ | ✅ showReceivables |

### 6h. Import / Export & Data Setup

| Feature | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|---------|--------|-------|------------|-------------|:-----------:|
| Sample data seeding | ✅ | ✅ | ✅ | ✅ | ✅ 8 business type profiles |
| CSV product import | ✅ | ✅ | ✅ | ✅ | ✅ Templates |
| CSV stock import | ✅ | ✅ | ✅ | ✅ | ✅ |
| CSV supplier import | ✅ | ✅ | ✅ | ✅ | ✅ |
| CSV purchase import | ✅ | ✅ | ✅ | ✅ | ✅ |
| Bulk data export | ✅ | ✅ | ✅ | ✅ | ❌ CSV export only  |
| Data wipe/reset | ❌ | ✅ | ❌ | ✅ | ✅ Reset option on seed |
| Industry-specific presets | ❌ | ✅ | ❌ | ❌ | ✅ Coffee Shop, Restaurant, Mart, Bakery, Salon, Meatball |

### 6i. What's Missing vs Industry Standard

#### High Priority Gaps

| Missing Feature | Found In | Impact |
|----------------|----------|--------|
| **Multiple tax rates** | All competitors | Needed for vatable/non-vatable products |
| **Tax-exempt customers** | All competitors | B2B customers who are tax-exempt |
| **Payment gateway integration** | All competitors | Biggest gap (already identified) |
| **Network printer discovery** | Square, Toast, Lightspeed | Printer setup UX friction |
| **Per-product tax override** | All competitors | Some products taxable, some not |
| **Auto currency rate updates** | Square, Shopify | Manual exchange rates cause errors |

#### Medium Priority Gaps

| Missing Feature | Found In | Impact |
|----------------|----------|--------|
| **Receipt template editor** | Square, Lightspeed | Custom receipt layouts |
| **ESC/POS commands** | Square, Toast | Direct thermal printer control |
| **Cash drawer kick-out** | All competitors | Automatic cash drawer open |
| **Per-product unit pricing** | Square, Lightspeed | Bulk pricing (e.g. $1 each/$10 dozen) |
| **Custom payment method icons** | Square | Visual distinction in POS |
| **Bulk CSV export** | All competitors | Data portability |
| **Multi-unit price tiers** | Square, Lightspeed | Wholesale vs retail pricing |

#### Low Priority / Nice-to-Have

| Missing Feature | Found In | Impact |
|----------------|----------|--------|
| **Business hours config** | Square, Toast | Auto-open/close |
| **Holiday hours** | Square, Toast | Special day schedules |
| **Order minimums** | Toast, Square | Minimum order amount |
| **Service charge rules** | Toast | Auto-service charge per party size |
| **Happy hour/promotion scheduling** | Square, Toast | Time-based discounts |
| **Customer display settings** | Square, Toast | What customer sees on second screen |
| **Receipt header image** | Square | Branded receipts |

### 6j. Settings Module Rating

| Aspect | Rating | Notes |
|--------|:-----:|-------|
| **General & Company** | ⭐⭐⭐⭐⭐ | KHQR + Demo toggle are unique |
| **Tax Configuration** | ⭐⭐⭐ | Strong base but needs multi-rate + exempt |
| **Payment Methods** | ⭐⭐⭐⭐ | Good flexibility, missing gateway integration |
| **Currencies** | ⭐⭐⭐⭐⭐ | Dual-currency display is unique strength |
| **Units & Measurements** | ⭐⭐⭐⭐⭐ | Khmer names + usage tracking exceed competitors |
| **Printers & Hardware** | ⭐⭐⭐ | Good basics, needs discovery + ESC/POS |
| **POS Layout** | ⭐⭐⭐⭐⭐ | Extremely customizable — best-in-class |
| **Import / Export** | ⭐⭐⭐⭐ | Industry-specific presets are unique |
| **Overall Settings** | ⭐⭐⭐⭐ | Rich feature set with Cambodia-specific advantages |

### 6k. Recommended Settings Improvements

1. **Multiple tax rates** — Allow per-tax-rate definition with different percentages, assignable to products
2. **Tax-exempt customers** — Toggle on customer profile to skip tax
3. **Auto-exchange rate sync** — Optional daily fetch from NBC (National Bank of Cambodia) API
4. **Network printer discovery** — Scan local network for printers instead of manual IP entry
5. **Receipt template editor** — Simple drag-and-drop or WYSIWYG for receipt layout
6. **Business hours** — Configure open/close times, holiday hours, auto-shift creation
7. **Popular payment gateways** — Add configuration UI for ACLEDA, Wing, Bakong API keys

---

## 7. Key Takeaway

> KAKNNEA POS has **ERP-level back-office features** that exceed most commercial POS systems (production, payroll, advanced reporting, employee management). The main areas to focus are **payment processing integration** and **online/multi-channel presence** to compete head-to-head with global leaders like Square and Toast.

### Settings Module Summary

> The **Settings module is a strength** — KAKNNEA offers deeper customization than most competitors in POS layout, units with Khmer support, and Cambodia-specific features (KHQR, dual-currency). The main gaps are **multi-tax-rate support**, **payment gateway configuration**, and **printer auto-discovery**, which are achievable additions.

---

## 8. UI/UX Comparison — KAKNNEA vs Top POS Systems

### 8a. Design Philosophy & Visual Language

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Design style** | Flat, minimal, whitespace-heavy | Bold, restaurant-focused | Dense, data-rich | Clean, e-commerce-aligned | Modern flat + card-based |
| **Color palette** | Green (#1EA83B) + white | Dark red + white | Blue + orange | Green (#008060) + black | Teal/green (#2ca01c) + white + slate |
| **Typography** | System sans-serif | Custom brand font | System sans-serif | Inter/sans-serif | Noto Sans Khmer + Plus Jakarta Sans |
| **Icon system** | Custom outlined SVG | Brand icon set | Material-style | Outlined SVG | Material Symbols SVG |
| **Density** | Low (spacious) | Medium | High (data dense) | Medium | Medium-low |
| **Khmer language** | ❌ | ❌ | ❌ | ❌ | ✅ Full Khmer (Noto Sans Khmer) |
| **RTL support** | ❌ | ❌ | ❌ | ❌ | ❌ (N/A for Khmer) |
| **Mobile-first** | ✅ Built mobile-first | ✅ | ❌ | ✅ | ⚠️ Tablet-first (responsive) |
| **Dark mode** | ✅ | ✅ | ✅ | ✅ | ❌ Light only |

### 8b. Navigation & Layout

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Top nav bar** | ✅ Slim, icon+text | ✅ Tabs | ✅ Traditional | ✅ Slim, logo+search | ✅ Custom `qb-navbar` |
| **Sidebar navigation** | ❌ (top-only) | ❌ | ✅ Expandable | ❌ (top-only) | ✅ Left sidebar with groups |
| **Sidebar grouping** | N/A | N/A | Module-based | N/A | **Custom group labels** (Business Core, Cashier & Commerce, Hardware, Sample & Data Setup) |
| **Breadcrumbs** | ❌ | ❌ | ✅ | ❌ | ❌ |
| **Quick-create menu** | ✅ "+" FAB | ✅ Top bar | ✅ Top bar | ✅ Top bar | ✅ "Create" dropdown in nav |
| **Search shortcut** | ✅ Cmd+K | ✅ | ✅ | ✅ | ✅ Global search |
| **Back button placement** | Top-left arrow | Top bar | Top-left | Top-left | ✅ Text link + arrow icon |
| **Sticky section headers** | ✅ | ✅ | ✅ | ✅ | ✅ |

### 8c. Form Design & Data Entry

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Form layout** | Single-column | Multi-column cards | Multi-column | Single-column | **Two-column card layout** |
| **Input styling** | Rounded, outlined | Rounded, filled | Boxed, outlined | Rounded, outlined | **Rounded, outlined, green focus** |
| **Toggle switches** | ✅ Custom iOS-style | ✅ | ✅ | ✅ | ✅ Custom toggle with text label |
| **Select dropdowns** | Custom styled | Custom styled | Native | Custom styled | **Custom styled** (bg-slate-50) |
| **Number inputs** | Styled inline | Styled | Native | Styled | **Styled, compact** |
| **Text areas** | Styled, char count | Styled | Native | Styled | **Styled with character counter** (0/255) |
| **Save buttons** | Top-right, fixed | Bottom | Top-right | Top-right | **Top-right + bottom** (dual save buttons) |
| **Form validation** | Inline real-time | Inline | Inline on submit | Inline real-time | ⚠️ Basic (submission errors) |
| **Autosave** | ✅ | ✅ | ❌ | ✅ | ❌ Manual save only |
| **Keyboard shortcuts** | ✅ Cmd+S save | ✅ | ❌ | ✅ | ❌ |

### 8d. Settings Page UX — Deep Dive

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Left nav + right content** | ❌ Tabbed sections | ❌ Tabbed | ✅ Split pane | ❌ Accordion sections | ✅ **Sidebar + content** split |
| **Current snapshot panel** | ❌ | ❌ | ❌ | ❌ | ✅ **Right sidebar summary card** |
| **Connected workflow tips** | ✅ Contextual help | ✅ | ❌ | ❌ | ✅ Bottom workflow suggestion |
| **Section descriptions** | ✅ Below heading | ✅ | ❌ | ✅ | ✅ Gray description text |
| **Field descriptions** | ✅ Below field | ✅ | ❌ | ✅ | ✅ Gray helper text below each toggle |
| **Unsaved changes warning** | ✅ Prompt on leave | ✅ | ❌ | ✅ | ❌ |
| **Bulk edit mode** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Live preview** | ✅ (receipt) | ❌ | ❌ | ❌ | ✅ (invoice editor) |
| **Drag-and-drop reorder** | ✅ (items) | ❌ | ✅ | ✅ | ❌ (uses up/down or order number) |
| **Collapsible sections** | ✅ | ✅ | ❌ | ✅ | ❌ Always expanded |

### 8e. POS Terminal UI Comparison

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Product grid** | Large image cards | List + grid | Compact grid | Image grid | **Large touch-friendly grid** |
| **Category bar** | Horizontal scroll | Vertical list | Top tabs | Horizontal scroll | ✅ **Horizontal quick bar** with sorting |
| **Cart panel** | Right sidebar | Right sidebar | Bottom | Right sidebar | ✅ **Right sidebar** with charges panel |
| **Payment screen** | Fullscreen modal | Overlay | Side panel | Overlay | ✅ Side panel |
| **Quick actions** | Bottom bar | Side toolbar | Top bar | Top bar | ✅ **11 configurable quick actions** |
| **Customer search** | Modal overlay | Side panel | Inline | Modal | ✅ Inline panel toggle |
| **Discount entry** | Inline %/$ | Modal | Inline | Modal | ✅ Quick action button |
| **Barcode scan** | ✅ Auto-detect | ✅ | ✅ | ✅ | ✅ Toggle in settings |
| **Hold/draft sale** | ✅ | ✅ | ✅ | ✅ | ✅ Held sales with open tickets |
| **Split/merge tickets** | ❌ | ✅ | ✅ | ❌ | ✅ |
| **Table management** | ❌ | ✅ | ✅ | ❌ | ✅ |
| **Order modes** | ❌ (online only) | ✅ Dine-in/TO/ delivery | ✅ Dine-in/TO | ❌ | ✅ **Dine-in, Takeaway, Delivery** |
| **Custom pay button** | ❌ | ❌ | ❌ | ❌ | ✅ **Custom label + icon** |
| **Keyboard shortcuts** | ✅ | ✅ | ✅ | ✅ | ✅ (with customizable icon) |
| **Multi-window** | ❌ | ✅ (split screens) | ❌ | ❌ | ❌ |
| **Customer display** | ❌ | ✅ | ❌ | ❌ | ✅ (QR menu companion) |

### 8f. Data Visualization & Dashboards

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Dashboard layout** | Widget grid | KPI tiles + chart | KPI + list | KPI + sales chart | **Summary cards + table** |
| **KPI cards** | ✅ Large, icon + value | ✅ | ✅ | ✅ | ✅ With colored top border |
| **Charts/graphs** | ✅ Line, bar, donut | ✅ | ✅ | ✅ | ❌ **Text-based summaries only** |
| **Date range picker** | ✅ Quick presets + custom | ✅ | ✅ | ✅ | ✅ Quick presets (Today/Week/Month/Year) + custom From/To |
| **Data tables** | Striped, paginated | ✅ | ✅ | ✅ | ✅ **Clean, bordered, hover rows, inline status pills** |
| **Status badges/pills** | ✅ Colored | ✅ | ✅ | ✅ | ✅ **`pos-pill` with success/warning/muted classes** |
| **Empty states** | ✅ Illustrated + CTA | ✅ | ✅ | ✅ | ✅ Icon + text + action button |
| **Loading states** | ✅ Skeleton | ✅ Spinner | ✅ Spinner | ✅ Skeleton | ✅ **Spinner + text** (`.payroll-state-inline`) |
| **Error states** | ✅ Inline banner | ✅ | ✅ | ✅ | ✅ Red bordered error box |
| **Export options** | ✅ CSV, PDF, email | ✅ CSV | ✅ CSV, PDF | ✅ CSV, PDF | ✅ **CSV export** |
| **Widget customizer** | ✅ Hide/show widgets | ❌ | ❌ | ❌ | ❌ |

### 8g. Responsive & Mobile UX

| Aspect | Square | Toast | Lightspeed | Shopify POS | **KAKNNEA** |
|--------|--------|-------|------------|-------------|:-----------:|
| **Desktop (1920px+)** | ✅ Full-width | ✅ Full-width | ✅ Full-width | ✅ Centered max-w | ✅ **Max-width 1720px centered** |
| **Tablet (768-1024px)** | ✅ Responsive | ✅ Responsive | ⚠️ Scrollable | ✅ Responsive | ✅ **Tablet-first design** |
| **Mobile (<768px)** | ✅ Dedicated app | ✅ Dedicated app | ❌ Non-responsive | ✅ Dedicated app | ⚠️ **Responsive but not mobile-optimized** |
| **Touch targets (min 44px)** | ✅ | ✅ | ⚠️ Small | ✅ | ✅ **Touch-friendly** (buttons, cards, rows) |
| **Horizontal scroll** | ❌ Avoids | ❌ | ✅ Tables | ❌ | ⚠️ **Uses overflow-x-auto for tables** |
| **Collapsible nav** | ✅ Hamburger | ✅ | ❌ | ✅ | ✅ **Responsive grid-stack for mobile** |
| **Font scaling** | ✅ Responsive | ✅ | ❌ | ✅ | ✅ Uses `clamp()` / relative units |

### 8h. KAKNNEA Unique UI Strengths

| Feature | Description | Not Found In |
|---------|-------------|-------------|
| **Khmer language UI** | Full Khmer translation with Noto Sans Khmer font, CJK character support | Any competitor |
| **Dual-currency display** | ៛KHR + $USD shown side-by-side in POS, reports, invoices | Any competitor |
| **POS layout presets** | 4 industry presets (Retail, Cafe, Restaurant, Hybrid) with individual toggle for EVERY UI element | Any competitor |
| **Customizable pay button** | Change label text + icon of the main checkout button | Square, Toast, Lightspeed, Shopify |
| **Customizable "more" button** | Change label + icon of overflow menu trigger | Square, Toast, Lightspeed, Shopify |
| **Per-category display config** | Per-category hex color, image, visibility toggle for restaurant/retail | Square, Lightspeed |
| **Category modifier priority** | Set modifier assignment priority per product category | Any competitor |
| **Sidebar group labels** | Custom group names (Business Core, Cashier & Commerce, etc.) | Square, Toast, Shopify |
| **Current snapshot panel** | Right sidebar shows current config summary while editing | Any competitor |
| **Personalized greeting** | Dashboard shows "GOOD MORNING, Owner User" with name + role | Square, Shopify |
| **KHQR upload in settings** | Upload bank KHQR image directly in company profile | Any competitor (Cambodia-specific) |

### 8i. UI/UX Gaps vs Industry Standard

#### High Priority Gaps

| Gap | Impact | Found In |
|-----|--------|----------|
| **No charts/graphs** | Dashboard relies on text-only summaries. Competitors use charts for trend visibility. | Square, Toast, Lightspeed, Shopify |
| **No dark mode** | Increasingly expected for evening/night restaurant shifts | All major competitors |
| **No autosave** | Users must manually click Save. Risk of losing changes. | Square, Shopify, Toast |
| **No unsaved changes warning** | Can navigate away from settings and lose form data | Square, Shopify, Toast |
| **No skeleton loading** | Uses spinner instead of skeleton screens (feels slower) | Square, Shopify |
| **No drag-and-drop** | Uses order numbers for reordering instead of drag-and-drop | Square, Lightspeed, Shopify |

#### Medium Priority Gaps

| Gap | Impact | Found In |
|-----|--------|----------|
| **No receipt template editor** | Receipt format is fixed code — can't customize layout | Square, Lightspeed |
| **No inline validation** | Errors shown after submit, not in real-time as user types | All competitors |
| **No bulk edit mode** | Can't edit multiple items/rows simultaneously | Square |
| **No keyboard shortcut for save** | Can't Cmd+S to save forms | Square, Shopify |
| **No data visualization** | All reports are tabular — no charts, trend lines, or heatmaps | All competitors |
| **No widget customization** | Dashboard layout is fixed — can't hide/show widgets | Square |

#### Low Priority / Nice-to-Have

| Gap | Impact | Found In |
|-----|--------|----------|
| **No breadcrumbs** | Harder to navigate deep settings for new users | Lightspeed |
| **No collapsible form sections** | Long settings pages can feel overwhelming | Square, Shopify, Toast |
| **No animated transitions** | Page changes feel abrupt (no slide/fade) | Square, Toast |
| **No onboarding wizard** | First-time setup is manual — no step-by-step guide | Square, Shopify, Toast |
| **No contextual help tooltips** | No "?" tooltips explaining complex settings | Square, Shopify |

### 8j. UI/UX Overall Rating

| Aspect | Rating | Notes |
|--------|:-----:|-------|
| **Visual design & polish** | ⭐⭐⭐⭐ | Clean, modern, consistent — good for a custom-built system |
| **Khmer language support** | ⭐⭐⭐⭐⭐ | Best-in-class for Cambodia market |
| **Settings UX** | ⭐⭐⭐⭐ | Sidebar + snapshot panel is excellent |
| **POS terminal UI** | ⭐⭐⭐⭐⭐ | Extremely customizable — most flexible of all compared |
| **Dashboard & reporting** | ⭐⭐⭐ | Functional but needs charts/visualizations |
| **Mobile experience** | ⭐⭐⭐ | Tablet-first is good, but no dedicated mobile app |
| **Form design** | ⭐⭐⭐⭐ | Well-designed with helper text, char counters |
| **Navigation & IA** | ⭐⭐⭐⭐ | Sidebar groups + create menu are well organized |
| **Loading & empty states** | ⭐⭐⭐⭐ | Good empty states, could improve loading UX |
| **Overall UI/UX** | ⭐⭐⭐⭐ | Strong foundation with Cambodia-specific advantages |

### 8k. Recommended UI/UX Improvements

1. **Add charts to dashboard** — Simple line chart for daily sales trend + donut chart for payment method split (Chart.js is lightweight)
2. **Add skeleton loading** — Replace spinner with skeleton cards/rows during data fetch
3. **Add autosave** — Debounced auto-save with dirty-flag indicator
4. **Add unsaved changes warning** — `window.beforeunload` + Angular `canDeactivate` guard
5. **Add dark mode toggle** — CSS variables approach (already have modern CSS, easy to add)
6. **Add drag-and-drop reordering** — Replace order number inputs with CDK drag-drop (Angular Material available)
7. **Add collapsible form sections** — Accordion pattern for long settings pages
8. **Add inline validation** — Real-time field validation as users type
9. **Add keyboard shortcuts** — Cmd+S to save, ? to show shortcut help
10. **Add micro-animations** — Subtle transitions on page navigation, button states
