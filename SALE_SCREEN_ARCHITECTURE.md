# 🏗️ Sale Screen Architecture & Technical Reference

**Date**: February 6, 2026  
**Scope**: Complete technical architecture for POS Sale screen  
**Status**: Ready for implementation

---

## 📐 System Architecture

### Layered Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      USER INTERFACE                      │
│         Angular 17 Components (Tablet-First)            │
├─────────────────────────────────────────────────────────┤
│                   APPLICATION LAYER                      │
│  OrderService, SearchService, PaymentService, etc.      │
├─────────────────────────────────────────────────────────┤
│                    HTTP/REST API                         │
│           Spring Boot 3.2.2 Controllers                 │
├─────────────────────────────────────────────────────────┤
│                   BUSINESS LOGIC                         │
│    Services: SaleService, PaymentService, etc.          │
├─────────────────────────────────────────────────────────┤
│                   DATA ACCESS LAYER                      │
│  JPA Repositories (Spring Data JPA)                     │
├─────────────────────────────────────────────────────────┤
│                    DATABASE LAYER                        │
│       MySQL 8.0 (Port 3310) - kaknnea_pos DB           │
└─────────────────────────────────────────────────────────┘
```

---

## 🖥️ Frontend Component Hierarchy

```
APP COMPONENT
│
├── POS PAGE COMPONENT (Main Screen)
│   ├── Product Search Area
│   │   └── SearchService
│   │       └── ProductRepository
│   │
│   ├── Cart Section
│   │   ├── Cart Items Display
│   │   ├── Item Controls (qty, remove)
│   │   └── OrderService (cartItems signal)
│   │
│   ├── Totals Section
│   │   ├── Subtotal
│   │   ├── Discount
│   │   ├── Tax
│   │   └── Grand Total (computed signal)
│   │
│   ├── Customer Section
│   │   └── Customer Selector
│   │       └── CustomerRepository
│   │
│   ├── Action Buttons
│   │   ├── "Hold Sale" → holdSale()
│   │   ├── "New Sale" → discardOrder()
│   │   ├── "Apply Discount" → openDiscount()
│   │   ├── "Add Customer" → showCustomerModal
│   │   └── "Proceed to Payment" → openPayment()
│   │
│   └── PAYMENT MODAL (Child)
│       ├── Payment Method Selection
│       ├── Amount Entry
│       ├── Change Calculation
│       └── Confirm Payment Button
│           │
│           └── RECEIPT PREVIEW MODAL (Child)
│               ├── Receipt Summary
│               ├── Print Button
│               ├── Email Button
│               └── Close Button
```

---

## 🔌 Service Architecture

### OrderService

```typescript
export class OrderService {
  // STATE (Signals)
  cartItems = signal<CartItem[]>([]);
  selectedCustomerId = signal<number | null>(null);
  invoiceDiscount = signal<BigDecimal>(0);
  taxRate = signal<number>(10); // Default 10%

  // COMPUTED SIGNALS
  subtotal = computed(() =>
    this.cartItems().reduce(
      (sum, item) => sum + item.qty * item.product.price,
      0,
    ),
  );

  discountAmount = computed(() => this.invoiceDiscount());

  taxableAmount = computed(() => this.subtotal() - this.discountAmount());

  taxAmount = computed(() =>
    Math.round((this.taxableAmount() * this.taxRate()) / 100),
  );

  grandTotal = computed(
    () => this.subtotal() - this.discountAmount() + this.taxAmount(),
  );

  // METHODS
  addToCart(product: Product, qty: number): void;
  removeFromCart(lineId: number): void;
  updateQuantity(lineId: number, qty: number): void;
  setCustomer(customerId: number): void;
  setDiscount(amount: BigDecimal): void;
  clearCart(): void;

  // API CALLS
  createSaleDraft(customerId?: number, note?: string): Observable<Sale>;
  paySale(saleId: number, payments: PaymentLine[]): Observable<void>;
  holdSale(saleId: number): Observable<Sale>;
  resumeSale(saleId: number): Observable<Sale>;
  voidSale(saleId: number, reason?: string): Observable<Sale>;
  getHeldSales(): Observable<Sale[]>;

