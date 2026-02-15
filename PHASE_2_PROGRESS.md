# Phase 2 Progress Tracking - Full MVP (11 Weeks)

**Start Date**: February 5, 2026  
**Target Completion**: April 30, 2026  
**Selected Scenario**: Full MVP (A) - 440 dev hours  
**Team**: Single developer (user)

---

## Weekly Breakdown

### ✅ Week 1-2 (Feb 5-18, 2026) - Shopping Cart

**Goal**: Complete shopping cart backend and frontend with full test coverage

**Backend Tasks** (Week 1):

- [ ] Design Cart & CartItem database schema
- [ ] Create V13 Flyway migration for cart tables
- [ ] Create Cart JPA entity with relationships to Product, Customer
- [ ] Create CartItem JPA entity
- [ ] Create CartService with business logic
- [ ] Create CartController REST endpoints:
  - POST /api/carts (create new cart)
  - GET /api/carts/{cartId} (retrieve cart with items)
  - POST /api/carts/{cartId}/items (add item to cart)
  - PUT /api/carts/{cartId}/items/{itemId} (update quantity)
  - DELETE /api/carts/{cartId}/items/{itemId} (remove item)
  - DELETE /api/carts/{cartId} (clear cart)
- [ ] Add authorization checks (@PreAuthorize for CASHIER/MANAGER)
- [ ] Create CartRepository and CartItemRepository
- [ ] Add unit tests (CartService, CartController)
- [ ] Add integration tests (full workflow)

**Frontend Tasks** (Week 1):

- [ ] Design Cart state (items, total, tax, discount)
- [ ] Create NgRx store (actions, reducers, selectors)
- [ ] Create CartService (API integration)
- [ ] Create shopping-cart component (display items table)
- [ ] Create add-to-cart component (quantity input, add button)
- [ ] Create cart-summary component (totals, discounts)
- [ ] Create remove-item button component
- [ ] Create update-quantity component
- [ ] Add E2E tests for cart workflow
- [ ] Update POS page to include cart

**Estimated Effort**: 40 hours (5 days × 8 hours)

**Acceptance Criteria**:

- ✅ Add product to cart (quantity > 0)
- ✅ Update quantity in cart
- ✅ Remove item from cart
- ✅ Clear entire cart
- ✅ View cart totals (items, subtotal, tax)
- ✅ All tests passing
- ✅ Authorization working (CASHIER can add/remove items)

**Dependencies**: None - all Phase 1 infrastructure ready

---

### ⏳ Week 3-4 (Feb 19-Mar 4, 2026) - Payment Processing

**Goal**: Implement payment processing with Stripe/PayPal integration points

**Backend Tasks**:

- [ ] Design Payment & PaymentMethod database schema
- [ ] Create V14 Flyway migration for payment tables
- [ ] Create Payment JPA entity (amount, status, method, reference)
- [ ] Create PaymentMethod entity
- [ ] Create PaymentService with payment logic
- [ ] Create PaymentController:
  - POST /api/payments (initiate payment)
  - POST /api/payments/{paymentId}/confirm (confirm payment)
  - GET /api/payments/{paymentId} (payment status)
  - GET /api/payments/history (payment history)
- [ ] Create Stripe integration service (placeholder for production)
- [ ] Create PayPal integration service (placeholder for production)
- [ ] Add payment validation and security checks
- [ ] Create PaymentRepository
- [ ] Add unit and integration tests

**Frontend Tasks**:

- [ ] Create payment-form component
- [ ] Create payment-method-selector (card/cash/mobile)
- [ ] Create payment-confirmation component
- [ ] Create payment-receipt component (preview)
- [ ] Integrate with Stripe.js (checkout)
- [ ] Add form validation (card fields)
- [ ] Create payment state in NgRx
- [ ] Add E2E tests for payment workflow

**Estimated Effort**: 40 hours (5 days × 8 hours)

**Acceptance Criteria**:

- ✅ Select payment method (cash/card)
- ✅ Process payment with confirmation
- ✅ Display payment status
- ✅ Payment history accessible
- ✅ Stripe integration ready (test mode)
- ✅ All tests passing

---

### ⏳ Week 5 (Mar 5-11, 2026) - Receipt Generation

**Goal**: Generate and deliver receipts (PDF & Email)

**Backend Tasks**:

- [ ] Create Receipt JPA entity (linked to Sale/Transaction)
- [ ] Create V15 Flyway migration for receipt tables
- [ ] Create ReceiptService with PDF generation
- [ ] Add iText or Jasper PDF library to pom.xml
- [ ] Create receipt template (HTML → PDF)
- [ ] Create ReceiptController:
  - POST /api/receipts/generate (generate from transaction)
  - GET /api/receipts/{receiptId} (retrieve PDF)
  - POST /api/receipts/{receiptId}/email (email receipt)
- [ ] Create EmailService for receipt delivery
- [ ] Add receipt logging to audit trail
- [ ] Add unit and integration tests

