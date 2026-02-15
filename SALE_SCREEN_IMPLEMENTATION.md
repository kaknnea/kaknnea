# 🛠️ Sale Screen Flows - Implementation Guide

**Date**: February 6, 2026  
**Target**: Complete operational Sale Screen with all flows  
**Status**: Backend complete, Frontend ready for integration

---

## 📋 Implementation Checklist

### Backend (✅ COMPLETE)

- [x] Sale entity + repositories
- [x] SaleLine entity for cart items
- [x] Payment entity + processing
- [x] Stock deduction logic
- [x] Audit logging integration
- [x] SaleController (9 endpoints)
- [x] SaleService (CRUD + operations)
- [x] Receipt generation (PDF + HTML)
- [x] Refund processing
- [x] Hold/Resume functionality
- [x] Offline queue support

### Frontend (🔄 READY FOR INTEGRATION)

- [x] POS page component (main screen)
- [x] Payment modal component
- [x] Receipt preview modal
- [x] SearchService for products
- [x] OrderService for cart management
- [x] Error handling system
- [x] Toast notifications
- [ ] Held sales list/resume
- [ ] Refund modal
- [ ] Receipt print/email

---

## 🎯 Current Implementation State

### Backend Status: FULLY OPERATIONAL

#### SaleService.java (Complete)

```java
@Service
public class SaleService {
  // Core operations
  public SaleDtos.SaleResponse create(SaleDtos.SaleCreateRequest request)
  public SaleDtos.SaleResponse update(Long id, SaleDtos.SaleCreateRequest request)
  public SaleDtos.SaleResponse hold(Long id)
  public SaleDtos.SaleResponse resume(Long id)
  public SaleDtos.SaleResponse voidSale(Long id, String reason)
  public SaleDtos.SaleResponse pay(Long id, SaleDtos.PayRequest request)
  public SaleDtos.SaleResponse refund(Long id, SaleDtos.RefundRequest request)

  // Receipt generation
  public ReceiptDtos.ReceiptResponse receipt(Long id)
  public byte[] invoicePdf(Long id, Boolean thermal)

  // Helpers
  private void applyStockForSale(Sale sale)
  private void applyReturnStock(Sale sale)
  public List<SaleDtos.SaleResponse> listByStatus(String status)
}
```

#### SaleController.java (Complete)

```java
@RestController
@RequestMapping("/api/pos/sales")
public class SaleController {
  @PostMapping                                        // Create draft
  @PutMapping("/{id}")                               // Update sale
  @PostMapping("/{id}/hold")                         // Hold sale
  @PutMapping("/{id}/hold")                          // Hold (PUT alt)
  @PutMapping("/{id}/resume")                        // Resume held
  @PutMapping("/{id}/void")                          // Void/cancel
  @PostMapping("/{id}/pay")                          // Process payment
  @PostMapping("/{id}/refund")                       // Process refund
  @GetMapping("/{id}/receipt")                       // Get receipt
  @GetMapping("/{id}/invoice.pdf")                   // PDF invoice
  @PostMapping("/{id}/email-receipt")               // Email receipt
}
```

#### Entities

```java
class Sale                    // Main transaction record
class SaleLine               // Items in transaction
class Payment                // Payment method records
class SaleDiscount           // Invoice-level discounts
class StockMovement          // Track inventory changes
```

---

### Frontend Status: INTEGRATION READY

#### Components Available

1. **pos-page.component.ts** - Main POS screen
2. **payment-modal.component.ts** - Payment entry
3. **payment-confirmation.component.ts** - Receipt preview
4. **search component** - Product lookup
5. **cart component** - Item management

#### Services Available

```typescript
// OrderService - Cart management
export class OrderService {
  cartItems = signal<CartItem[]>([]);
  createSaleDraft(customerId?, note?);
  paySale(saleId, payments);
  holdSale(saleId);
  resumeSale(saleId);
  voidSale(saleId, reason?);
  getHeldSales(); // ← NEEDS IMPLEMENTATION
  enqueueOffline(payload);
  clearCart();
}

// SearchService - Product lookup
export class SearchService {
  search(query, categoryId?, page?, size?);
}

// PaymentService - API integration
export class PaymentService {
  // Methods for payment operations
}
```

---

## 🔧 What Needs to Be Done

### Frontend Enhancements (Next Phase)

#### 1. Held Sales Management

**Status**: Not yet implemented  
**Location**: `frontend/src/app/features/pos/`  
**Implementation**:

```typescript
// In OrderService - add these methods:
getHeldSales() {
  return this.api.get<any>('/api/pos/sales?status=HOLD');
}

resumeHeldSale(saleId: number) {
  return this.api.put<any>(`/api/pos/sales/${saleId}/resume`, {});
}

// In pos-page.component.ts - add dialog for held sales
showHeldSalesModal = signal(false);

openHeldSales() {
  this.orderService.getHeldSales().subscribe({
    next: (sales) => {
      // Display list modal
      // User selects one to resume
    }
  });
}

resumeHeldSale(saleId: number) {
  this.orderService.resumeHeldSale(saleId).subscribe({
    next: (sale) => {
      this.restoreCartFromSale(sale);
      this.showHeldSalesModal.set(false);
    }
  });
}
```

#### 2. Refund Modal

**Status**: Not yet implemented  
**Location**: `frontend/src/app/features/pos/`  
**Implementation**:

```typescript
// New component: refund-modal.component.ts
@Component({
  selector: "app-refund-modal",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal" [class.active]="isOpen()">
      <h2>Process Refund</h2>

      <!-- Original Sale Summary -->
      <div class="original-sale">
        <h3>Original Sale #{{ saleId }}</h3>
        <ul>
          <li *ngFor="let item of originalItems">
            {{ item.productName }} × {{ item.qty }} =
            {{ item.total | currency }}
            <input type="checkbox" [(ngModel)]="item.selectedForReturn" />
          </li>
        </ul>
      </div>

      <!-- Refund Summary -->
      <div class="refund-summary">
        <p>Refund Amount: {{ refundAmount | currency }}</p>
        <p>Original Payment: {{ originalPayment | currency }}</p>
      </div>

      <!-- Actions -->
      <button (click)="processRefund()">Process Refund</button>
      <button (click)="cancel()">Cancel</button>
    </div>
  `,
})
export class RefundModalComponent {
  isOpen = input(false);
  saleId = input<number>(0);
  onRefund = output<any>();

  originalItems: any[] = [];
  refundAmount = 0;
  originalPayment = 0;

  processRefund() {
    const refundRequest = {
      items: this.originalItems.filter((i) => i.selectedForReturn),
      amount: this.refundAmount,
    };
    this.onRefund.emit(refundRequest);
  }
}
```

#### 3. Receipt Print/Email Enhancement

**Status**: Partially implemented  
**Location**: `frontend/src/app/features/pos/`  
**Enhancement**:

```typescript
// In payment-confirmation.component.ts - enhance with:

onPrintReceipt() {
  const url = `/api/pos/sales/${this.saleId}/invoice.pdf?thermal=false`;
  this.api.getBlob(url).subscribe({
    next: (blob) => {
      const blobUrl = window.URL.createObjectURL(blob);
      window.open(blobUrl, '_blank');
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
    }
  });
}

onEmailReceipt() {
  const modal = prompt('Enter customer email:');
  if (modal) {
    this.api.post(`/api/pos/sales/${this.saleId}/email-receipt`, {
      email: modal
    }).subscribe({
      next: () => this.toast.success('Receipt sent'),
      error: () => this.toast.error('Failed to send email')
    });
  }
}

