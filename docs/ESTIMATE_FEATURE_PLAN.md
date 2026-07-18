# Implementation Plan: Sales Estimate/Quotation Feature

> QuickBooks-style Estimate module for KAKNNEA POS
> **Status:** Planned | **Target:** End-to-end integration tested

---

## Overview

Add a full **Estimate/Quotation** workflow to the existing `Sale` entity, reusing the sales order form UI. Inspired by QuickBooks' estimate lifecycle:

```
DRAFT ──→ SEND ──→ PENDING ──→ ACCEPTED ──→ CONVERT TO SALE
                         │          │
                         ├──→ DECLINED    └──→ CONVERT TO SALES ORDER
                         └──→ EXPIRED
```

---

## Phase 1: Backend Data Model

### 1.1 Database Migration — `V105__add_estimate_fields_to_sales.sql`

Add estimate-specific columns to the existing `sales` table:

```sql
ALTER TABLE sales
  ADD COLUMN estimate_expiry_date DATE NULL AFTER deposit_amount,
  ADD COLUMN estimate_sent_at     DATETIME NULL AFTER estimate_expiry_date,
  ADD COLUMN estimate_accepted_at DATETIME NULL AFTER estimate_sent_at,
  ADD COLUMN estimate_declined_at DATETIME NULL AFTER estimate_accepted_at,
  ADD COLUMN estimate_decline_reason VARCHAR(500) NULL AFTER estimate_declined_at,
  ADD COLUMN converted_from_estimate_id BIGINT NULL AFTER estimate_decline_reason,
  ADD INDEX idx_sales_estimate_status (status, estimate_expiry_date);
```

### 1.2 Sale Entity — Add Fields

```java
// In Sale.java
@Column(name = "estimate_expiry_date")
private LocalDate estimateExpiryDate;

@Column(name = "estimate_sent_at")
private Instant estimateSentAt;

@Column(name = "estimate_accepted_at")
private Instant estimateAcceptedAt;

@Column(name = "estimate_declined_at")
private Instant estimateDeclinedAt;

@Column(name = "estimate_decline_reason", length = 500)
private String estimateDeclineReason;

@Column(name = "converted_from_estimate_id")
private Long convertedFromEstimateId;
```

### 1.3 Sale Statuses — Add Estimate States

New statuses to use on the existing `Sale.status` field:
- `ESTIMATE` — estimate/quotation (replaces `DRAFT` for estimates)
- `ESTIMATE_SENT` — sent to customer, awaiting response  
- `ESTIMATE_ACCEPTED` — customer accepted
- `ESTIMATE_DECLINED` — customer declined
- `ESTIMATE_EXPIRED` — past expiry date

---

## Phase 2: Backend API

### 2.1 SaleController — New Endpoints

| Method | Endpoint | Permission | Description |
|--------|----------|-----------|-------------|
| `POST` | `/api/pos/sales/{id}/send-estimate` | PERM_POS_SALE | Mark as sent, email PDF to customer |
| `POST` | `/api/pos/sales/{id}/accept-estimate` | PERM_POS_SALE | Mark estimate as accepted by customer |
| `POST` | `/api/pos/sales/{id}/decline-estimate` | PERM_POS_SALE | Mark estimate as declined (with reason) |
| `POST` | `/api/pos/sales/{id}/convert-from-estimate` | PERM_POS_SALE | Convert accepted estimate → new Sale |
| `GET` | `/api/pos/sales/{id}/estimate.pdf` | PERM_POS_SALE | Generate estimate PDF |
| `GET` | `/api/pos/estimates` | PERM_POS_SALE | List estimates (filtered by status) |

### 2.2 SaleService — New Methods