**Frontend Tasks**:

- [ ] Create receipt-viewer component (display generated receipt)
- [ ] Create receipt-print button (browser print)
- [ ] Create receipt-email form (customer email input)
- [ ] Add receipt preview before generation
- [ ] Integrate with backend PDF endpoint
- [ ] Add E2E tests

**Estimated Effort**: 20 hours (2.5 days × 8 hours)

**Acceptance Criteria**:

- ✅ Generate receipt PDF from transaction
- ✅ Download receipt as PDF
- ✅ Email receipt to customer
- ✅ Receipt displays all details (items, totals, payment method)
- ✅ Receipt includes store logo and footer
- ✅ All tests passing

---

### ⏳ Week 6-7 (Mar 12-25, 2026) - Offline Transaction Queue

**Goal**: Queue transactions when offline, sync when back online

**Backend Tasks**:

- [ ] Design TransactionQueue table
- [ ] Create V16 Flyway migration for queue tables
- [ ] Create TransactionQueue entity (pending, synced, failed states)
- [ ] Create SyncService for offline reconciliation
- [ ] Create SyncController:
  - POST /api/sync/transactions (sync queued transactions)
  - GET /api/sync/status (sync status)
  - POST /api/sync/retry/{queueId} (retry failed sync)
- [ ] Implement conflict resolution logic (duplicate detection)
- [ ] Add transaction logging for auditing
- [ ] Create comprehensive sync tests

**Frontend Tasks**:

- [ ] Create IndexedDB service for local storage
- [ ] Create offline-detector service (network status)
- [ ] Create transaction-queue service (store locally)
- [ ] Create sync-manager service (background sync)
- [ ] Create offline-indicator component (UI badge)
- [ ] Create sync-status-monitor component
- [ ] Add offline mock data for testing
- [ ] Create E2E tests for offline scenarios

**Estimated Effort**: 40 hours (5 days × 8 hours)

**Acceptance Criteria**:

- ✅ Queue transactions when offline
- ✅ Display offline indicator in UI
- ✅ Auto-sync when connection restored
- ✅ Handle sync failures gracefully
- ✅ Prevent duplicate transactions
- ✅ All tests passing (offline scenarios)

---

### ⏳ Week 8-10 (Mar 26-Apr 15, 2026) - Reporting & Analytics

**Goal**: Daily, weekly, monthly sales reports with analytics dashboard

**Backend Tasks**:

- [ ] Design Report and ReportData entities
- [ ] Create V17 Flyway migration for analytics tables
- [ ] Create ReportService with aggregation logic
- [ ] Create ReportController:
  - GET /api/reports/daily (daily sales)
  - GET /api/reports/weekly (weekly summary)
  - GET /api/reports/monthly (monthly summary)
  - GET /api/reports/products (product sales ranking)
  - GET /api/reports/customers (top customers)
  - GET /api/reports/payment-methods (payment breakdown)
- [ ] Add date range filtering
- [ ] Implement caching for report generation
- [ ] Add export to CSV/PDF functionality
- [ ] Create comprehensive report tests

**Frontend Tasks**:

- [ ] Add Chart.js or similar visualization library
- [ ] Create analytics-dashboard component
- [ ] Create sales-chart component (line/bar charts)
- [ ] Create top-products component
- [ ] Create top-customers component
- [ ] Create revenue-summary component
- [ ] Create date-range-picker component
- [ ] Create report-export buttons (CSV/PDF)
- [ ] Add report caching to NgRx
- [ ] Create E2E tests

**Estimated Effort**: 60 hours (7.5 days × 8 hours)

**Acceptance Criteria**:

- ✅ View daily sales report (total, count, average)
- ✅ View weekly and monthly summaries
- ✅ View top 10 products by sales
- ✅ View top customers
- ✅ View payment method breakdown
- ✅ Filter by date range
- ✅ Export reports as CSV/PDF
- ✅ Dashboard loads within 2 seconds
- ✅ All tests passing

---

### ⏳ Week 11 (Apr 16-22, 2026) - Testing, Optimization & Polish

**Goal**: Full system testing, performance optimization, security audit

**Testing & QA**:

- [ ] Run full E2E test suite (all 9 original + new cart/payment/receipt tests)
- [ ] Performance testing (load test 100 concurrent users)
- [ ] Security audit (penetration testing, vulnerability scan)
- [ ] User acceptance testing (all workflows)
- [ ] Offline/online scenarios stress testing
- [ ] Database backup and recovery testing

**Optimization**:

- [ ] Frontend bundle size optimization
- [ ] API response time optimization
- [ ] Database query optimization (indexes)
- [ ] Redis caching for reports (if needed)
- [ ] Image compression for receipts/reports

**Polish & Bugfixes**:

- [ ] UI/UX refinement based on testing
- [ ] Error message improvements
- [ ] Loading state indicators
- [ ] Toast notifications for user feedback
- [ ] Accessibility audit (WCAG 2.1)
- [ ] Documentation updates
- [ ] Final bug fixes

