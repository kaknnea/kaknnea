# 📱 KAKNNEA POS - Sale Screen Flows Documentation

**Date**: February 6, 2026  
**Status**: Complete Sales Infrastructure Ready  
**Framework**: Angular 17 Frontend + Spring Boot Backend

---

## 🎯 Overview

This document maps complete user flows for the POS (Point-of-Sale) Sale Screen, covering all transaction types, states, and user interactions.

### Sale States & Transitions

```
┌─────────────┐
│   DRAFT     │  ← Initial state when items added to cart
│  (Pending)  │
└──────┬──────┘
       │ Hold
       ↓
┌─────────────┐
│    HOLD     │  ← Sale paused, items reserved
│  (Paused)   │
└──────┬──────┘
       │ Resume → DRAFT (resume sale)
       │ Void → VOID (abandon with reason)
       │
       └─→ Proceed to Payment
            ↓
┌─────────────┐
│    PAID     │  ← All items paid, stock applied
│ (Complete)  │
└─────────────┘

OR

┌─────────────┐
│    VOID     │  ← Cancelled/abandoned sale
│(Discarded)  │
└─────────────┘
```

---

## 📊 Complete Sale Flow Sequences

### Flow 1: Add Items to Cart → Review → Payment → Complete

```
START
  ↓
[1] PRODUCT SEARCH/SELECT
    • User searches products by name/category
    • SearchService queries bilingual database (English/Khmer)
    • Results displayed with price, stock level
  ↓
[2] ADD TO CART
    • User selects product + quantity
    • Item added to cart signal
    • Cart updates in real-time (subtotal, tax, total)
    • Backend: OrderService manages cart items locally
  ↓
[3] REVIEW CART
    • Display cart items with unit price, qty, line subtotal
    • Show running totals:
      - Subtotal (sum of line amounts)
      - Discount (invoice-level discount)
      - Tax (calculated on subtotal - discount)
      - Grand Total (subtotal - discount + tax)
    • Allow edit: change qty, remove items, apply discount
  ↓
[4] SELECT/ADD CUSTOMER
    • Optional: assign customer to sale
    • Load customer from database or create new
    • Customer discount applied automatically
  ↓
[5] APPLY DISCOUNT (Optional)
    • Invoice-level discount (% or fixed amount)
    • Updates totals in real-time
  ↓
[6] PAYMENT METHOD SELECTION
    • Choose payment method(s):
      - Cash
      - Card
      - Check
      - KHQR (QR Code)
      - Multiple methods (split payment)
  ↓
[7] PAYMENT ENTRY
    • Enter amount for each payment method
    • System validates: total payments ≥ grand total
    • Calculate change (if cash)
    • Display remaining amount needed
  ↓
[8] PAYMENT PROCESSING
    • Backend: Create Sale (status: DRAFT)
    • Backend: Create SaleLines for each item
    • Backend: Create Payment record
    • Backend: Apply stock movements (SOLD)
    • Status changes: DRAFT → PAID
    • Audit logging: SALE_PAYMENT action
  ↓
[9] RECEIPT PREVIEW
    • Display receipt on screen (customer display optional)
    • Show:
      - Sale items with quantities
      - Discounts applied
      - Tax calculation
      - Payment methods used
      - Change amount
      - Timestamp
  ↓
[10] RECEIPT OUTPUT OPTIONS
    • Print physical receipt (thermal 80mm or A4)
    • Email receipt to customer
    • Download PDF copy
    • Display on customer-facing monitor
  ↓
[11] COMPLETE SALE
    • Sale marked as PAID
    • Stock deducted from inventory
    • Audit trail created
    • Cart cleared
    • Ready for next transaction
  ↓
END (Transaction Complete)
```

---

### Flow 2: Hold Sale → Resume → Modify → Payment

