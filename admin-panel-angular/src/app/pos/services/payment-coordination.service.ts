import { Injectable, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';

export interface PaymentRequest {
  saleId?: string;
  amount: number;
  subtotal: number;
  tax: number;
  discount: number;
  paymentMethods: {
    cash?: number;
    card?: number;
    khqr?: number;
  };
  customerName?: string;
  notes?: string;
}

export interface PaymentResult {
  success: boolean;
  transactionId?: string;
  message: string;
  error?: string;
}

/**
 * Payment Coordination Service
 * 
 * Orchestrates payment flow including:
 * - Receipt preview before final confirmation
 * - Payment processing
 * - Error recovery
 * 
 * Usage: Inject into payment modal and coordinate with receipt preview modal
 */
@Injectable({
  providedIn: 'root'
})
export class PaymentCoordinationService {
  private paymentRequest$ = new Subject<PaymentRequest>();
  private paymentConfirmed$ = new Subject<PaymentRequest>();
  private paymentCancelled$ = new Subject<void>();
  
  isProcessing = signal(false);
  receiptPreviewOpen = signal(false);
  
  constructor() {}

  /**
   * Initiate payment with receipt preview
   */
  initiatePayment(request: PaymentRequest): void {
    this.paymentRequest$.next(request);
    this.receiptPreviewOpen.set(true);
  }

  /**
   * Confirm payment after receipt review
   */
  confirmPayment(request: PaymentRequest): Observable<PaymentRequest> {
    this.receiptPreviewOpen.set(false);
    this.paymentConfirmed$.next(request);
    return this.paymentConfirmed$.asObservable();
  }

  /**
   * Cancel payment and close receipt preview
   */
  cancelPayment(): void {
    this.receiptPreviewOpen.set(false);
    this.paymentCancelled$.next();
  }

  /**
   * Observable streams for components to subscribe
   */
  getPaymentRequest(): Observable<PaymentRequest> {
    return this.paymentRequest$.asObservable();
  }

  getPaymentConfirmed(): Observable<PaymentRequest> {
    return this.paymentConfirmed$.asObservable();
  }

  getPaymentCancelled(): Observable<void> {
    return this.paymentCancelled$.asObservable();
  }
}