**Estimated Effort**: 40 hours (5 days × 8 hours)

**Acceptance Criteria**:

- ✅ All tests passing (100% pass rate)
- ✅ No critical/major security vulnerabilities
- ✅ All APIs responding < 200ms
- ✅ Load test success (100 concurrent users)
- ✅ All workflows documented
- ✅ Production deployment ready

---

## Phase 2 Feature Summary

| Feature                | Status      | Start  | End    | Hours   | Priority     |
| ---------------------- | ----------- | ------ | ------ | ------- | ------------ |
| Shopping Cart          | Not Started | Feb 5  | Feb 18 | 40      | P0 Critical  |
| Payment Processing     | Not Started | Feb 19 | Mar 4  | 40      | P0 Critical  |
| Receipt Generation     | Not Started | Mar 5  | Mar 11 | 20      | P0 Critical  |
| Offline Queue          | Not Started | Mar 12 | Mar 25 | 40      | P1 Important |
| Reports & Analytics    | Not Started | Mar 26 | Apr 15 | 60      | P1 Important |
| Testing & Optimization | Not Started | Apr 16 | Apr 22 | 40      | P0 Critical  |
| **TOTAL**              | **0%**      | Feb 5  | Apr 30 | **240** | -            |

---

## Tech Stack Decisions

### Backend

- **Cart State**: In-memory spring-data-jpa with database persistence
- **Payment Processing**: Stripe SDK (production) with mock service (development)
- **PDF Generation**: iText 7 (Apache license compatible)
- **Email Service**: JavaMailSender (Spring Mail)
- **Database Sync**: Custom TransactionQueue with conflict resolution

### Frontend

- **State Management**: NgRx for shopping cart and reports
- **Offline Storage**: IndexedDB via ngx-indexeddb
- **Charts**: Chart.js with ng2-charts
- **PDF Export**: jsPDF + html2canvas
- **Notifications**: Toast service (custom or ngx-toastr)

### Database Migrations

- V13: Cart and CartItem tables
- V14: Payment and PaymentMethod tables
- V15: Receipt table
- V16: TransactionQueue for offline sync
- V17: Report and ReportData tables (analytics)

---

## Risk Mitigation

| Risk                       | Impact   | Probability | Mitigation                                          |
| -------------------------- | -------- | ----------- | --------------------------------------------------- |
| Offline sync conflicts     | High     | Medium      | Implement duplicate detection + conflict resolution |
| Payment integration delays | High     | Low         | Use mock service for development, swap later        |
| Performance degradation    | Medium   | Medium      | Database indexing, API caching, lazy loading        |
| Data loss during offline   | Critical | Low         | Local backup to IndexedDB, cloud sync               |
| Authentication issues      | High     | Low         | Extend JWT for offline verification                 |

---

## Key Dependencies

### Backend

```xml
<dependency>
    <groupId>com.itextpdf</groupId>
    <artifactId>itext7-core</artifactId>
    <version>7.2.5</version>
</dependency>

<dependency>
    <groupId>com.stripe</groupId>
    <artifactId>stripe-java</artifactId>
    <version>24.0.0</version>
</dependency>

<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-mail</artifactId>
</dependency>
```

### Frontend

```json
{
  "dependencies": {
    "@ngrx/store": "^17.0.0",
    "@ngrx/effects": "^17.0.0",
    "ngx-indexeddb": "^16.0.0",
    "chart.js": "^4.4.0",
    "ng2-charts": "^4.1.0",
    "jspdf": "^2.5.1",
    "html2canvas": "^1.4.1"
  }
}
```

---

## Success Metrics

- ✅ All 11 weeks on schedule
- ✅ 240+ hours of development completed
- ✅ All features implemented per specification
- ✅ 100% test pass rate
- ✅ Zero critical security vulnerabilities
- ✅ API response times < 200ms
- ✅ Production-ready deployment

---

## Next Immediate Actions

1. **TODAY (Feb 5)**:
   - ✅ Confirm Scenario A (done)
   - [ ] Design Cart schema
   - [ ] Create V13 migration file

2. **Tomorrow (Feb 6)**:
   - [ ] Implement Cart entity
   - [ ] Implement CartService
   - [ ] Create CartController

3. **Week 1 (Feb 5-11)**:
   - [ ] Finish cart backend (CRUD operations)
   - [ ] Start cart frontend (NgRx + components)

4. **Week 2 (Feb 12-18)**:
   - [ ] Complete cart frontend
   - [ ] Full integration testing
   - [ ] Create cart E2E tests

---

## Notes

- This schedule assumes 8 hours/day, 5 days/week (no weekends)
- Buffer time built into weeks 8-10 (reporting is 60 hours vs estimated 40)
- Week 11 is final push: testing, optimization, polish
- All code follows existing patterns (Spring Boot, Angular standalone, test coverage)
- Database schema versioning maintained (V13-V17)
- Security and authorization maintained throughout

Last Updated: February 5, 2026