```
START (During Transaction)
  ↓
[1] CUSTOMER INTERRUPTION
    • Mid-transaction, customer leaves
    • Cashier needs to serve another customer
    • Cashier clicks "Hold Sale"
  ↓
[2] HOLD SALE ACTION
    • Backend: Update Sale status → HOLD
    • Items reserved (stock not yet deducted)
    • Sale ID saved (reference)
    • Current cart cleared from view
    • Audit: SALE_HOLD logged
  ↓
[3] NEW TRANSACTION (Different Customer)
    • Cashier starts fresh cart for next customer
    • Process normally through complete payment
  ↓
[4] RESUME HELD SALE
    • Customer returns
    • Cashier searches held sales or enters Sale ID
    • Click "Resume Sale"
  ↓
[5] LOAD HELD SALE
    • Backend: Fetch Sale by ID
    • Restore all items to cart
    • Restore all calculations (subtotal, tax, discount)
    • Status: HOLD → DRAFT
    • Audit: SALE_RESUME logged
  ↓
[6] MODIFY SALE (Optional)
    • Change quantities
    • Add/remove items
    • Apply additional discount
    • Change customer
  ↓
[7] COMPLETE PAYMENT
    • Proceed with payment flow (Flow 1, steps 6-11)
  ↓
END (Transaction Complete)
```

---

### Flow 3: Void/Cancel Sale

```
START (During Transaction)
  ↓
[1] ABANDON TRANSACTION
    • Customer changes mind
    • System error during entry
    • Cashier wants to clear cart
    • Cashier clicks "Clear/New Sale"
  ↓
[2] VOID SALE OPTIONS
    • If no sale created yet (DRAFT):
      → Simply clear cart, no DB action
    • If sale already created (with ID):
      → POST /api/pos/sales/{id}/void
      → Provide optional reason (e.g., "customer changed mind")
  ↓
[3] BACKEND PROCESSING
    • Validation: Only DRAFT/HOLD sales can be voided
    • Status: Sale.status → VOID
    • Reason: Stored in sale.note field
    • Stock: NOT released (wasn't deducted)
    • Audit: SALE_VOID logged with reason
  ↓
[4] RETURN TO START
    • Cart cleared
    • Ready for new sale
  ↓
END (Cancelled)
```

---

### Flow 4: Partial/Split Payment

```
START (Payment Phase)
  ↓
[1] REVIEW GRAND TOTAL
    • Sale total: 100,000 KHR
    • Customer says: "50,000 cash now, 50,000 card later"
  ↓
[2] FIRST PAYMENT (Cash)
    • Select "Cash" method
    • Enter amount: 50,000
    • Display remaining: 50,000
    • Status still: DRAFT (not fully paid)
  ↓
[3] ADD SECOND PAYMENT (Card)
    • System shows "Remaining: 50,000"
    • Add another payment method
    • Select "Card"
    • Enter amount: 50,000
    • Remaining: 0
    • Ready to confirm
  ↓
[4] CONFIRMATION
    • Backend validates: Total = Grand Total
    • No remaining balance
    • Confirm payment
  ↓
[5] PROCESS
    • Create 2 Payment records (one per method)
    • Status: DRAFT → PAID
    • Stock deducted
    • Audit: SALE_PAYMENT logged
  ↓
[6] RECEIPT
    • Show both payment methods on receipt
    • Display total paid via each method
  ↓
END (Split Payment Complete)
```

---

### Flow 5: Refund/Return (Post-Sale)

```
START (After Sale Completed)
  ↓
[1] CUSTOMER RETURNS
    • Customer brings items back
    • Has receipt with Sale ID
    • Wants refund or exchange
  ↓
[2] SEARCH ORIGINAL SALE
    • Cashier enters Sale ID or searches receipt
    • Backend: GET /api/pos/sales/{id}
    • Load original sale details
  ↓
[3] CREATE RETURN SALE
    • Option A: Full refund
      → Select all items for return
    • Option B: Partial refund
      → Select specific items/quantities
  ↓
[4] RETURN VALIDATION
    • Check return window (if applicable)
    • Verify items are returnable
    • Confirm physical condition
  ↓
[5] REFUND PROCESSING
    • Backend: POST /api/pos/sales/{id}/refund
    • Create refund Payment record
    • Amount: Negative of original payment
    • Stock: Returned to inventory (reverse movement)
    • Audit: SALE_REFUND logged
  ↓
[6] REFUND OUTPUT
    • Issue refund via original payment method
    • Generate refund receipt
    • Print proof of return
  ↓
END (Refund Complete)
```