onDownloadReceipt() {
  const url = `/api/pos/sales/${this.saleId}/invoice.pdf`;
  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${this.saleId}.pdf`;
  link.click();
}
```

#### 4. Customer Display Integration

**Status**: Ready for integration  
**Location**: `frontend/src/app/core/services/`  
**Implementation** (if second monitor available):

```typescript
// CustomerDisplayService - send receipt to secondary monitor
export class CustomerDisplayService {
  displayReceipt(receipt: ReceiptDtos.ReceiptResponse) {
    const displayWindow = window.open('about:blank');
    const html = this.generateReceiptHtml(receipt);
    displayWindow.document.write(html);
  }
}

// In pos-page.component.ts:
showOnCustomerDisplay() {
  this.saleService.getReceipt(this.saleId).subscribe({
    next: (receipt) => {
      this.customerDisplay.displayReceipt(receipt);
    }
  });
}
```

---

## 📝 API Integration Examples

### Create Sale (Draft)

```typescript
// Frontend
const salePayload = {
  customerId: 5,
  invoiceDiscount: 0,
  taxRate: 10,
  note: "No request",
  clientRef: `pos_${Date.now()}`,
  lines: [
    {
      productId: 1,
      quantity: 2,
      unitPrice: 25000,
      lineDiscount: 0,
      note: "",
    },
  ],
};

this.api.post("/api/pos/sales", salePayload).subscribe({
  next: (sale) => {
    console.log("Sale created:", sale.id);
    this.currentSaleId = sale.id;
  },
});
```

### Process Payment

```typescript
// Frontend
const paymentPayload = {
  payments: [
    {
      method: "CASH",
      amount: 49500,
    },
  ],
};

this.api.post(`/api/pos/sales/${saleId}/pay`, paymentPayload).subscribe({
  next: (completedSale) => {
    console.log("Payment processed, status:", completedSale.status);
    // Show receipt preview
    this.showReceipt = true;
  },
});
```

### Get Receipt

```typescript
// Frontend
this.api.get(`/api/pos/sales/${saleId}/receipt`).subscribe({
  next: (receipt) => {
    console.log("Receipt data:", receipt);
    // Display receipt in modal
  },
});
```

### Hold Sale

```typescript
// Frontend
this.api.post(`/api/pos/sales/${saleId}/hold`, {}).subscribe({
  next: () => {
    this.clearCart();
    this.toast.info("Sale held. You can resume later.");
  },
});
```

### Resume Sale

```typescript
// Frontend
this.api.put(`/api/pos/sales/${saleId}/resume`, {}).subscribe({
  next: (sale) => {
    this.restoreCart(sale);
    this.toast.info("Sale resumed");
  },
});
```

---

## 🧪 Testing Scenarios

### Test Case 1: Simple Cash Sale

```gherkin
Given cashier is on POS screen
When cashier adds product (Iced Coffee, qty 2)
And cashier selects payment method (Cash)
And cashier enters amount (50000)
Then sale should be marked PAID
And stock should be deducted
And receipt should display correctly
```

### Test Case 2: Hold & Resume

```gherkin
Given sale with 3 items in draft
When cashier clicks "Hold Sale"
Then sale status changes to HOLD
And cashier can start new sale

When customer returns
And cashier resumes the held sale
Then all 3 items restored to cart
And sale status changes back to DRAFT
```

### Test Case 3: Partial Payment

```gherkin
Given sale total = 100,000
When cashier adds 50,000 cash
And system shows remaining = 50,000
And cashier adds 50,000 card
Then total payments = 100,000
And system allows confirmation
And sale marked PAID
```

### Test Case 4: Void Sale

```gherkin
Given sale in DRAFT status with items
When cashier clicks "Clear/New"
And confirms void with reason
Then sale marked VOID
And reason stored
And no stock movement
And ready for next sale
```

### Test Case 5: Refund

```gherkin
Given completed sale (PAID)
And customer returns with receipt
When manager initiates refund
And selects items to return
And confirms refund amount
Then payment reversed
And stock returned to inventory
And receipt generated
```

---

## 🔄 Data Flow Diagrams

### Simple Sale Flow

```
User Input (Frontend)
    ↓
OrderService.cartItems Signal
    ↓
[Add Items]
    ↓
OrderService.createSaleDraft()
    ↓
POST /api/pos/sales
    ↓
SaleService.create()
    ↓
Sale(DRAFT) + SaleLines created
    ↓
Backend returns saleId
    ↓
OrderService.paySale(saleId, payments)
    ↓
POST /api/pos/sales/{id}/pay
    ↓
SaleService.pay()
    ↓
Payment created
    ↓
Stock movements applied
    ↓
Sale status = PAID
    ↓
AuditService logs: SALE_PAYMENT
    ↓
GET /api/pos/sales/{id}/receipt
    ↓
ReceiptDtos returned
    ↓
Display Receipt Modal
    ↓
End
```

### Hold & Resume Flow

```
Sale in DRAFT state
    ↓
Customer Interruption
    ↓
holdSale(saleId)
    ↓
PUT /api/pos/sales/{id}/hold
    ↓
Sale status = HOLD
    ↓
[Process other customer]
    ↓
Customer Returns
    ↓
resumeHeldSale(saleId)
    ↓
PUT /api/pos/sales/{id}/resume
    ↓
Sale status = DRAFT
    ↓
Restore cart from sale items
    ↓
Continue with payment
    ↓
End
```

---

## 🚀 Implementation Priority

### Phase 1 (Immediate)

- ✅ Backend fully operational
- ✅ Frontend core components
- [ ] Integration testing
- [ ] Held sales UI

### Phase 2 (Next Week)

- [ ] Refund modal
- [ ] Advanced printing
- [ ] Email receipt
- [ ] Customer display

### Phase 3 (Following Week)

- [ ] Shift management
- [ ] Payment gateway integration
- [ ] Receipt customization
- [ ] Inventory sync

---

## 📚 Related Documentation

- [SALE_SCREEN_FLOWS.md](./SALE_SCREEN_FLOWS.md) - Complete flow diagrams
- [API.md](./docs/API.md) - Full API reference
- [DB_ERD.md](./docs/DB_ERD.md) - Database schema
- [PHASE_2_ROADMAP.md](./PHASE_2_ROADMAP.md) - Project timeline

---

**Implementation Status**: ✅ Backend Complete, ✅ Frontend Ready  
**Next Action**: Integration Testing & UI Enhancements  
**Estimated Completion**: Phase 5 (Shift Management + Reports)
