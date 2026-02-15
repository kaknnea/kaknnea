/\*\*

- PAYMENT FLOW INTEGRATION EXAMPLE
-
- This file demonstrates how to integrate the receipt preview modal
- and payment coordination service into the existing payment modal.
-
- Key Integration Points:
- 1.  Import receipt preview component
- 2.  Add receipt preview modal to template
- 3.  Inject PaymentCoordinationService
- 4.  Wire payment button to initiate preview
- 5.  Handle confirmation/cancellation
      \*/

// ============================================================================
// STEP 1: Update payment-modal.component.ts imports
// ============================================================================

// ADD THESE IMPORTS:
import { ReceiptPreviewModalComponent } from './receipt-preview-modal.component';
import { PaymentCoordinationService } from '../services/payment-coordination.service';
import { ErrorHandlerService } from '../../core/services/error-handler.service';
import { signal } from '@angular/core';

// In @Component imports array, add:
// imports: [
// ...,
// ReceiptPreviewModalComponent,
// // ...
// ]

// ============================================================================
// STEP 2: Add to component class
// ============================================================================

export class PaymentModalComponentExample {
showReceiptPreview = signal(false);
processingPayment = signal(false);
currentSale: any = null;

constructor(
private paymentCoord: PaymentCoordinationService,
private errorHandler: ErrorHandlerService,
private api: ApiService // or your API service
) {}

/\*\*

- Called when user clicks "Confirm Payment" button
  \*/
  initiatePaymentFlow(): void {
  // Validate payment state
  if (this.remaining > 0) {
  this.errorHandler.addError('Incomplete Payment', 'Please collect the full amount before proceeding');
  return;
  }


    // Build payment request
    const paymentRequest = {
      saleId: this.currentSaleId,
      amount: this.total,
      subtotal: this.subtotal,
      tax: this.tax,
      discount: this.discount,
      paymentMethods: {
        cash: this.payments.find(p => p.method === 'CASH')?.amount || 0,
        card: this.payments.find(p => p.method === 'CARD')?.amount || 0,
        khqr: this.payments.find(p => p.method === 'KHQR')?.amount || 0
      },
      customerName: this.customer?.name,
      notes: this.notes
    };

    // Initiate payment (opens receipt preview)
    this.paymentCoord.initiatePayment(paymentRequest);

}

/\*\*

- Called by receipt preview modal when user confirms
  \*/
  onReceiptConfirmed(sale: any): void {
  this.currentSale = sale;
  this.processingPayment.set(true);


    // Process the actual payment
    this.api.post('/api/sales', {
      ...sale,
      payment: {
        method: this.selectedMethod,
        amount: this.total,
        change: this.changeDue,
        timestamp: new Date()
      }
    }).subscribe({
      next: (response) => {
        this.processingPayment.set(false);
        this.errorHandler.addSuccess('Payment Processed', `Transaction ID: ${response.id}`);

        // Close modals and reset
        this.paymentCoord.receiptPreviewOpen.set(false);
        this.close.emit();

        // Trigger any post-payment actions
        this.onPaymentSuccess.emit(response);
      },
      error: (error) => {
        this.processingPayment.set(false);
        // Error is automatically handled by error interceptor
        // But you can add custom recovery here
        this.errorHandler.addError(
          'Payment Failed',
          'Transaction could not be completed. Please try again.'
        );
      }
    });

}

/\*\*

- Called by receipt preview modal when user cancels
  \*/
  onReceiptCancelled(): void {
  this.paymentCoord.cancelPayment();
  this.errorHandler.addWarning('Payment Cancelled', 'Please review and try again');
  }
  }

// ============================================================================
// STEP 3: Update payment-modal.component.ts template
// ============================================================================

// ADD RECEIPT PREVIEW MODAL TO TEMPLATE:
//
// <pos-payment-modal ...>
// <!-- Existing payment modal content -->
//  
// <!-- ADD THIS BEFORE CLOSING pos-payment-modal -->
// <app-receipt-preview-modal
// [isOpen]="paymentCoord.receiptPreviewOpen()"
// [sale]="currentSale"
// (confirmed)="onReceiptConfirmed($event)"
// (closed)="onReceiptCancelled()">
// </app-receipt-preview-modal>
// </pos-payment-modal>