---

## 🔌 API Endpoints (Backend)

### Sales Management

| Endpoint                     | Method | Purpose                 | Auth            |
| ---------------------------- | ------ | ----------------------- | --------------- |
| `/api/pos/sales`             | POST   | Create sale draft       | PERM_POS_SALE   |
| `/api/pos/sales/{id}`        | GET    | Get sale details        | PERM_POS_SALE   |
| `/api/pos/sales/{id}`        | PUT    | Update sale (qty/items) | PERM_POS_SALE   |
| `/api/pos/sales/{id}/hold`   | POST   | Hold sale               | PERM_POS_SALE   |
| `/api/pos/sales/{id}/hold`   | PUT    | Hold sale (alt method)  | PERM_POS_SALE   |
| `/api/pos/sales/{id}/resume` | PUT    | Resume held sale        | PERM_POS_SALE   |
| `/api/pos/sales/{id}/void`   | PUT    | Void/cancel sale        | PERM_POS_SALE   |
| `/api/pos/sales/{id}/pay`    | POST   | Process payment         | PERM_POS_SALE   |
| `/api/pos/sales/{id}/refund` | POST   | Process refund          | PERM_POS_REFUND |

### Receipt/Invoice

| Endpoint                            | Method | Purpose                   | Auth          |
| ----------------------------------- | ------ | ------------------------- | ------------- |
| `/api/pos/sales/{id}/receipt`       | GET    | Get receipt data          | PERM_POS_SALE |
| `/api/pos/sales/{id}/invoice.pdf`   | GET    | PDF invoice (thermal/A4)  | PERM_POS_SALE |
| `/api/pos/sales/{id}/email-receipt` | POST   | Email receipt to customer | PERM_POS_SALE |

---

## 💾 Data Model - Sale Entity

### Sale (Main Transaction)

```java
class Sale {
  Long id;                    // Unique identifier
  String status;              // DRAFT, HOLD, PAID, VOID
  Customer customer;          // Optional customer
  BigDecimal subtotal;        // Sum of line amounts
  BigDecimal discountAmount;  // Invoice discount
  BigDecimal taxRate;         // Tax percentage (%)
  BigDecimal taxAmount;       // Calculated tax
  BigDecimal grandTotal;      // Subtotal - discount + tax
  BigDecimal paidAmount;      // Total paid by customer
  String note;                // Notes/reason (if void)
  LocalDateTime createdAt;    // When sale started
  User createdBy;             // Cashier who created
  List<SaleLine> lines;       // Items in sale
  List<Payment> payments;     // Payment records
}
```

### SaleLine (Individual Items)

```java
class SaleLine {
  Long id;
  Sale sale;                  // Parent sale
  Product product;            // What was sold
  BigDecimal quantity;        // How many
  BigDecimal unitPrice;       // Price per unit
  BigDecimal lineDiscount;    // Discount on this line
  BigDecimal lineTotal;       // Qty * price - discount
  String note;                // Item-specific notes
}
```

### Payment (Transaction Records)

```java
class Payment {
  Long id;
  Sale sale;                  // Which sale
  String method;              // CASH, CARD, CHECK, KHQR
  BigDecimal amount;          // Amount paid
  LocalDateTime transactionDate;
  String status;              // SUCCESS, PENDING, FAILED
  String referenceNumber;     // Bank/processor ref
}
```

### SaleDiscount (Discount Details)

```java
class SaleDiscount {
  Long id;
  Sale sale;
  BigDecimal discountAmount;
  String discountType;        // FIXED, PERCENTAGE
  String discountReason;      // Why discount applied
}
```

---

## 🎨 Frontend Components

### Sale Screen (Main POS Page)

