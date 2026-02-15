# Cashier Daily Flow Enhancements - Implementation Plan

**Created**: February 6, 2026  
**Status**: 95% Complete → 100% Target  
**Remaining Work**: 3 Enhancement Tasks  
**Estimated Effort**: 12-16 hours

---

## 🎯 Enhancement Overview

Based on the [CASHIER_DAILY_WORKFLOW.md](CASHIER_DAILY_WORKFLOW.md) analysis, we have 3 priority enhancements to complete the cashier workflow:

| #   | Enhancement               | Priority | Effort | Impact                        |
| --- | ------------------------- | -------- | ------ | ----------------------------- |
| 1   | **Thermal Receipt Style** | P1       | 4-6h   | High - Better printing        |
| 2   | **Manager Approval UI**   | P1       | 4-5h   | High - Operational safety     |
| 3   | **Z-Report PDF Export**   | P2       | 4-5h   | Medium - End-of-day reporting |

**Total Estimated Effort**: 12-16 hours (1.5-2 days)

---

## 📋 Task 1: Thermal Receipt Style (80mm Width)

### Current State

- Receipt uses standard HTML table layout with borders
- Font: Arial 12px
- Width: 100% (responsive)
- Style: Professional invoice look

### Target State

- Thermal printer optimized (80mm = ~300px width)
- Monospace font for alignment
- No borders (thermal printers don't render well)
- Condensed layout for paper saving
- Dual language support (Khmer + English)

### Implementation Steps

#### Backend Changes

**File**: `backend/src/main/java/com/kaknnea/pos/service/SaleService.java`

**Step 1.1**: Create thermal receipt HTML template method

```java
private String generateThermalReceiptHtml(SaleDtos.ReceiptResponse receipt) {
    StringBuilder html = new StringBuilder();
    html.append("<!DOCTYPE html><html><head>")
        .append("<meta charset='UTF-8'>")
        .append("<style>")
        .append("@page { size: 80mm auto; margin: 0; }")
        .append("body { ")
        .append("  font-family: 'Courier New', monospace; ")
        .append("  font-size: 10px; ")
        .append("  width: 80mm; ")
        .append("  margin: 0 auto; ")
        .append("  padding: 5mm; ")
        .append("  color: #000; ")
        .append("}")
        .append(".center { text-align: center; }")
        .append(".bold { font-weight: bold; }")
        .append(".line { border-top: 1px dashed #000; margin: 3px 0; }")
        .append(".row { display: flex; justify-content: space-between; }")
        .append(".total { font-size: 12px; font-weight: bold; }")
        .append("</style></head><body>");

    // Header
    html.append("<div class='center bold'>")
        .append(receipt.getBusinessName()).append("<br>")
        .append(receipt.getAddress()).append("<br>")
        .append(receipt.getPhone()).append("<br>")
        .append("</div>")
        .append("<div class='line'></div>");

    // Invoice info
    html.append("<div class='center'>")
        .append("វិក្កយបត្រលេខ / Invoice #").append(receipt.getSaleId()).append("<br>")
        .append(java.time.LocalDateTime.now().format(
            java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")))
        .append("</div>")
        .append("<div class='line'></div>");

    // Items
    if (receipt.getLines() != null) {
        for (var line : receipt.getLines()) {
            html.append("<div>")
                .append(line.getNameKm() != null ? line.getNameKm() : line.getNameEn())
                .append("</div>")
                .append("<div class='row'>")
                .append("  <span>")
                .append(line.getQty()).append(" x ")
                .append(String.format("%,.0f", line.getUnitPrice()))
                .append("</span>")
                .append("  <span>")
                .append(String.format("%,.0f", line.getLineTotal()))
                .append("</span>")
                .append("</div>");
        }
    }

    html.append("<div class='line'></div>");

    // Totals
    html.append("<div class='row'>")
        .append("  <span>សរុបរង / Subtotal:</span>")
        .append("  <span>").append(String.format("%,.0f", receipt.getSubtotal())).append("</span>")
        .append("</div>");

    if (receipt.getDiscountAmount() != null && receipt.getDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
        html.append("<div class='row'>")
            .append("  <span>បញ្ចុះតម្លៃ / Discount:</span>")
            .append("  <span>-").append(String.format("%,.0f", receipt.getDiscountAmount())).append("</span>")
            .append("</div>");
    }

    if (receipt.getTaxAmount() != null && receipt.getTaxAmount().compareTo(BigDecimal.ZERO) > 0) {
        html.append("<div class='row'>")
            .append("  <span>ពន្ធ / Tax:</span>")
            .append("  <span>").append(String.format("%,.0f", receipt.getTaxAmount())).append("</span>")
            .append("</div>");
    }

    html.append("<div class='line'></div>");
    html.append("<div class='row total'>")
        .append("  <span>សរុប / TOTAL:</span>")
        .append("  <span>៛").append(String.format("%,.0f", receipt.getTotal())).append("</span>")
        .append("</div>");

    // Footer
    String footer = getReceiptFooter();
    if (footer != null && !footer.isEmpty()) {
        html.append("<div class='line'></div>")
            .append("<div class='center'>").append(footer).append("</div>");
    }

    html.append("<div class='center' style='margin-top: 5mm;'>")
        .append("អរគុណ! / Thank You!")
        .append("</div>");

    html.append("</body></html>");
    return html.toString();
}

private String getReceiptFooter() {
    return businessSettingsRepository.findAll().stream()
        .findFirst()
        .map(s -> s.getReceiptFooter())
        .orElse("");
}
```

**Step 1.2**: Update `invoicePdf()` method to support thermal style

```java
public byte[] invoicePdf(Long id, Boolean thermal) {
    var receipt = receipt(id);
    String html = (thermal != null && thermal)
        ? generateThermalReceiptHtml(receipt)
        : generateStandardInvoiceHtml(receipt); // existing method
    return pdfService.renderHtmlToPdf(html);
}
```

**Step 1.3**: Update controller endpoint

**File**: `backend/src/main/java/com/kaknnea/pos/controller/SaleController.java`

```java
@GetMapping("/{id}/invoice.pdf")
@PreAuthorize("hasAuthority('PERM_POS_SALE')")
public byte[] invoicePdf(
    @PathVariable Long id,
    @RequestParam(required = false, defaultValue = "false") Boolean thermal
) {
    return saleService.invoicePdf(id, thermal);
}
```

#### Frontend Changes

**File**: `frontend/src/app/features/pos/pos-page.component.ts`

**Step 1.4**: Add thermal receipt option

```typescript
printBillBeforePay() {
  const draft = {
    customerId: this.selectedCustomerId(),
    items: this.orderService.cartItems().map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount || 0,
      note: item.note
    })),
    orderMode: this.mode(),
    tableNumber: this.tableNumber(),
    status: 'DRAFT',
    paid: false
  };

  this.api.post<any>('/api/pos/sales', draft).subscribe({
    next: (res) => {
      this.lastDraftSaleId = res.id;
      // Use thermal=true for pre-payment bills
      const pdfUrl = `/api/pos/sales/${res.id}/invoice.pdf?thermal=true`;
      this.api.getBlob(pdfUrl).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          window.open(url, '_blank');
        },
        error: (err) => {
          this.toast.error('Failed to generate bill');
        }
      });
    },
    error: (err) => {
      this.toast.error('Failed to create draft sale');
    }
  });
}

confirmPaymentWithPrint() {
  this.confirmPayment(() => {
    const id = this.lastDraftSaleId || this.lastCompletedSaleId;
    if (id) {
      // Use thermal=false for post-payment receipts (standard format)
      const pdfUrl = `/api/pos/sales/${id}/invoice.pdf?thermal=false`;
      this.api.getBlob(pdfUrl).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          window.open(url, '_blank');
        }
      });
    }
  });
}
```

#### Testing

**Step 1.5**: Manual testing checklist

- [ ] Generate thermal receipt: `GET /api/pos/sales/1/invoice.pdf?thermal=true`
- [ ] Verify 80mm width renders correctly
- [ ] Check Khmer font rendering (UTF-8)
- [ ] Test with items that have discounts
- [ ] Test with/without tax
- [ ] Verify footer message displays
- [ ] Print on physical thermal printer (if available)
- [ ] Compare standard vs thermal formats side-by-side

**Acceptance Criteria**:

- ✅ Thermal receipt width = 80mm
- ✅ Monospace font for alignment
- ✅ No borders (clean thermal style)
- ✅ Dual language (Khmer + English)
- ✅ Footer from business_settings.receipt_footer
- ✅ Currency formatting: ៛123,456
- ✅ Dashed separator lines

---

## 📋 Task 2: Manager Approval UI for Shift Variance

### Current State

- Backend logic exists: throws `ApiException` if variance > threshold and user not OWNER/MANAGER
- Frontend: Basic shift close in `cashdrawer-page.component.ts`
- No UI for manager approval flow

### Target State

- Cashier submits closing amount → detects variance
- If variance > 10.00 KHR → shows "Manager Approval Required" modal
- Manager enters PIN or scans badge → system verifies role
- If approved → shift closes with audit log
- If denied → cashier must recount

### Implementation Steps

#### Backend Changes

**File**: `backend/src/main/java/com/kaknnea/pos/service/ShiftService.java`

**Step 2.1**: Add manager approval method

```java
@Transactional
public ShiftDtos.ShiftResponse approveVariance(Long shiftId, ShiftDtos.ApproveVarianceRequest request) {
    Shift shift = shiftRepository.findById(shiftId)
        .orElseThrow(() -> new ApiException("Shift not found"));

    if (!"PENDING_APPROVAL".equals(shift.getStatus())) {
        throw new ApiException("Shift not pending approval");
    }

    // Verify manager credentials
    User manager = userRepository.findByEmail(request.getManagerEmail())
        .orElseThrow(() -> new ApiException("Manager not found"));

    if (!(RoleUtil.hasRole(manager, "MANAGER") || RoleUtil.hasRole(manager, "OWNER"))) {
        throw new ApiException("User does not have manager privileges");
    }

    // Verify password/PIN
    if (!passwordEncoder.matches(request.getPassword(), manager.getPassword())) {
        throw new ApiException("Invalid credentials");
    }

    // Approve and close
    shift.setStatus("CLOSED");
    shift.setClosedAt(java.time.Instant.now());
    shift.setApprovedBy(manager);
    shift.setApprovalNote(request.getNote());

    Shift saved = shiftRepository.save(shift);

    // Audit log
    auditService.log(manager, "SHIFT_VARIANCE_APPROVED", "Shift",
        String.valueOf(shiftId), null,
        "Variance: " + shift.getVariance() + ", Note: " + request.getNote());

    return toResponse(saved);
}
```

**Step 2.2**: Update close method to handle variance

```java
@Transactional
public ShiftDtos.ShiftResponse close(Long id, ShiftDtos.CloseShiftRequest request) {
    Shift shift = shiftRepository.findById(id)
        .orElseThrow(() -> new ApiException("Shift not found"));

    if (!"OPEN".equals(shift.getStatus())) {
        throw new ApiException("Shift not open");
    }

    BigDecimal cashSales = paymentRepository.sumByMethodSince("CASH",
        java.time.LocalDateTime.ofInstant(shift.getOpenedAt(), java.time.ZoneOffset.UTC));
    BigDecimal expected = shift.getOpeningCash().add(cashSales);
    BigDecimal variance = request.getClosingCash().subtract(expected)
        .setScale(2, RoundingMode.HALF_UP);

    shift.setClosingCash(request.getClosingCash());
    shift.setExpectedCash(expected);
    shift.setVariance(variance);

    // Check variance threshold
    if (variance.abs().compareTo(VARIANCE_THRESHOLD) > 0) {
        if (RoleUtil.hasRole("OWNER") || RoleUtil.hasRole("MANAGER")) {
            // Manager/Owner can self-approve
            shift.setStatus("CLOSED");
            shift.setClosedAt(java.time.Instant.now());
        } else {
            // Cashier needs approval
            shift.setStatus("PENDING_APPROVAL");
            // Don't set closedAt yet
        }
    } else {
        // Variance acceptable, auto-close
        shift.setStatus("CLOSED");
        shift.setClosedAt(java.time.Instant.now());
    }

    User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElseThrow();
    shift.setClosedBy(actor);

    Shift saved = shiftRepository.save(shift);

    if ("CLOSED".equals(saved.getStatus())) {
        auditService.log(actor, "SHIFT_CLOSE", "Shift", String.valueOf(saved.getId()), null, saved);
    } else {
        auditService.log(actor, "SHIFT_CLOSE_PENDING", "Shift", String.valueOf(saved.getId()), null,
            "Variance: " + variance + " exceeds threshold, pending manager approval");
    }

    return toResponse(saved);
}
```

**Step 2.3**: Add DTO classes

**File**: `backend/src/main/java/com/kaknnea/pos/dto/ShiftDtos.java`

```java
public static class ApproveVarianceRequest {
    private String managerEmail;
    private String password;
    private String note;

    // getters/setters
}
```

**Step 2.4**: Update controller

**File**: `backend/src/main/java/com/kaknnea/pos/controller/ShiftController.java`

```java
@PostMapping("/{id}/approve-variance")
@PreAuthorize("hasAnyAuthority('PERM_MANAGER', 'PERM_OWNER')")
public ResponseEntity<ShiftDtos.ShiftResponse> approveVariance(
    @PathVariable Long id,
    @Valid @RequestBody ShiftDtos.ApproveVarianceRequest request
) {
    return ResponseEntity.ok(shiftService.approveVariance(id, request));
}
```

**Step 2.5**: Add `approved_by` and `approval_note` columns

**File**: `backend/src/main/resources/db/migration/V27__shift_approval_columns.sql`

```sql
ALTER TABLE shifts
ADD COLUMN approved_by_id BIGINT NULL AFTER closed_by_id,
ADD COLUMN approval_note TEXT NULL AFTER approved_by_id,
ADD CONSTRAINT fk_shift_approved_by FOREIGN KEY (approved_by_id) REFERENCES users(id);
```

#### Frontend Changes

**File**: `frontend/src/app/pos/components/manager-approval-modal.component.ts` (NEW)

**Step 2.6**: Create manager approval modal

```typescript
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { NgIf } from "@angular/common";

@Component({
  selector: "pos-manager-approval-modal",
  standalone: true,
  imports: [FormsModule, NgIf],
  template: `
    <div class="pos-modal" *ngIf="open">
      <div class="pos-modal-card max-w-md">
        <div class="flex items-center justify-between mb-4">
          <div>
            <div class="text-lg font-bold text-red-600">
              ⚠️ Manager Approval Required
            </div>
            <div class="text-sm text-slate-600">
              Cash variance exceeds threshold
            </div>
          </div>
        </div>

        <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
          <div class="text-sm text-slate-700">
            <div class="flex justify-between">
              <span>Expected Cash:</span>
              <span class="font-bold"
                >៛{{ expectedCash | number: "1.2-2" }}</span
              >
            </div>
            <div class="flex justify-between">
              <span>Counted Cash:</span>
              <span class="font-bold"
                >៛{{ countedCash | number: "1.2-2" }}</span
              >
            </div>
            <div
              class="flex justify-between mt-2 pt-2 border-t border-yellow-300"
            >
              <span>Variance:</span>
              <span
                class="font-bold"
                [class.text-red-600]="variance < 0"
                [class.text-green-600]="variance > 0"
              >
                {{ variance >= 0 ? "+" : "" }}៛{{ variance | number: "1.2-2" }}
              </span>
            </div>
          </div>
        </div>

        <div class="space-y-3">
          <div>
            <label class="pos-label">Manager Email</label>
            <input
              type="email"
              class="pos-input"
              [(ngModel)]="managerEmail"
              placeholder="manager@kaknnea.local"
            />
          </div>
          <div>
            <label class="pos-label">Password</label>
            <input
              type="password"
              class="pos-input"
              [(ngModel)]="password"
              placeholder="Enter manager password"
            />
          </div>
          <div>
            <label class="pos-label">Approval Note (Optional)</label>
            <textarea
              class="pos-input"
              rows="2"
              [(ngModel)]="note"
              placeholder="Reason for variance..."
            ></textarea>
          </div>
        </div>

        <div class="flex gap-2 mt-4">
          <button class="pos-secondary-button flex-1" (click)="cancel.emit()">
            Cancel
          </button>
          <button
            class="pos-button flex-1"
            (click)="approve()"
            [disabled]="!managerEmail || !password"
          >
            Approve & Close Shift
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ManagerApprovalModalComponent {
  @Input() open = false;
  @Input() expectedCash = 0;
  @Input() countedCash = 0;
  @Input() variance = 0;
  @Output() cancel = new EventEmitter<void>();
  @Output() confirm = new EventEmitter<{
    email: string;
    password: string;
    note: string;
  }>();

  managerEmail = "";
  password = "";
  note = "";

  approve() {
    this.confirm.emit({
      email: this.managerEmail,
      password: this.password,
      note: this.note,
    });
  }
}
```

**File**: `frontend/src/app/pos/pages/cashdrawer-page.component.ts`

**Step 2.7**: Update cashdrawer page to handle approval flow

```typescript
// Add to imports
import { ManagerApprovalModalComponent } from '../components/manager-approval-modal.component';

// Add to component
showApprovalModal = signal(false);
pendingShift = signal<any>(null);
expectedCash = signal(0);
countedCash = signal(0);
variance = signal(0);

closeShift() {
  const shift = this.shiftService.currentShift();
  if (!shift) return;

  const closingCash = prompt('Enter closing cash amount:');
  if (!closingCash) return;

  this.shiftService.closeShift(shift.id, parseFloat(closingCash)).subscribe({
    next: (res) => {
      if (res.status === 'PENDING_APPROVAL') {
        // Show manager approval modal
        this.pendingShift.set(res);
        this.expectedCash.set(res.expectedCash);
        this.countedCash.set(res.closingCash);
        this.variance.set(res.variance);
        this.showApprovalModal.set(true);
      } else {
        // Closed successfully
        this.toast.success('Shift closed successfully');
        this.shiftService.loadCurrentShift();
      }
    },
    error: (err) => {
      this.toast.error(err.error?.message || 'Failed to close shift');
    }
  });
}

approveVariance(data: {email: string, password: string, note: string}) {
  const shift = this.pendingShift();
  if (!shift) return;

  this.api.post(`/api/shifts/${shift.id}/approve-variance`, {
    managerEmail: data.email,
    password: data.password,
    note: data.note
  }).subscribe({
    next: () => {
      this.toast.success('Shift approved and closed');
      this.showApprovalModal.set(false);
      this.shiftService.loadCurrentShift();
    },
    error: (err) => {
      this.toast.error(err.error?.message || 'Approval failed');
    }
  });
}
```

#### Database Migration

**Step 2.8**: Run Flyway migration

```bash
cd backend
./mvnw flyway:migrate
# Or restart backend to auto-apply V27
```

#### Testing

**Step 2.9**: Test approval workflow

- [ ] Close shift with variance > 10.00 as CASHIER → should show approval modal
- [ ] Submit with invalid manager credentials → should show error
- [ ] Submit with valid MANAGER credentials → should close shift
- [ ] Close shift with variance < 10.00 → should auto-close
- [ ] Close shift as OWNER with variance > 10.00 → should auto-close (self-approve)
- [ ] Check audit logs for SHIFT_VARIANCE_APPROVED event

**Acceptance Criteria**:

- ✅ Variance detection works (threshold = 10.00 KHR)
- ✅ Approval modal shows expected/counted/variance
- ✅ Manager authentication validates credentials
- ✅ Shift status transitions: OPEN → PENDING_APPROVAL → CLOSED
- ✅ Audit log records approval with manager info
- ✅ Owner/Manager can self-approve

---

## 📋 Task 3: Z-Report PDF Export

### Current State

- Backend has reports endpoints (`GET /api/reports/daily`)
- Frontend shows basic transaction lists
- No PDF export functionality

### Target State

- Daily Z-report PDF with:
  - Date range summary
  - Total sales by payment method
  - Shift summaries
  - Top products
  - Variance report
  - Cashier performance

### Implementation Steps

#### Backend Changes

**File**: `backend/src/main/java/com/kaknnea/pos/service/ReportService.java` (NEW)

**Step 3.1**: Create ReportService

```java
package com.kaknnea.pos.service;

import com.kaknnea.pos.dto.ReportDtos;
import com.kaknnea.pos.repository.*;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class ReportService {
    private final SaleRepository saleRepository;
    private final ShiftRepository shiftRepository;
    private final PaymentRepository paymentRepository;
    private final PdfService pdfService;
    private final BusinessSettingsRepository businessSettingsRepository;

    public ReportService(SaleRepository saleRepository, ShiftRepository shiftRepository,
            PaymentRepository paymentRepository, PdfService pdfService,
            BusinessSettingsRepository businessSettingsRepository) {
        this.saleRepository = saleRepository;
        this.shiftRepository = shiftRepository;
        this.paymentRepository = paymentRepository;
        this.pdfService = pdfService;
        this.businessSettingsRepository = businessSettingsRepository;
    }

    public byte[] dailyZReportPdf(LocalDate date) {
        var report = generateDailyReport(date);
        String html = generateZReportHtml(report);
        return pdfService.renderHtmlToPdf(html);
    }

    private ReportDtos.DailyReport generateDailyReport(LocalDate date) {
        var startOfDay = date.atStartOfDay();
        var endOfDay = date.plusDays(1).atStartOfDay();

        // Query sales, payments, shifts for date range
        var sales = saleRepository.findByCreatedAtBetween(startOfDay, endOfDay);
        var shifts = shiftRepository.findByOpenedAtBetween(
            startOfDay.atZone(java.time.ZoneId.systemDefault()).toInstant(),
            endOfDay.atZone(java.time.ZoneId.systemDefault()).toInstant()
        );

        ReportDtos.DailyReport report = new ReportDtos.DailyReport();
        report.setDate(date);
        report.setTotalSales(sales.stream()
            .map(s -> s.getGrandTotal())
            .reduce(BigDecimal.ZERO, BigDecimal::add));
        report.setTransactionCount(sales.size());

        // Payment method breakdown
        Map<String, BigDecimal> byMethod = new HashMap<>();
        for (var sale : sales) {
            var payments = sale.getPayments();
            for (var payment : payments) {
                byMethod.merge(payment.getMethod(), payment.getAmount(), BigDecimal::add);
            }
        }
        report.setPaymentMethodBreakdown(byMethod);

        // Shift summaries
        List<ReportDtos.ShiftSummary> shiftSummaries = new ArrayList<>();
        for (var shift : shifts) {
            ReportDtos.ShiftSummary summary = new ReportDtos.ShiftSummary();
            summary.setShiftId(shift.getId());
            summary.setOpenedBy(shift.getOpenedBy().getName());
            summary.setOpenedAt(shift.getOpenedAt());
            summary.setClosedAt(shift.getClosedAt());
            summary.setVariance(shift.getVariance());
            summary.setStatus(shift.getStatus());
            shiftSummaries.add(summary);
        }
        report.setShifts(shiftSummaries);

        return report;
    }

    private String generateZReportHtml(ReportDtos.DailyReport report) {
        var settings = businessSettingsRepository.findAll().stream().findFirst().orElse(null);

        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html><head><meta charset='UTF-8'>")
            .append("<style>")
            .append("body { font-family: Arial, sans-serif; font-size: 12px; max-width: 800px; margin: 0 auto; padding: 20px; }")
            .append(".header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }")
            .append(".title { font-size: 20px; font-weight: bold; }")
            .append(".section { margin: 20px 0; }")
            .append(".section-title { font-size: 14px; font-weight: bold; background: #f0f0f0; padding: 5px; margin-bottom: 10px; }")
            .append("table { width: 100%; border-collapse: collapse; }")
            .append("th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }")
            .append("th { background: #f8f8f8; }")
            .append(".text-right { text-align: right; }")
            .append(".total-row { font-weight: bold; background: #f0f0f0; }")
            .append("</style></head><body>");

        // Header
        html.append("<div class='header'>")
            .append("<div class='title'>DAILY Z-REPORT</div>");
        if (settings != null) {
            html.append("<div>").append(settings.getBusinessName()).append("</div>")
                .append("<div>").append(settings.getAddress()).append("</div>");
        }
        html.append("<div>Report Date: ").append(report.getDate()).append("</div>")
            .append("<div>Generated: ").append(java.time.LocalDateTime.now()).append("</div>")
            .append("</div>");

        // Sales Summary
        html.append("<div class='section'>")
            .append("<div class='section-title'>SALES SUMMARY</div>")
            .append("<table>")
            .append("<tr><th>Metric</th><th class='text-right'>Value</th></tr>")
            .append("<tr><td>Total Transactions</td><td class='text-right'>")
            .append(report.getTransactionCount()).append("</td></tr>")
            .append("<tr class='total-row'><td>TOTAL SALES</td><td class='text-right'>៛")
            .append(String.format("%,.2f", report.getTotalSales())).append("</td></tr>")
            .append("</table>")
            .append("</div>");

        // Payment Methods
        html.append("<div class='section'>")
            .append("<div class='section-title'>PAYMENT METHOD BREAKDOWN</div>")
            .append("<table>")
            .append("<tr><th>Method</th><th class='text-right'>Amount</th></tr>");
        for (var entry : report.getPaymentMethodBreakdown().entrySet()) {
            html.append("<tr><td>").append(entry.getKey()).append("</td><td class='text-right'>៛")
                .append(String.format("%,.2f", entry.getValue())).append("</td></tr>");
        }
        html.append("</table></div>");

        // Shifts
        html.append("<div class='section'>")
            .append("<div class='section-title'>SHIFT SUMMARY</div>")
            .append("<table>")
            .append("<tr><th>Shift ID</th><th>Opened By</th><th>Status</th><th class='text-right'>Variance</th></tr>");
        for (var shift : report.getShifts()) {
            html.append("<tr><td>").append(shift.getShiftId()).append("</td>")
                .append("<td>").append(shift.getOpenedBy()).append("</td>")
                .append("<td>").append(shift.getStatus()).append("</td>")
                .append("<td class='text-right'>")
                .append(shift.getVariance() != null ? String.format("៛%,.2f", shift.getVariance()) : "-")
                .append("</td></tr>");
        }
        html.append("</table></div>");

        html.append("</body></html>");
        return html.toString();
    }
}
```

**Step 3.2**: Create DTOs

**File**: `backend/src/main/java/com/kaknnea/pos/dto/ReportDtos.java` (NEW)

```java
package com.kaknnea.pos.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class ReportDtos {
    public static class DailyReport {
        private LocalDate date;
        private BigDecimal totalSales;
        private Integer transactionCount;
        private Map<String, BigDecimal> paymentMethodBreakdown;
        private List<ShiftSummary> shifts;

        // getters/setters
    }

    public static class ShiftSummary {
        private Long shiftId;
        private String openedBy;
        private Instant openedAt;
        private Instant closedAt;
        private BigDecimal variance;
        private String status;

        // getters/setters
    }
}
```

**Step 3.3**: Create controller

**File**: `backend/src/main/java/com/kaknnea/pos/controller/ReportController.java`

```java
@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/daily-z-report.pdf")
    @PreAuthorize("hasAnyAuthority('PERM_REPORT_VIEW', 'PERM_MANAGER', 'PERM_OWNER')")
    public ResponseEntity<byte[]> dailyZReport(
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        if (date == null) {
            date = LocalDate.now();
        }
        byte[] pdf = reportService.dailyZReportPdf(date);
        return ResponseEntity.ok()
            .header("Content-Type", "application/pdf")
            .header("Content-Disposition", "attachment; filename=z-report-" + date + ".pdf")
            .body(pdf);
    }
}
```

#### Frontend Changes

**File**: `frontend/src/app/features/reports/reports-page.component.ts`

**Step 3.4**: Add Z-report export button

```typescript
exportZReport() {
  const date = this.selectedDate() || new Date().toISOString().split('T')[0];
  const url = `/api/reports/daily-z-report.pdf?date=${date}`;

  this.api.getBlob(url).subscribe({
    next: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `z-report-${date}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      this.toast.success('Z-Report downloaded');
    },
    error: (err) => {
      this.toast.error('Failed to generate Z-Report');
    }
  });
}
```

**Step 3.5**: Update template

```html
<button class="pos-button" (click)="exportZReport()">
  📄 Download Z-Report (PDF)
</button>
```

#### Testing

**Step 3.6**: Test Z-report generation

- [ ] Generate Z-report for today: `GET /api/reports/daily-z-report.pdf`
- [ ] Generate for specific date: `GET /api/reports/daily-z-report.pdf?date=2026-02-05`
- [ ] Verify PDF contains:
  - [ ] Business info header
  - [ ] Total sales + transaction count
  - [ ] Payment method breakdown
  - [ ] Shift summaries with variance
- [ ] Test download via frontend button
- [ ] Verify permissions (only MANAGER/OWNER can access)

**Acceptance Criteria**:

- ✅ PDF generated with complete daily summary
- ✅ Payment method breakdown accurate
- ✅ Shift variance displayed
- ✅ Date parameter works (today by default)
- ✅ Download as attachment with filename
- ✅ Permission check enforced

---

## 🚀 Implementation Order

### Day 1 (8 hours)

- **Morning** (4h): Task 1 - Thermal Receipt Style
  - Backend: thermal HTML template + controller param
  - Frontend: thermal=true/false in PDF requests
  - Test: Manual PDF generation
- **Afternoon** (4h): Task 2 - Manager Approval (Part 1)
  - Backend: approval method + DTO
  - Migration: V27 approval columns
  - Test: Backend API endpoint

### Day 2 (8 hours)

- **Morning** (4h): Task 2 - Manager Approval (Part 2)
  - Frontend: manager approval modal component
  - Integration: cashdrawer page approval flow
  - Test: Full workflow with variance scenarios
- **Afternoon** (4h): Task 3 - Z-Report PDF
  - Backend: ReportService + controller
  - Frontend: export button
  - Test: PDF generation and download

---

## ✅ Definition of Done

All tasks complete when:

- ✅ Code committed to main branch
- ✅ All tests passing (manual + automated)
- ✅ Documentation updated (API.md)
- ✅ User acceptance testing complete
- ✅ No regression in existing features
- ✅ Performance acceptable (<2s for PDF generation)

---

## 📦 Deliverables

1. **Thermal Receipt**: 80mm optimized PDF format
2. **Manager Approval**: UI flow + backend validation
3. **Z-Report**: Daily financial summary PDF export
4. **Migration**: V27 database schema update
5. **Tests**: Manual test checklist completed
6. **Docs**: API endpoints documented

---

**Total Effort**: 12-16 hours  
**Target Completion**: February 8, 2026  
**Status**: Ready to start 🚀