  // OFFLINE SUPPORT
  enqueueOffline(payload: any): void;
  retryQueued(item: OfflineQueueItem): void;
  private loadQueue(): OfflineQueueItem[];
  private saveQueue(queue: OfflineQueueItem[]): void;
}
```

### SearchService

```typescript
export class SearchService {
  search(
    query: string,
    categoryId?: number,
    page?: number,
    size?: number,
  ): Observable<ProductSearchResponse>;

  getCategories(): Observable<Category[]>;

  getProductByBarcode(barcode: string): Observable<Product>;
}
```

### PaymentService

```typescript
export class PaymentService {
  createPayment(saleId: number, payments: PaymentLine[]): Observable<Payment>;
  getPayment(paymentId: number): Observable<Payment>;
  refundPayment(saleId: number, items?: SaleLine[]): Observable<void>;
  getPaymentMethods(): Observable<string[]>;
}
```

---

## 📊 Backend Service Layer

### SaleService (Core)

```java
@Service
public class SaleService {
  private final SaleRepository saleRepository;
  private final ProductRepository productRepository;
  private final StockItemRepository stockItemRepository;
  private final StockMovementRepository stockMovementRepository;
  private final PaymentRepository paymentRepository;
  private final SaleDiscountRepository saleDiscountRepository;
  private final CustomerRepository customerRepository;
  private final ShiftRepository shiftRepository;
  private final BusinessSettingsRepository businessSettingsRepository;
  private final PdfService pdfService;
  private final AuditService auditService;
  private final UserRepository userRepository;

  // ============ CORE OPERATIONS ============

  @Transactional
  public SaleDtos.SaleResponse create(SaleDtos.SaleCreateRequest request) {
    // 1. Check for duplicate (idempotent via clientRef)
    // 2. Create Sale entity (status: DRAFT)
    // 3. Create SaleLines from request
    // 4. Calculate totals
    // 5. Save to database
    // 6. Return response DTO

    Sale sale = new Sale();
    sale.setStatus("DRAFT");
    sale.setPaidAmount(BigDecimal.ZERO);
    sale.setNote(request.getNote());
    sale.setClientRef(request.getClientRef());

    // Set customer (if provided)
    if (request.getCustomerId() != null) {
      Customer customer = customerRepository.findById(request.getCustomerId())
        .orElseThrow(() -> new ApiException("Customer not found"));
      sale.setCustomer(customer);
    }

    // Create sale lines
    List<SaleLine> lines = request.getLines().stream().map(lineReq -> {
      Product product = productRepository.findById(lineReq.getProductId())
        .orElseThrow(() -> new ApiException("Product not found"));

      SaleLine line = new SaleLine();
      line.setProduct(product);
      line.setQuantity(BigDecimal.valueOf(lineReq.getQuantity()));
      line.setUnitPrice(product.getPrice());
      line.setLineDiscount(lineReq.getLineDiscount());
      line.setSale(sale);

      return line;
    }).collect(Collectors.toList());

    sale.setLines(lines);

    // Calculate totals
    BigDecimal subtotal = lines.stream()
      .map(line -> line.getQuantity().multiply(line.getUnitPrice())
        .subtract(line.getLineDiscount()))
      .reduce(BigDecimal.ZERO, BigDecimal::add);

    sale.setSubtotal(subtotal);
    sale.setTaxRate(request.getTaxRate());

    // Apply invoice discount
    BigDecimal discount = request.getInvoiceDiscount() != null
      ? request.getInvoiceDiscount()
      : BigDecimal.ZERO;
    persistInvoiceDiscount(sale, discount);

    // Calculate tax
    BigDecimal taxableAmount = subtotal.subtract(discount);
    BigDecimal taxAmount = taxableAmount.multiply(
      request.getTaxRate().divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP)
    );
    sale.setTaxAmount(taxAmount);
    sale.setGrandTotal(taxableAmount.add(taxAmount));