- **Component**: `pos-page.component.ts` / `.html`
- **Signals**:
  - `cartItems`: List of items in current sale
  - `selectedCustomerId`: Which customer assigned
  - `invoiceDiscount`: Invoice-level discount
  - `showPayment`: Toggle payment modal
  - `processingPayment`: Payment in progress
  - `showReceiptPreview`: Receipt confirmation modal
- **Services**:
  - `OrderService`: Cart management, sale creation
  - `SearchService`: Product search
  - `PaymentService`: Payment processing

### Payment Modal

- **Component**: `payment-modal.component.ts` / `.html`
- **Features**:
  - Payment method selection (Cash, Card, Check, KHQR)
  - Amount entry per method
  - Remaining balance calculation
  - Change calculation
  - Confirm/Cancel buttons

### Receipt Preview Modal

- **Component**: `payment-confirmation.component.ts` / `.html`
- **Displays**:
  - Sale summary (items, quantities)
  - Discount breakdown
  - Tax calculation
  - Total & payments
  - Actions: Print, Email, Download, Close

### Search Component

- **Component**: Via `SearchService`
- **Features**:
  - Product name search (English/Khmer)
  - Category filter
  - Stock level display
  - Quick add to cart

---

## 🔄 Integration Points

### Frontend → Backend

```typescript
// Create Sale Draft
POST /api/pos/sales
{
  "customerId": 5,
  "invoiceDiscount": 5000,
  "taxRate": 10,
  "clientRef": "pos_1707206400000_abc123",
  "lines": [
    {
      "productId": 1,
      "quantity": 2,
      "unitPrice": 25000,
      "lineDiscount": 0,
      "note": ""
    }
  ],
  "note": "Special request"
}

// Response: Sale with ID and current status
{
  "id": 456,
  "status": "DRAFT",
  "subtotal": 50000,
  "discountAmount": 5000,
  "taxAmount": 4500,
  "grandTotal": 49500,
  "paidAmount": 0
}
```

```typescript
// Process Payment
POST /api/pos/sales/456/pay
{
  "payments": [
    {
      "method": "CASH",
      "amount": 50000
    }
  ]
}

// Response: Updated sale with status PAID
{
  "id": 456,
  "status": "PAID",
  "paidAmount": 50000,
  "grandTotal": 49500,
  // ... rest of sale data
}
```

---

## 🔌 Offline Support

### Offline Queue

When network unavailable:

1. **Offline Queue Item**:

   ```typescript
   {
     id: "uuid",
     timestamp: 1707206400000,
     type: "sale",
     payload: {
       customerId: 5,
       lines: [...],
       payments: [...]
     }
   }
   ```

2. **Storage**: `localStorage['kaknnea_offline_queue']`

3. **Sync Strategy**:
   - When online detected, dequeue items
   - Retry sale creation with clientRef (idempotent)
   - If sale exists (by clientRef), update it
   - Process payment with same saleId
   - Mark as synced

4. **Error Handling**:
   - Failed items stay in queue
   - Manual retry button available
   - User notified of sync status

---

## ✅ Permission Model

### Roles & Permissions

| Role       | Permissions          | Can Do                        |
| ---------- | -------------------- | ----------------------------- |
| CASHIER    | PERM_POS_SALE        | View, create, pay sales       |
| CASHIER    | PERM_POS_SALE        | Hold/resume sales             |
| MANAGER    | PERM_POS_SALE        | All cashier permissions       |
| MANAGER    | PERM_POS_REFUND      | Process refunds               |
| MANAGER    | PERM_SETTINGS_MANAGE | View POS reports              |
| ACCOUNTANT | —                    | Read-only access (if enabled) |

### API Security

- All `/api/pos/sales/*` endpoints require `@PreAuthorize("hasAuthority('PERM_POS_SALE')")`
- Refund endpoints require `PERM_POS_REFUND`
- JWT token required in `Authorization: Bearer {token}` header

---

## 🏪 Keyboard Shortcuts