```java
// Send estimate to customer
@Transactional
public SaleDtos.SaleResponse sendEstimate(Long id) {
    Sale sale = findEstimateOrThrow(id);
    sale.setStatus("ESTIMATE_SENT");
    sale.setEstimateSentAt(Instant.now());
    Sale saved = saleRepository.save(sale);
    
    // Generate PDF and email
    byte[] pdf = pdfService.renderHtmlToPdf(buildEstimateHtml(saved));
    String customerEmail = saved.getCustomer().getEmail();
    emailService.sendEstimate(customerEmail, saved.getCustomer().getName(), saved, pdf);
    
    auditService.log(actor, "ESTIMATE_SENT", "Sale", String.valueOf(id), null, saved);
    return toResponse(saved);
}

// Accept estimate
@Transactional
public SaleDtos.SaleResponse acceptEstimate(Long id) {
    Sale sale = findEstimateOrThrow(id);
    if (!"ESTIMATE_SENT".equals(sale.getStatus())) {
        throw new ApiException("Only sent estimates can be accepted");
    }
    sale.setStatus("ESTIMATE_ACCEPTED");
    sale.setEstimateAcceptedAt(Instant.now());
    Sale saved = saleRepository.save(sale);
    auditService.log(actor, "ESTIMATE_ACCEPTED", "Sale", String.valueOf(id), null, saved);
    return toResponse(saved);
}

// Decline estimate
@Transactional
public SaleDtos.SaleResponse declineEstimate(Long id, String reason) {
    Sale sale = findEstimateOrThrow(id);
    sale.setStatus("ESTIMATE_DECLINED");
    sale.setEstimateDeclinedAt(Instant.now());
    sale.setEstimateDeclineReason(reason);
    Sale saved = saleRepository.save(sale);
    auditService.log(actor, "ESTIMATE_DECLINED", "Sale", String.valueOf(id), null, saved);
    return toResponse(saved);
}

// Convert accepted estimate to paid sale
@Transactional
public SaleDtos.SaleResponse convertEstimateToSale(Long id) {
    Sale estimate = findEstimateOrThrow(id);
    if (!"ESTIMATE_ACCEPTED".equals(estimate.getStatus())) {
        throw new ApiException("Only accepted estimates can be converted");
    }
    
    // Create new Sale from estimate data
    Sale sale = new Sale();
    // Copy all fields from estimate
    copyEstimateToSale(estimate, sale);
    sale.setStatus("DRAFT");
    sale.setConvertedFromEstimateId(estimate.getId());
    Sale saved = saleRepository.save(sale);
    
    // Mark estimate as converted
    estimate.setStatus("ESTIMATE_CONVERTED");
    saleRepository.save(estimate);
    
    auditService.log(actor, "ESTIMATE_CONVERTED", "Sale", String.valueOf(estimate.getId()),
        "Converted to sale #" + saved.getId(), saved);
    return toResponse(saved);
}

// Helper to generate estimate HTML for PDF
private String buildEstimateHtml(Sale sale) {
    // Reuse invoice HTML template with "ESTIMATE" watermark
    // Different header, show expiry date, different footer
}

// List estimates
public List<SaleDtos.SaleResponse> listEstimates(String status) {
    // Query sales where type is estimate-related status
}
```

### 2.3 Estimate PDF Template

Create `estimate.html` template in `src/main/resources/templates/`:
- "ESTIMATE" watermark/label (not "INVOICE")
- Estimate number format: `EST-{saleNumber}` or `EST-{id}`
- Expiry date prominently displayed
- Terms and conditions section
- Same line items as invoice
- Different footer ("This is an estimate, not an invoice")

### 2.4 Email Template

Add `sendEstimate()` method in `EmailService.java`:
```java
public void sendEstimate(String to, String customerName, 
        SaleDtos.SaleResponse estimate, byte[] pdf) {
    // Subject: "Estimate from KAKNNEA POS"
    // Body: "Dear {name}, please find attached estimate #{id}..."
    // Attach estimate PDF
}
```

---

## Phase 3: Frontend (Angular)

### 3.1 Route Updates — `app.routes.ts`

```typescript
{ path: 'estimates', loadComponent: SalesOrdersPageComponent, data: { listMode: 'estimates' } },
{ path: 'estimates/new', loadComponent: SalesOrderFormPageComponent, data: { formMode: 'estimate' } },
{ path: 'estimates/:id/edit', loadComponent: SalesOrderFormPageComponent, data: { formMode: 'estimate' } },
{ path: 'estimates/:id', loadComponent: SalesOrderFormPageComponent, data: { formMode: 'estimate', readOnly: true } },
```