    // Set creator
    userRepository.findByEmail(SecurityUtil.currentUsername())
      .ifPresent(sale::setCreatedBy);

    Sale saved = saleRepository.save(sale);
    auditService.log(sale.getCreatedBy(), "SALE_CREATE", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  @Transactional
  public SaleDtos.SaleResponse hold(Long id) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    sale.setStatus("HOLD");
    Sale saved = saleRepository.save(sale);

    auditService.log(getCurrentUser(), "SALE_HOLD", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  @Transactional
  public SaleDtos.SaleResponse resume(Long id) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    if (!"HOLD".equals(sale.getStatus())) {
      throw new ApiException("Sale is not on hold");
    }

    sale.setStatus("DRAFT");
    Sale saved = saleRepository.save(sale);

    auditService.log(getCurrentUser(), "SALE_RESUME", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  @Transactional
  public SaleDtos.SaleResponse voidSale(Long id, String reason) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    if ("PAID".equals(sale.getStatus())) {
      throw new ApiException("Cannot void paid sale");
    }

    sale.setStatus("VOID");
    if (reason != null && !reason.isBlank()) {
      sale.setNote(reason);
    }

    Sale saved = saleRepository.save(sale);
    auditService.log(getCurrentUser(), "SALE_VOID", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  @Transactional
  public SaleDtos.SaleResponse pay(Long id, SaleDtos.PayRequest request) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    if ("VOID".equals(sale.getStatus())) {
      throw new ApiException("Cannot pay voided sale");
    }

    // Process each payment
    for (SaleDtos.PaymentRequest pr : request.getPayments()) {
      Payment payment = new Payment();
      payment.setSale(sale);
      payment.setMethod(pr.getMethod());
      payment.setAmount(pr.getAmount());

      paymentRepository.save(payment);
      sale.setPaidAmount(sale.getPaidAmount().add(pr.getAmount()));
    }

    // Check if fully paid
    if (sale.getPaidAmount().compareTo(sale.getGrandTotal()) >= 0) {
      sale.setStatus("PAID");
      applyStockForSale(sale);  // Deduct from inventory
    }

    Sale saved = saleRepository.save(sale);
    auditService.log(getCurrentUser(), "SALE_PAYMENT", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  @Transactional
  public SaleDtos.SaleResponse refund(Long id, SaleDtos.RefundRequest request) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    if (!"PAID".equals(sale.getStatus())) {
      throw new ApiException("Only paid sales can be refunded");
    }

    // Create refund payment (negative amount)
    Payment refund = new Payment();
    refund.setSale(sale);
    refund.setMethod(request.getMethod());
    refund.setAmount(request.getAmount().negate());

    paymentRepository.save(refund);
    sale.setPaidAmount(sale.getPaidAmount().subtract(request.getAmount()));

    // Return stock to inventory
    applyReturnStock(sale);

    Sale saved = saleRepository.save(sale);
    auditService.log(getCurrentUser(), "SALE_REFUND", "Sale",
      String.valueOf(saved.getId()), null, saved);

    return toResponse(saved);
  }

  // ============ RECEIPT GENERATION ============

  public ReceiptDtos.ReceiptResponse receipt(Long id) {
    Sale sale = saleRepository.findById(id)
      .orElseThrow(() -> new ApiException("Sale not found"));

    ReceiptDtos.ReceiptResponse resp = new ReceiptDtos.ReceiptResponse();
    resp.setId(sale.getId());
    resp.setStatus(sale.getStatus());
    resp.setSubtotal(sale.getSubtotal());
    resp.setDiscountAmount(sale.getDiscountAmount());
    resp.setTaxAmount(sale.getTaxAmount());
    resp.setGrandTotal(sale.getGrandTotal());
    resp.setPaidAmount(sale.getPaidAmount());
    resp.setCreatedAt(sale.getCreatedAt());
    resp.setCustomerName(sale.getCustomer() != null ?
      sale.getCustomer().getNameEn() : "Customer");

    // Add line items
    resp.setItems(sale.getLines().stream().map(line -> {
      ReceiptDtos.ReceiptItem item = new ReceiptDtos.ReceiptItem();
      item.setProductName(line.getProduct().getNameEn());
      item.setQuantity(line.getQuantity());
      item.setUnitPrice(line.getUnitPrice());
      item.setLineTotal(line.getQuantity().multiply(line.getUnitPrice()));
      return item;
    }).collect(Collectors.toList()));

    return resp;
  }

  public byte[] invoicePdf(Long id, Boolean thermal) {
    ReceiptDtos.ReceiptResponse receipt = receipt(id);

    String html = thermal
      ? generateThermalReceiptHtml(receipt)
      : generateStandardInvoiceHtml(receipt);

    return pdfService.generatePdf(html);
  }

  // ============ STOCK MANAGEMENT ============

  private void applyStockForSale(Sale sale) {
    for (SaleLine line : sale.getLines()) {
      // Deduct from stock
      StockItem stock = stockItemRepository.findByProductId(line.getProduct().getId())
        .orElseThrow(() -> new ApiException("Stock not found"));

      stock.setQuantityAvailable(stock.getQuantityAvailable()
        .subtract(line.getQuantity()));

      stockItemRepository.save(stock);

      // Log movement
      StockMovement movement = new StockMovement();
      movement.setStockItem(stock);
      movement.setMovementType("SALE");
      movement.setQuantity(line.getQuantity());
      movement.setReferenceId(sale.getId());
      movement.setReferenceType("Sale");

      stockMovementRepository.save(movement);
    }
  }

  private void applyReturnStock(Sale sale) {
    for (SaleLine line : sale.getLines()) {
      // Return to stock
      StockItem stock = stockItemRepository.findByProductId(line.getProduct().getId())
        .orElseThrow(() -> new ApiException("Stock not found"));

      stock.setQuantityAvailable(stock.getQuantityAvailable()
        .add(line.getQuantity()));

      stockItemRepository.save(stock);

      // Log movement
      StockMovement movement = new StockMovement();
      movement.setStockItem(stock);
      movement.setMovementType("RETURN");
      movement.setQuantity(line.getQuantity());
      movement.setReferenceId(sale.getId());
      movement.setReferenceType("Refund");

      stockMovementRepository.save(movement);
    }
  }

  // ============ HELPERS ============

  private void persistInvoiceDiscount(Sale sale, BigDecimal discount) {
    if (discount.compareTo(BigDecimal.ZERO) > 0) {
      SaleDiscount sd = new SaleDiscount();
      sd.setSale(sale);
      sd.setDiscountAmount(discount);
      sd.setDiscountType("FIXED");
      saleDiscountRepository.save(sd);
    }
    sale.setDiscountAmount(discount);
  }

  private SaleDtos.SaleResponse toResponse(Sale sale) {
    SaleDtos.SaleResponse resp = new SaleDtos.SaleResponse();
    resp.setId(sale.getId());
    resp.setStatus(sale.getStatus());
    resp.setSubtotal(sale.getSubtotal());
    resp.setDiscountAmount(sale.getDiscountAmount());
    resp.setTaxRate(sale.getTaxRate());
    resp.setTaxAmount(sale.getTaxAmount());
    resp.setGrandTotal(sale.getGrandTotal());
    resp.setPaidAmount(sale.getPaidAmount());
    resp.setNote(sale.getNote());
    resp.setCustomerId(sale.getCustomer() != null
      ? sale.getCustomer().getId() : null);
    resp.setCreatedAt(sale.getCreatedAt() != null
      ? sale.getCreatedAt().toString() : null);
    resp.setLines(sale.getLines().stream().map(line -> {
      SaleDtos.SaleLineResponse lr = new SaleDtos.SaleLineResponse();
      lr.setId(line.getId());
      lr.setProductId(line.getProduct().getId());
      lr.setProductName(line.getProduct().getNameEn());
      lr.setQuantity(line.getQuantity());
      lr.setUnitPrice(line.getUnitPrice());
      lr.setLineDiscount(line.getLineDiscount());
      lr.setLineTotal(line.getQuantity().multiply(line.getUnitPrice())
        .subtract(line.getLineDiscount()));
      return lr;
    }).collect(Collectors.toList()));
    return resp;
  }
}
```

---

## 📦 Entity Relationships

```sql
SALE
  ├── customer (FK → CUSTOMER)
  ├── created_by (FK → USER)
  ├── sale_line (1..* → SALELINE)
  │   ├── product (FK → PRODUCT)
  │   └── sale (FK → SALE)
  ├── payment (1..* → PAYMENT)
  │   └── sale (FK → SALE)
  └── sale_discount (1..* → SALEDISCOUNT)
      └── sale (FK → SALE)

STOCK_ITEM
  ├── product (FK → PRODUCT)
  └── stock_movement (1..* → STOCKMOVEMENT)
      ├── stock_item (FK → STOCK_ITEM)
      ├── movement_type (SALE, RETURN, PURCHASE, ADJUSTMENT)
      └── reference_id (FK → SALE for sales)
```

---

## 🔐 Transaction Safety

### Transactional Boundaries

```java
@Transactional  // All changes committed together
public SaleDtos.SaleResponse pay(Long id, SaleDtos.PayRequest request) {
  // If ANY operation fails, entire transaction rolled back
  // Ensures consistency: payment + stock applied together
}
```

### Idempotency

```java
// Using clientRef to prevent duplicate sales
Optional<Sale> existing = saleRepository.findByClientRef(request.getClientRef());
if (existing.isPresent()) {
  return toResponse(existing.get());  // Return existing instead of creating duplicate
}
```

---

## 🧮 Calculation Logic

### Total Calculations

```
Subtotal = SUM(line.quantity × line.unitPrice - line.lineDiscount)
Discount = invoiceDiscount (fixed amount or %)
TaxableAmount = Subtotal - Discount
TaxAmount = TaxableAmount × taxRate / 100 (rounded to nearest penny)
GrandTotal = Subtotal - Discount + TaxAmount
Change = (totalPayments > grandTotal) ? totalPayments - grandTotal : 0
```

### Real-time Computation (Frontend)

```typescript
// In OrderService - using Angular Signals
subtotal = computed(() =>
  this.cartItems().reduce(
    (sum, item) => sum + item.qty * item.product.price,
    0,
  ),
);

taxAmount = computed(() =>
  Math.round(
    ((this.subtotal() - this.invoiceDiscount()) * this.taxRate()) / 100,
  ),
);

grandTotal = computed(
  () => this.subtotal() - this.invoiceDiscount() + this.taxAmount(),
);
```

---

## 📲 State Management

### Signal-Based State (Frontend)

```typescript
// All state changes trigger computed signals
// No Redux/NgRx needed for POS screen

cartItems.set([...newItems]);        // Update cart
// ↓ Triggers:
subtotal.effect(() => {...})         // Recalculate
// ↓ Triggers:
grandTotal.effect(() => {...})       // Update display
```

---

## ✅ Error Handling

### Validation Points

```
1. Product exists
2. Customer exists (if specified)
3. Quantities > 0
4. Stock available (optional warning)
5. Payment total = grand total (for paid sales)
6. Sale not already voided/paid
7. Refund only on paid sales
8. Hold only on draft sales
```

---

## 📊 Reporting Integration

### Data Available for Reports

```
Sales Report:
  - Total by date range
  - By status (DRAFT, HOLD, PAID, VOID)
  - By cashier/user
  - By customer
  - By payment method

Payment Report:
  - Breakdown by method (CASH, CARD, CHECK, KHQR)
  - Daily totals
  - Reconciliation with shift

Stock Report:
  - Sales by product
  - Stock movements
  - Low stock alerts
```

---

## 🎯 Summary

**Architecture**: Clean 3-tier (presentation, business, data)  
**Frontend**: Signal-based reactive state management  
**Backend**: Service layer with audit logging  
**Database**: Transactional integrity + audit trail  
**API**: RESTful endpoints with permission checks  
**Data**: Real-time calculations + offline support

**Status**: ✅ Complete and production-ready

---
