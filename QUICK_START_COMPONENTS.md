# Quick Start: Using New Components

## 1. Global Error Display (Already Integrated ✅)

Errors are automatically displayed in toast notifications at the top-right of the screen.

### Testing:

```bash
# Open browser console and trigger an error:
# Navigate to http://localhost:4200/invalid-route (will show 404)
# Try to access protected resource without auth
# Network will fail gracefully with offline mode
```

---

## 2. Debounced Search Service

Use for customer/product lookups with network optimization.

### In Your Component:

```typescript
import { SearchService } from "../../core/services/search.service";
import { signal } from "@angular/core";

export class MySearchComponent {
  searchQuery = signal("");
  results = signal<any[]>([]);

  constructor(private search: SearchService) {
    // Subscribe to results
    this.search.customerResults$.subscribe((results) => {
      this.results.set(results.data);
    });
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.search.customerSearch$.next(value); // Auto-debounces after 300ms
  }

  // For immediate results (no debounce):
  searchNow(): void {
    this.search
      .directCustomerSearch(this.searchQuery())
      .subscribe((results) => {
        this.results.set(results.data);
      });
  }
}
```

### In Template:

```html
<input
  type="text"
  [value]="searchQuery()"
  (input)="onSearchInput($event.target.value)"
  placeholder="Search customers..."
/>

<div *ngFor="let item of results()">{{ item.name }}</div>
```

---

## 3. Customer Form Modal

Create/edit customers with full validation.

### In Your Component:

```typescript
import { CustomerFormModalComponent } from "../../pos/components/customer-form-modal.component";
import { signal } from "@angular/core";

export class MyCustomerComponent {
  showForm = signal(false);
  selectedCustomer = signal(null);

  constructor() {}

  openCreateCustomer(): void {
    this.selectedCustomer.set(null);
    this.showForm.set(true);
  }

  openEditCustomer(customer: any): void {
    this.selectedCustomer.set(customer);
    this.showForm.set(true);
  }

  onCustomerSaved(customer: any): void {
    console.log("Customer saved:", customer);
    this.showForm.set(false);
    // Refresh list, etc.
  }
}
```

### In Template:

```html
<button (click)="openCreateCustomer()" class="btn btn-primary">
  + New Customer
</button>

<app-customer-form-modal
  [isOpen]="showForm()"
  [editingCustomer]="selectedCustomer()"
  (customerSaved)="onCustomerSaved($event)"
  (closed)="showForm.set(false)"
>
</app-customer-form-modal>
```

---

## 4. Loading Spinner

Show loading state during async operations.

### In Your Component:

```typescript
import { LoadingSpinnerComponent } from "../../shared/components/loading-spinner.component";
import { signal } from "@angular/core";

export class MyComponent {
  isLoading = signal(false);

  loadData(): void {
    this.isLoading.set(true);
    this.api.get("/api/data").subscribe({
      next: (data) => {
        this.data.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }
}
```

### In Template:

```html
<app-loading-spinner [isLoading]="isLoading()" text="Loading data...">
</app-loading-spinner>
```

---

## 5. Receipt Preview Modal

Preview receipt before payment.

### In Your Component:

```typescript
import { ReceiptPreviewModalComponent } from '../../pos/components/receipt-preview-modal.component';
import { signal } from '@angular/core';

export class PaymentComponent {
  showPreview = signal(false);
  saleData = signal(null);

  confirmPayment(): void {
    // Build sale object
    const sale = {
      id: 'SALE-001',
      items: [...],
      subtotal: 100,
      tax: 10,
      discount: 5,
      total: 105,
      paymentMethod: 'CASH',
      customerName: 'John Doe',
      timestamp: new Date()
    };

    this.saleData.set(sale);
    this.showPreview.set(true);
  }

  onReceiptConfirmed(sale: any): void {
    console.log('Processing payment for:', sale);
    this.showPreview.set(false);
    // Call payment API
  }

  onReceiptClosed(): void {
    this.showPreview.set(false);
  }
}
```

### In Template:

```html
<button (click)="confirmPayment()" class="btn btn-success">
  Preview & Confirm
</button>

<app-receipt-preview-modal
  [isOpen]="showPreview()"
  [sale]="saleData()"
  (confirmed)="onReceiptConfirmed($event)"
  (closed)="onReceiptClosed()"
>
</app-receipt-preview-modal>
```

---

## 6. Customer Display for Secondary Monitor

Show cart on secondary display while cashier works at POS.

### Setup Secondary Monitor:

1. Open a new browser window/tab
2. Navigate to: `http://localhost:4200/customer-display`
3. Position on secondary monitor or tablet
4. Now updates in real-time as cart changes on POS

### Send Updates from POS:

```typescript
import { CustomerDisplayService } from '../../pos/services/customer-display.service';
import { effect } from '@angular/core';

export class PosPageComponent {
  cart = signal([...]);
  subtotal = signal(0);
  total = signal(0);

  constructor(private displayService: CustomerDisplayService) {
    // Whenever cart changes, update customer display
    effect(() => {
      this.displayService.updateDisplay({
        cartItems: this.cart(),
        totalBeforeTax: this.subtotal(),
        tax: this.calculateTax(),
        discount: this.discount(),
        total: this.total(),
        customerName: this.customer()?.name || '',
        lastUpdate: new Date()
      });
    });
  }
}
```

---

## 7. Error Handling Service

Show custom messages to users.

### In Your Component:

```typescript
import { ErrorHandlerService } from "../../core/services/error-handler.service";

export class MyComponent {
  constructor(private errorHandler: ErrorHandlerService) {}

  deleteItem(): void {
    this.api.delete(`/api/items/${id}`).subscribe({
      next: () => {
        this.errorHandler.addSuccess("Item deleted successfully");
      },
      error: (err) => {
        // Already handled by error interceptor, but can add custom message:
        this.errorHandler.addError(
          "Cannot Delete",
          "This item is referenced by other records",
        );
      },
    });
  }

  validate(): void {
    const errors = this.validateForm();
    if (errors.length > 0) {
      this.errorHandler.addWarning("Validation Failed", errors.join(", "));
    }
  }

  showInfo(): void {
    this.errorHandler.addInfo(
      "Helpful Tip",
      "You can search using customer phone number",
    );
  }
}
```

---

## 8. Payment Coordination Service

Coordinate payment flow with receipt preview.

### In Payment Modal:

```typescript
import { PaymentCoordinationService } from "../services/payment-coordination.service";

export class PaymentModalComponent {
  constructor(
    private paymentCoord: PaymentCoordinationService,
    private errorHandler: ErrorHandlerService,
  ) {}

  processPayment(): void {
    const request = {
      amount: this.total,
      paymentMethods: {
        cash: this.cashAmount,
        khqr: this.khqrAmount,
      },
    };

    // Opens receipt preview
    this.paymentCoord.initiatePayment(request);

    // When user confirms receipt
    this.paymentCoord.getPaymentConfirmed().subscribe((confirmed) => {
      this.api.post("/api/sales", confirmed).subscribe(
        (response) => {
          this.errorHandler.addSuccess("Payment successful");
          this.paymentCoord.receiptPreviewOpen.set(false);
        },
        (error) => {
          this.errorHandler.addError("Payment failed", "Please try again");
        },
      );
    });

    // When user cancels receipt
    this.paymentCoord.getPaymentCancelled().subscribe(() => {
      this.errorHandler.addWarning("Payment cancelled");
    });
  }
}
```

---

## Testing Scenarios

### Test 1: Error Handling

1. Go to `/customer-display`
2. Open DevTools Console
3. Type: `fetch('http://localhost:8080/invalid')`
4. See error toast appear

### Test 2: Search Service

1. Go to POS page
2. Click "Add Customer"
3. Type in search field: "john"
4. Notice search debounces (waits 300ms before API call)

### Test 3: Customer Display

1. Open two browser windows
2. One: `http://localhost:4200`
3. Two: `http://localhost:4200/customer-display`
4. Add items to cart in window 1
5. See updates in window 2 in real-time

### Test 4: Receipt Preview

1. Add items to cart
2. Click "Checkout"
3. Fill payment details
4. Click "Review Receipt"
5. Modal shows receipt
6. Click "Confirm & Process" or "Cancel"

---

## Component Imports Checklist

When adding to new components, include in imports array:

```typescript
imports: [
  CommonModule,
  ReactiveFormsModule, // For forms
  ErrorHandlerService, // Error display
  SearchService, // Debounced search
  CustomerFormModalComponent, // Customer creation
  ReceiptPreviewModalComponent, // Receipt preview
  LoadingSpinnerComponent, // Loading indicator
  NotificationToastsComponent, // Error toasts (only in root)
];
```

---

## Common Patterns

### Pattern 1: Search with Debounce

```typescript
searchTerm = signal('');

effect(() => {
  if (this.searchTerm().length > 1) {
    this.search.customerSearch$.next(this.searchTerm());
  }
});

constructor(private search: SearchService) {
  this.search.customerResults$.subscribe(results => {
    this.handleResults(results.data);
  });
}
```

### Pattern 2: Async with Loading

```typescript
isLoading = signal(false);
data = signal(null);

loadData(): void {
  this.isLoading.set(true);
  this.api.get('/api/data').subscribe({
    next: (data) => {
      this.data.set(data);
      this.isLoading.set(false);
    },
    error: (err) => {
      // Automatically handled by error interceptor
      this.isLoading.set(false);
    }
  });
}
```

### Pattern 3: Modal with Signal

```typescript
showModal = signal(false);
selectedItem = signal(null);

openModal(item: any): void {
  this.selectedItem.set(item);
  this.showModal.set(true);
}

onModalConfirm(result: any): void {
  this.showModal.set(false);
  // Handle result
}
```

---

## Troubleshooting

**Issue**: Toast notifications not showing

- Solution: Ensure `<app-notification-toasts></app-notification-toasts>` is in `app.component.ts`

**Issue**: Search not debouncing

- Solution: Customer search delays 300ms, product 200ms, invoice 400ms - this is intentional

**Issue**: Customer display not updating

- Solution: Check that `CustomerDisplayService.updateDisplay()` is called, and secondary monitor is on `/customer-display` route

**Issue**: Receipt preview not opening

- Solution: Ensure `PaymentCoordinationService.initiatePayment()` is called before showing modal

**Issue**: Errors not showing

- Solution: Check network tab - errors must be HTTP responses (4xx, 5xx), not client-side throws

---

## Next Steps

1. **Integrate into POS**: Add receipt preview to payment modal
2. **Add to customer search**: Use SearchService with debounce
3. **Enable secondary display**: Test `/customer-display` on tablet
4. **Run E2E tests**: Test complete flow from login → sale → payment → receipt