| Shortcut           | Action                | Component |
| ------------------ | --------------------- | --------- |
| `Ctrl+P` / `Cmd+P` | Open Payment Modal    | POS Page  |
| `Ctrl+H` / `Cmd+H` | Hold Current Sale     | POS Page  |
| `Ctrl+N` / `Cmd+N` | New Sale (Clear Cart) | POS Page  |
| `Ctrl+D` / `Cmd+D` | Open Discount Dialog  | POS Page  |
| `Ctrl+C` / `Cmd+C` | Add Customer          | POS Page  |
| `Ctrl+S` / `Cmd+S` | Focus Search          | POS Page  |
| `Escape`           | Close Modal/Cancel    | Any Modal |

---

## 📱 Mobile/Tablet Responsiveness

### Breakpoints

- **Tablet (iPad)**: Full layout, optimized for touch
- **Large Phone**: Vertical scrolling for cart
- **Small Phone**: Modal dialogs, focused workflow

### Touch Optimizations

- Large buttons (48px minimum)
- No hover states (touch devices)
- Swipe support (if implemented)
- Numeric keypad for amount entry

---

## 🔐 Security Considerations

### Transaction Safety

1. **Double-click Prevention**: Disable button during payment processing
2. **Idempotent Operations**: clientRef prevents duplicate sales
3. **Validation**: Server validates totals, stock availability
4. **Audit Logging**: Every sale, hold, void, refund logged
5. **Stock Protection**: Applied only after payment confirmed

### Data Protection

1. **JWT Expiry**: 720 minutes, requires re-login
2. **HTTPS Only**: All API calls encrypted (in production)
3. **Permission Checks**: Server validates every endpoint
4. **PII**: Customer data encrypted at rest

---

## 📊 Reporting Integration

### Available Reports

1. **Daily Sales**: Total sales by status
2. **Payment Methods**: Cash vs Card vs Other
3. **Top Products**: Most sold items
4. **Customer Sales**: Sales by customer
5. **Discounts Given**: Discount analysis
6. **Refunds**: Return/refund summary

### Data Availability

- Sales data queryable by date range
- Filterable by cashier, customer, status
- Exportable to CSV/Excel
- Real-time updates (WebSocket optional)

---

## ⚙️ Configuration

### Application Settings

```yaml
# application.yml
kaknnea:
  pos:
    currency: KHR
    tax-rate: 10 # Default 10%
    receipt-format: THERMAL # THERMAL or STANDARD
    payment-methods:
      - CASH
      - CARD
      - KHQR
      - CHECK
    discount-limit: 50 # Max % discount
    refund-window-days: 7 # Days to accept returns
```

### Database Configuration

- **Tax Rate**: In BusinessSettings (configurable)
- **Payment Methods**: In system settings
- **Currency**: KHR (Cambodian Riel)
- **Stock Tracking**: Real-time via StockMovement

---

## 🚀 Next Steps (Phase 5)

### Enhancements Ready to Implement

1. **Shift Management**
   - Open shift (cashier start)
   - Close shift (reconciliation)
   - Cash drawer verification
2. **Advanced Payments**
   - Credit card integration (Stripe, ABA)
   - KHQR QR code generation
   - Check validation
3. **Receipt Features**
   - Thermal printer support
   - Customer email integration
   - SMS receipt option
4. **Inventory Integration**
   - Real-time stock sync
   - Low stock warnings
   - Auto-reorder triggers
5. **Analytics**
   - Real-time dashboard
   - Sales metrics
   - Employee performance

---

## 📞 Support Reference

### Common Issues & Solutions

| Issue                | Solution                                    |
| -------------------- | ------------------------------------------- |
| Sale creation fails  | Check customer exists, network connection   |
| Payment stuck        | Check offline queue, retry button           |
| Receipt won't print  | Verify printer configured, try PDF download |
| Discount not applied | Verify tax rate settings, recalculate       |
| Stock shows wrong    | Check stock movements in backend            |

---

**Documentation Status**: ✅ COMPLETE  
**Backend Status**: ✅ OPERATIONAL (All endpoints implemented)  
**Frontend Status**: ✅ OPERATIONAL (Components integrated)  
**Ready for**: Testing, Shift Management (Phase 5)
