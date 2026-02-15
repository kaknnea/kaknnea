# KAKNNEA POS - Component Integration Guide

## Overview

This document provides step-by-step integration instructions for the newly created production-ready components and services.

## Created Components & Services

### 1. Error Handler Service

**File**: `frontend/src/app/core/services/error-handler.service.ts`
**Purpose**: Centralized HTTP error handling with user-friendly messages
**Features**:

- Handles all HTTP status codes (0, 400, 401, 403, 404, 409, 422, 429, 500, 503)
- Signal-based reactive state
- Auto-dismiss timers (configurable)
- Validation error formatting
- Action callbacks for custom error recovery

**Usage in Components**:

```typescript
import { ErrorHandlerService } from '../../core/services/error-handler.service';

constructor(private errorHandler: ErrorHandlerService) {}

// Display custom error
this.errorHandler.addError('Failed to save', 'Please try again');

// Display warning
this.errorHandler.addWarning('Stock is low');

// Display success
this.errorHandler.addSuccess('Product saved successfully');

// Get current errors (in template)
<div *ngFor="let error of errorHandler.errors()">
  {{ error.message }}
</div>
```

### 2. Notification Toasts Component

**File**: `frontend/src/app/shared/components/notification-toasts.component.ts`
**Purpose**: Display styled error/warning/success/info messages
**Features**:

- Color-coded by message type
- Auto-dismiss with manual dismiss option
- Slide-in animation
- Emoji icons for visual clarity
- Fixed top-right positioning

**Integration**: Already integrated in `app.component.ts` - displays globally

### 3. Loading Spinner Component

**File**: `frontend/src/app/shared/components/loading-spinner.component.ts`
**Purpose**: Reusable loading indicator
**Features**:

- Optional text label
- Spin animation
- Opacity control

**Usage**:

```typescript
<app-loading-spinner [text]="'Processing...'" [isLoading]="isLoading()"></app-loading-spinner>
```

### 4. Search Service

**File**: `frontend/src/app/core/services/search.service.ts`
**Purpose**: Debounced search with network optimization
**Features**:

- Separate debounce delays for different entity types
  - Customers: 300ms
  - Products: 200ms
  - Invoices: 400ms
- Input validation and sanitization
- Error recovery with fallback empty results
- Direct and debounced search methods

**Usage**:

```typescript
import { SearchService } from '../../core/services/search.service';

constructor(private searchService: SearchService) {}

// Debounced search
this.searchService.customerSearch$.next('john');
this.searchService.customerResults$.subscribe(results => {
  console.log('Search results:', results.data);
});

// Direct search (no debounce)
this.searchService.directCustomerSearch('john').subscribe(results => {
  // Immediate results
});
```

### 5. Customer Display Component

**File**: `frontend/src/app/pos/components/customer-display.component.ts`
**Purpose**: Real-time cart display for secondary monitor
**Features**:

- BroadcastChannel listener for cross-tab communication
- localStorage fallback
- Real-time updates via effect()
- Thermal receipt style (80mm format)
- Bilingual support (English/Khmer)

**Integration**: Available at route `/customer-display`

**Sending Updates**:

```typescript
import { CustomerDisplayService } from '../../pos/services/customer-display.service';

constructor(private displayService: CustomerDisplayService) {}

// Send cart update to customer display
this.displayService.updateDisplay({
  cartItems: [...],
  totalBeforeTax: 100,
  tax: 10,
  discount: 5,
  total: 105,
  customerName: 'John',
  lastUpdate: new Date()
});
```

### 6. Receipt Preview Modal Component

**File**: `frontend/src/app/pos/components/receipt-preview-modal.component.ts`
**Purpose**: Preview receipt before payment confirmation
**Features**:

- Modal backdrop (non-dismissible via backdrop)
- Itemized receipt display
- Font-mono alignment for currency
- Confirm & Process button
- Cancel button
- Scrollable content for long receipts

**Usage**:

```typescript
<app-receipt-preview-modal
  [isOpen]="showReceiptPreview()"
  [sale]="currentSale()"
  (confirmed)="processPayment($event)"
  (closed)="closeReceipt()">
</app-receipt-preview-modal>
```

### 7. Customer Form Modal Component

**File**: `frontend/src/app/pos/components/customer-form-modal.component.ts`
**Purpose**: Create/edit customers with validation
**Features**:

- Reactive Forms with real-time validation
- Bilingual name inputs (English & Khmer)
- Phone regex validation
- Credit limit input
- Loading state during submission
- Field-level error messages
- API integration (PUT for edit, POST for create)

**Usage**:

```typescript
import { CustomerFormModalComponent } from '../../pos/components/customer-form-modal.component';

// In component imports
imports: [CustomerFormModalComponent],

// In template
<app-customer-form-modal
  [isOpen]="showCustomerForm()"
  [editingCustomer]="selectedCustomer()"
  (customerSaved)="onCustomerSaved($event)"
  (closed)="closeForm()">
</app-customer-form-modal>
```

### 8. Error Interceptor

**File**: `frontend/src/app/core/interceptors/error.interceptor.ts`
**Purpose**: Catch all HTTP errors globally
**Features**:

- Automatic error routing to ErrorHandlerService
- Re-throws error for component-level handling
- Non-intrusive error display

**Integration**: Already configured in `app.config.ts`

### 9. Customer Display Page Component

**File**: `frontend/src/app/pos/pages/customer-display-page.component.ts`
**Purpose**: Full-screen customer display for secondary monitors
**Features**:

- Public route (no auth required)
- Full-screen layout
- Dark theme

**Route**: `/customer-display` (public, no auth required)

### 10. Payment Coordination Service

