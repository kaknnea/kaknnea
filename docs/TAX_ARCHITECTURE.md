# Tax architecture

Tax is decided and computed **once, in the backend** (`TaxCalculator`). The apps
only preview it. A completed sale freezes the tax it was made with, so changing
a tax setting later can never move an old bill, receipt, reprint, report or
refund.

## The two switches

| Setting | Stored in | Meaning |
|---|---|---|
| **Global Tax** (master switch) | `business_settings.tax_enabled` | OFF → nothing is taxed anywhere |
| **Taxable** (per item) | `products.tax_enabled` | OFF → that item is never taxed; its `tax_rate` stays on file |
| **Tax rate** (per item) | `products.tax_rate` | fraction, `0.10` = 10 % — each item has its own |

```
Global OFF                      -> 0
Global ON,  item Taxable OFF    -> 0
Global ON,  item Taxable ON     -> the item's own rate
```

`invoice_settings.show_tax` and the API's `showTax` are the *old name* for the
Global switch. They are kept as aliases (reads/writes go to `tax_enabled`) so
older clients keep working. `business_settings.tax_rate` is a legacy value that
prices nothing.

Turning the Global switch on/off pushes `CATALOG_UPDATED` to every app, because
each product's `effectiveTaxRate` (below) depends on it.

## Calculation (`TaxCalculator`, per line)

```
taxable_i = lineTotal_i - share_i(invoice discount + loyalty reward)
tax_i     = round2(taxable_i * rate_i)         half-up, 2 decimals
saleTax   = sum(tax_i)
total     = subtotal - discount/reward + saleTax (+ delivery/other charges)
```

* `lineTotal` is already net of the line's own discount.
* The discount/reward is spread over **all** lines (untaxed ones too) by their
  share of the subtotal, with cumulative rounding so the shares add up to
  exactly the discount.
* Rounding is 2 decimals everywhere (backend `BigDecimal` and the Flutter
  `TaxCalculator`, which mirrors it in integer minor units).

## What is frozen, and when

The rate is decided **once, when a line is priced** (`TaxCalculator.stampFromProduct`)
and stored on the line; nothing afterwards reads the product or the global switch.

| Table | Column | Content |
|---|---|---|
| `sales` | `global_tax_enabled` | the Global switch when the sale was priced |
| `sale_lines` | `tax_enabled` | the item's switch at that time |
| | `tax_rate` | the rate actually applied (0 if either switch was off) |
| | `taxable_amount`, `tax_amount` | the line's result |
| `sales` | `tax_amount` | sum of the line taxes |

A held / QR / waiter order is a draft until paid: it is re-priced whenever it is
edited (a held ticket is re-priced from the current settings when it is paid via
update-then-pay). Once PAID it is frozen.

Everything downstream reads the frozen data:

* **Receipt / reprint / A4 / thermal** — `SaleService#receipt` (stored sale + lines; the A4 tax
  summary is grouped by frozen rate).
* **Reports** — `Sale.taxAmount`; the tax report's "taxable sales" sums the frozen line
  `taxable_amount` of taxed lines only.
* **Refunds** — a line refund pays back `taxable_amount + tax_amount` (frozen) pro rata by
  quantity, so it includes the tax and the line's share of any discount, and never uses
  today's rate.

## What the apps see

| Contract | Where |
|---|---|
| `effectiveTaxRate` (global ON **and** item ON ? rate : 0) | product catalog responses (`/api/products/pos-catalog`), QR public products |
| line's frozen `taxRate` / `taxEnabled` / `taxableAmount` / `taxAmount` | sale line responses, held-ticket lines (`product.taxRate`) |
| ticket's `subtotal` / `taxAmount` / `total` | held-ticket responses |
| `POST /api/pos/dining-sessions/bill-preview` | table-bill totals with a reward redeemed (a reward comes off *before* tax, so it lowers tax too) |

POS, mobile, waiter and QR compute their cart preview from `effectiveTaxRate` with
the same rules; the customer display shows what the POS broadcasts. The payment
screens compare the backend's sale total with the amount they asked for and stop
if they differ (`paymentScreenTotalChanged`) — the customer is never charged an
amount that differs from the recorded sale.

A Tax row is shown only when tax > 0 (no "Tax 0%" anywhere).

## Known limits

* A table-bill reward lands on the **largest ticket** (unchanged behavior); the tax it saves
  is therefore that ticket's lines' tax.
* Money is rounded to 2 decimals in every currency (KHR included); there is no
  whole-riel rounding of tax.
* The Angular apps (`admin-panel-angular`, `frontend`) were not reworked: their POS still
  previews with a flat rate (the backend ignores it and prices per item).