// ============================================================================
// STEP 4: Wire the confirm button
// ============================================================================

// REPLACE THE "Review Payment" BUTTON WITH:
//
// <button
// class="pos-button w-full"
// [disabled]="remaining > 0 || processingPayment()"
// (click)="initiatePaymentFlow()">
// {{ processingPayment() ? '⏳ Processing...' : '✓ Confirm & Review Receipt' }}
// </button>

// ============================================================================
// STEP 5: Alternative - Handle payment confirmation manually
// ============================================================================

// If you need custom behavior, subscribe to the confirmation stream:

ngOnInit(): void {
this.paymentCoord.getPaymentConfirmed().subscribe(confirmedRequest => {
// Handle payment confirmation
this.onPaymentConfirmed(confirmedRequest);
});

this.paymentCoord.getPaymentCancelled().subscribe(() => {
// Handle cancellation
this.errorHandler.addInfo('Payment Cancelled', 'Ready for new transaction');
});
}

// ============================================================================
// STEP 6: Integrate with customer display
// ============================================================================

// Import CustomerDisplayService to send receipt to secondary monitor:
import { CustomerDisplayService } from '../services/customer-display.service';

// In constructor:
constructor(
private customerDisplay: CustomerDisplayService,
// ... other deps
) {}

// After successful payment:
onPaymentSuccess(response: any): void {
// Send receipt to customer display
this.customerDisplay.updateDisplay({
cartItems: [],
totalBeforeTax: 0,
tax: 0,
discount: 0,
total: 0,
customerName: '',
lastUpdate: new Date(),
receiptId: response.id,
transactionComplete: true
});

this.errorHandler.addSuccess('Receipt sent to display', response.id);
}

// ============================================================================
// COMPLETE PAYMENT FLOW DIAGRAM
// ============================================================================

/\*
User Flow:

1. User clicks "Confirm & Review Receipt"
   ↓
2. initiatePaymentFlow() validates payment
   ↓
3. paymentCoord.initiatePayment() opens receipt preview
   ↓
4. User reviews receipt in modal
   ↓
   5a. User clicks "Confirm & Process" 5b. User clicks "Cancel"
   ↓ ↓
   onReceiptConfirmed() onReceiptCancelled()
   ↓ ↓
   api.post('/api/sales') paymentCoord.cancelPayment()
   ↓ ↓
   Success: Close modal, Show warning toast
   Send to customer display, Return to payment entry
   Show success toast No API call made
   ↓
   payment-modal closes
   POS page resets for next transaction

Error Handling:

- Network error: Error interceptor catches → ErrorHandlerService displays
- 422 Validation error: Shows field-specific errors
- 500 Server error: Shows "Server error, please try again"
- User dismisses error → Can retry or cancel
  \*/

// ============================================================================
// TESTING CHECKLIST
// ============================================================================

/\*

1. Basic Payment Flow
   [ ] Click items to add to cart
   [ ] Click "Confirm & Review Receipt"
   [ ] Receipt preview appears
   [ ] Review receipt data is correct
   [ ] Click "Confirm & Process"
   [ ] Payment processes successfully
   [ ] Success toast appears
   [ ] Modal closes and POS resets

2. Payment Cancellation
   [ ] Click "Confirm & Review Receipt"
   [ ] Receipt preview appears
   [ ] Click "Cancel"
   [ ] Receipt closes, stays in payment entry
   [ ] Warning toast appears

3. Error Scenarios
   [ ] Network error during payment
   [ ] Invalid payment amount
   [ ] Customer email validation error
   [ ] Server error response

4. Customer Display
   [ ] Open /customer-display on secondary monitor
   [ ] Add items to cart on POS
   [ ] Cart updates on customer display in real-time
   [ ] After successful payment, display clears
   [ ] Receipt ID sent to display

5. Cross-browser Testing
   [ ] Multiple POS tabs open
   [ ] Customer display in separate window
   [ ] Cart syncs across tabs
   [ ] Errors display on all tabs

6. Accessibility
   [ ] Modal keyboard navigation
   [ ] Error messages announced
   [ ] Button labels clear
   [ ] Contrast ratios adequate
   \*/