**File**: `frontend/src/app/pos/services/payment-coordination.service.ts`
**Purpose**: Coordinate payment flow with receipt preview
**Features**:

- Payment request/confirmation subjects
- Receipt preview state management
- Observable streams for reactive updates

## Integration Checklist

### Phase 1: Global Error Handling (DONE)

- [x] ErrorHandlerService created
- [x] Notification toasts component created
- [x] Error interceptor created
- [x] Integrated into app.component.ts
- [x] Integrated error interceptor in app.config.ts

### Phase 2: Search & Customer Management (PENDING)

- [ ] Integrate SearchService into customer search component
- [ ] Integrate SearchService into product search component
- [ ] Integrate customer-form-modal into customer creation flow
- [ ] Test bilingual form validation

### Phase 3: POS Display Features (PENDING)

- [ ] Integrate CustomerDisplayService into pos-page.component
- [ ] Send cart updates to customer display
- [ ] Test receipt preview modal in payment flow
- [ ] Add PaymentCoordinationService to payment modal

### Phase 4: Payment Flow Enhancement (PENDING)

- [ ] Wire payment modal to use PaymentCoordinationService
- [ ] Integrate receipt preview before payment confirmation
- [ ] Add loading spinner to payment button
- [ ] Test payment error recovery

### Phase 5: Testing & Polish (PENDING)

- [ ] End-to-end test: Customer creation → Product search → Cart → Receipt preview → Payment
- [ ] Test customer display on secondary monitor (/customer-display)
- [ ] Test error scenarios (network failures, validation errors)
- [ ] Test cross-tab communication via BroadcastChannel

## Component Architecture Diagram

```
app.component.ts (Root)
├── notification-toasts [Global error display]
├── router-outlet
│   ├── login-page
│   ├── customer-display-page
│   │   └── customer-display [Real-time cart]
│   └── pos-page [Protected]
│       ├── category-tabs
│       ├── product-grid
│       │   └── search-service [Debounced search]
│       ├── cart-panel
│       │   ├── customer-form-modal [Create customer]
│       │   └── receipt-preview-modal [Preview receipt]
│       └── payment-modal
│           ├── payment-coordination-service
│           └── error-handler-service
│
Services (Singleton)
├── error-handler-service [Global error state]
├── search-service [Debounced search]
├── payment-coordination-service [Payment orchestration]
├── customer-display-service [BroadcastChannel]
└── auth.store [Auth state]
```

## Key Integration Points

### 1. Payment Flow Enhancement

```typescript
// In payment-modal.component.ts
constructor(
  private paymentCoord: PaymentCoordinationService,
  private errorHandler: ErrorHandlerService
) {}

processPayment(): void {
  const request: PaymentRequest = {
    amount: this.total(),
    // ... other fields
  };

  this.paymentCoord.initiatePayment(request); // Opens receipt preview

  this.paymentCoord.getPaymentConfirmed().subscribe(confirmed => {
    // Process payment with confirmed request
    this.api.post('/api/sales', confirmed).subscribe(
      response => {
        this.errorHandler.addSuccess('Payment processed');
        this.paymentCoord.receiptPreviewOpen.set(false);
      },
      error => {
        // Error automatically handled by error interceptor
        // Can add custom recovery here
        this.paymentCoord.cancelPayment();
      }
    );
  });
}
```

### 2. Customer Search Integration

```typescript
// In customer-search.component.ts
import { SearchService } from '../../core/services/search.service';

searchQuery = signal('');

effect(() => {
  if (this.searchQuery().length > 1) {
    this.searchService.customerSearch$.next(this.searchQuery());
  }
});

constructor(private searchService: SearchService) {}

ngOnInit() {
  this.searchService.customerResults$.subscribe(results => {
    this.results.set(results.data);
    this.totalCount.set(results.total);
  });
}
```

### 3. Customer Display Integration

```typescript
// In pos-page.component.ts
import { CustomerDisplayService } from '../../pos/services/customer-display.service';

constructor(private displayService: CustomerDisplayService) {}

effect(() => {
  // Send cart updates whenever it changes
  this.displayService.updateDisplay({
    cartItems: this.cart(),
    totalBeforeTax: this.subtotal(),
    tax: this.calculatedTax(),
    discount: this.discount(),
    total: this.total(),
    customerName: this.customer()?.name,
    lastUpdate: new Date()
  });
});
```

## Environment Setup

All components are standalone (no NgModule configuration needed).
All services are provided at 'root' level (singleton pattern).

## Testing Scenarios

1. **Error Handling**: Trigger 404, 500, validation errors
2. **Search**: Type in customer/product search, verify debounce
3. **Customer Display**: Open /customer-display, add items to cart on POS
4. **Receipt Preview**: Add items, click payment, review receipt
5. **Cross-tab**: Open POS on multiple tabs, verify BroadcastChannel

## Performance Optimizations

- Debounced search (prevents excessive API calls)
- Signal-based reactivity (minimal re-renders)
- Auto-dismiss errors (prevents toast overflow)
- BroadcastChannel fallback (robust cross-tab communication)
- Lazy component loading via routes

## Security Considerations

- Error messages sanitized (no internal system details exposed)
- Auth state persisted securely (localStorage)
- API errors mapped to user-friendly messages
- Validation errors formatted without exposing schema
- Error interceptor prevents unhandled promise rejections

## Next Steps

1. **Week 3**: Integrate search service into all search flows
2. **Week 3**: Add receipt preview to payment confirmation
3. **Week 4**: Implement customer display on secondary monitor
4. **Week 4**: Add payment coordination to complete payment flow
5. **Week 5**: E2E testing and bug fixes
