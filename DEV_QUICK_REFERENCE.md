# Quick Reference - Component Commands & Integration

## 📍 Component Locations

```bash
# Error Handling
frontend/src/app/core/services/error-handler.service.ts
frontend/src/app/core/interceptors/error.interceptor.ts
frontend/src/app/shared/components/notification-toasts.component.ts

# Search & Utilities
frontend/src/app/core/services/search.service.ts
frontend/src/app/shared/components/loading-spinner.component.ts

# Forms & Modals
frontend/src/app/pos/components/customer-form-modal.component.ts
frontend/src/app/pos/components/receipt-preview-modal.component.ts

# Display Services
frontend/src/app/pos/components/customer-display.component.ts
frontend/src/app/pos/pages/customer-display-page.component.ts
frontend/src/app/pos/services/customer-display.service.ts

# Payment Orchestration
frontend/src/app/pos/services/payment-coordination.service.ts
```

---

## 🔧 Quick Integration Commands

### 1. Check if components exist

```bash
cd /Users/sotheakh/Documents/develop/kaknnea-pos

# Verify all 11 components
find frontend/src/app -name "*error-handler*" -o -name "*notification-toasts*" \
  -o -name "*loading-spinner*" -o -name "*search.service*" \
  -o -name "*customer-form-modal*" -o -name "*customer-display*" \
  -o -name "*receipt-preview*" -o -name "*payment-coordination*" \
  -o -name "*error.interceptor*"
```

### 2. Start development servers

```bash
# Terminal 1: Backend
cd backend && ./mvnw spring-boot:run

# Terminal 2: Frontend
cd frontend && npm install && ng serve --proxy-config proxy.conf.json

# Terminal 3: Database (if using Docker)
docker-compose up --build
```

### 3. Test components

```bash
# Test error handling (trigger 404)
curl http://localhost:8080/invalid

# Test customer display route
# Open: http://localhost:4200/customer-display

# Test error display
# Navigate to any endpoint that fails
```

---

## 📝 Integration Checklist

### SearchService (2 hours)

```typescript
// 1. Import in component
import { SearchService } from '../../core/services/search.service';

// 2. In constructor
constructor(private search: SearchService) {}

// 3. Subscribe to results
ngOnInit() {
  this.search.customerResults$.subscribe(results => {
    this.items.set(results.data);
  });
}

// 4. In template, trigger search
<input (input)="search.customerSearch$.next($event.target.value)">
```

### ReceiptPreviewModal (4 hours)

```typescript
// 1. Import component
import { ReceiptPreviewModalComponent } from '../components/receipt-preview-modal.component';

// 2. Add to imports array
imports: [ReceiptPreviewModalComponent, ...]

// 3. Add to template
<app-receipt-preview-modal
  [isOpen]="showReceipt()"
  [sale]="currentSale()"
  (confirmed)="onConfirm($event)"
  (closed)="onCancel()">
</app-receipt-preview-modal>

// 4. Implement handlers
onConfirm(sale: any) {
  this.api.post('/api/sales', sale).subscribe(...);
}
```

### LoadingSpinner (1 hour)

```typescript
// 1. Import component
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

// 2. Add to imports
imports: [LoadingSpinnerComponent, ...]

// 3. Add signal
isLoading = signal(false);

// 4. Add to template
<app-loading-spinner [isLoading]="isLoading()" text="Processing...">
</app-loading-spinner>

// 5. Use in async operation
loadData() {
  this.isLoading.set(true);
  this.api.get('/api/data').subscribe({
    next: (data) => this.isLoading.set(false),
    error: () => this.isLoading.set(false)
  });
}
```

---

## 🧪 Testing Commands

### Test Error Handling

```bash
# Open browser console
curl -X GET http://localhost:8080/invalid

# Or navigate to invalid route
# http://localhost:4200/invalid-route

# See error toast appear at top-right
```

### Test Customer Display

```bash
# Window 1: Open POS
http://localhost:4200

# Window 2: Open customer display
http://localhost:4200/customer-display

# Add items in Window 1, see them update in Window 2 in real-time
```

### Test Search Debounce

```bash
# Open DevTools Network tab
# Type in customer search field
# Notice 300ms delay before API call (not on every keystroke)
```

---

## 📊 File Statistics

```bash
# Count new component files
find frontend/src/app -name "*error-handler*" -o -name "*notification-toasts*"

# Count lines in new services
wc -l frontend/src/app/core/services/error-handler.service.ts
wc -l frontend/src/app/core/services/search.service.ts

# Total documentation lines
wc -l README_NEW_COMPONENTS.md \
     COMPONENT_INTEGRATION_GUIDE.md \
     PAYMENT_FLOW_INTEGRATION.md
```

---

## 🔐 Verification Checklist

```bash
# Verify all services are injectable
grep -r "providedIn: 'root'" frontend/src/app/core/services/

# Verify all components are standalone
grep -r "standalone: true" frontend/src/app/pos/components/

# Verify error interceptor is registered
grep "errorInterceptor" frontend/src/app/app.config.ts

# Verify toasts are in app.component
grep "notification-toasts" frontend/src/app/app.component.ts

# Verify customer display route exists
grep "customer-display" frontend/src/app/app.routes.ts
```

---

## 📚 Documentation Files

| File                               | Purpose                             |
| ---------------------------------- | ----------------------------------- |
| **README_NEW_COMPONENTS.md**       | Executive summary & highlights      |
| **COMPONENT_INTEGRATION_GUIDE.md** | Detailed architecture & integration |
| **PAYMENT_FLOW_INTEGRATION.md**    | Step-by-step payment implementation |
| **QUICK_START_COMPONENTS.md**      | Copy-paste examples                 |
| **IMPLEMENTATION_CHECKLIST.md**    | Detailed status & validation        |
| **SESSION_SUMMARY_FEB_6.md**       | Session overview                    |

---

**Last Updated**: Feb 6, 2026
**Status**: ✅ Production Ready