### 3.2 Sales Order Form — Estimate Mode

In `sales-order-form-page.component.ts`:

**Form changes when `formMode === 'estimate'`:**
- Header shows "New Estimate" instead of "New Sales Order"
- Document number shows `EST-{id}` instead of `SO-{id}` or `INV-{id}`
- Add **Expiry Date** field (default 30 days from now)
- Add **Terms & Conditions** textarea
- Remove payment/deposit section for estimates
- Add estimate-specific action buttons:

```html
<!-- Estimate mode buttons -->
<button *ngIf="isEstimateMode()" (click)="sendEstimate()">
  Send Estimate
</button>
<button *ngIf="isEstimateMode()" (click)="printEstimate()">
  Print
</button>
```

**Post-save actions for estimates:**
```typescript
saveDraft(action) {
  // ... existing save logic, but with estimate-specific routing
  // Navigate to estimate view with "Send Estimate" option
}

sendEstimate() {
  this.api.post(`/api/pos/sales/${id}/send-estimate`, {}).subscribe(...)
}
```

**View modes for already-sent estimates:**
```html
<!-- Status: SENT — show accept/decline buttons -->
<button (click)="markAccepted()">Mark as Accepted</button>
<button (click)="markDeclined()">Mark as Declined</button>

<!-- Status: ACCEPTED — show convert button -->  
<button (click)="convertToSale()">Convert to Sale</button>
```

### 3.3 Sales Orders List — Estimate Tab

In `sales-orders-page.component.ts`:

- Add `'ESTIMATE'` as a list tab option
- Show estimate-specific columns: Expiry Date, Days Remaining
- Color-coded status pills for estimate states
- Quick actions: Send, Mark Accepted, Convert

### 3.4 Sidebar/Navigation

Add "Estimates" link in the main navigation sidebar:

```typescript
// In sidebar config
{ label: 'Estimates', route: '/estimates', icon: 'description', permission: 'PERM_POS_SALE' }
```

---

## Phase 4: Integration Tests

### 4.1 Backend Test — `SaleControllerEstimateTest.java`

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class SaleControllerEstimateTest {
    
    @Test
    void createEstimate_shouldSetStatusESTIMATE() { ... }
    
    @Test
    void sendEstimate_shouldSendEmailAndSetStatus() {
        // 1. Create estimate via POST /api/pos/sales
        // 2. Send via POST /{id}/send-estimate
        // 3. Assert status = ESTIMATE_SENT
        // 4. Assert email was sent (mock JavaMailSender)
    }
    
    @Test
    void acceptEstimate_shouldSetStatusACCEPTED() { ... }
    
    @Test
    void declineEstimate_shouldSetStatusDECLINED() { ... }
    
    @Test
    void convertEstimate_shouldCreateNewSale() {
        // 1. Create + send + accept estimate
        // 2. Convert via POST /{id}/convert-from-estimate
        // 3. Assert new Sale created with same line items
        // 4. Assert original estimate status = CONVERTED
        // 5. Assert convertedFromEstimateId set
    }
    
    @Test
    void estimatePdf_shouldReturnPdf() { ... }
    
    @Test
    void cannotConvertUnacceptedEstimate() {
        // Assert 400 when trying to convert DRAFT/SENT estimate
    }
    
    @Test
    void listEstimates_shouldReturnOnlyEstimates() { ... }
}
```

### 4.2 Frontend Test — `sales-order-form-page.component.spec.ts`

```typescript
describe('SalesOrderFormPageComponent (Estimate Mode)', () => {
    it('should show estimate fields when in estimate mode', () => { ... });
    it('should call send-estimate API on Send button', () => { ... });
    it('should show accept/decline buttons for sent estimates', () => { ... });
    it('should show convert button for accepted estimates', () => { ... });
});
```

### 4.3 E2E Test — `estimate-workflow.spec.ts` (Playwright)

```typescript
test('full estimate lifecycle', async ({ page }) => {
    // 1. Login
    // 2. Navigate to Estimates
    // 3. Create new estimate with product lines
    // 4. Save as draft → verify ESTIMATE status
    // 5. Send estimate → verify status change
    // 6. Mark as accepted → verify  
    // 7. Convert to sale → verify new sale created
    // 8. Verify original estimate shows "CONVERTED"
    // 9. Verify dashboard counts updated
});
```

### 4.4 End-to-End Integration Test Scenarios

| Scenario | Steps | Assertions |
|----------|-------|-----------|
| **Happy path: Estimate → Sale** | Create → Send → Accept → Convert | Sale created with same items, prices, customer. Estimate marked CONVERTED. Stock NOT deducted on estimate, only on converted sale. |
| **Estimate declined** | Create → Send → Decline | Status = DECLINED. Decline reason saved. No sale created. |
| **Estimate expired** | Create with past expiry date → system check | Auto-mark as EXPIRED via scheduled task or on-access check. |
| **Re-send estimate** | Create → Send → Send again | New email sent. Timestamp updated. |
| **Edit draft estimate** | Create draft → Edit lines/prices → Save | Changes reflected. Status remains ESTIMATE. |
| **Permission check** | Cashier tries to convert estimate | 403 Forbidden if insufficient role. |

---

## Phase 5: Implementation Order

```
Week 1: Backend
├── Day 1: DB migration (V105) + Sale entity fields
├── Day 2: SaleService methods (send, accept, decline, convert, list, PDF)
├── Day 3: SaleController endpoints + EmailService update
├── Day 4: Estimate PDF template + unit tests
└── Day 5: Backend integration tests

Week 2: Frontend  
├── Day 1: Routes + sidebar navigation update
├── Day 2: Estimate mode in sales order form (create/edit/view)
├── Day 3: Estimate list tab + status pills
├── Day 4: Send/accept/decline/convert UI actions
└── Day 5: Frontend component tests

Week 3: Integration & E2E
├── Day 1: API integration tests (backend)
├── Day 2: E2E test with Playwright
├── Day 3: Edge cases (expired, re-send, permissions)  
├── Day 4: QA review & bug fixes
└── Day 5: Deploy to UAT + sign-off
```

---

## Summary of Effort

| Component | Files to Create | Files to Modify | Estimated Effort |
|-----------|:--------------:|:--------------:|:----------------:|
| **DB Migration** | 1 SQL | 0 | 2 hours |
| **Backend** | 2 test files | Sale.java, SaleService.java, SaleController.java, SaleDtos.java, EmailService.java, PdfService.java, AuditService (existing) | 2-3 days |
| **Frontend** | 0 | sales-order-form-page.component.ts, sales-orders-page.component.ts, sales-orders.shared.ts, app.routes.ts, nav component, i18n files | 3-4 days |
| **Tests** | 3 test files | 0 | 2 days |
| **Total** | **~6 files** | **~10 files** | **~7-9 days** |

---

## Key Design Decisions

1. **Reuse Sale entity** — No new entity needed. The `Sale` table already has all financial fields. Adding `estimate_*` columns is simpler than a new table and avoids schema duplication.
2. **Reuse Sales Order form** — The existing form already has customer, products, delivery, and notes. Adding estimate mode via a `formMode` parameter avoids duplicating the entire form component.
3. **Stock NOT deducted on estimates** — Unlike confirmed sales/orders, estimates should NOT deduct stock. The `validateSaleStockAvailable()` check should still run, but `applyStockForSale()` should only run when converting to a real sale.
4. **Estimate numbering** — Use `EST-{year}-{sequence}` format, separate from sales.
5. **Expiry auto-check** — A scheduled task or on-access check marks expired estimates automatically.

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Confusion between estimates and sales in reports | Add `documentType` filter to reports; estimates excluded from revenue by default |
| Stock held for estimates | Estimates don't reserve stock; only converted sales deduct |
| Customer email not configured | Make email optional; estimates can be printed/mailed manually |
| Existing DRAFT sales confused with estimates | New statuses are distinct (`ESTIMATE*` vs `DRAFT`); list views filter by type |
