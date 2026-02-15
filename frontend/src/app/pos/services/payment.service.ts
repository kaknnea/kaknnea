import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  PaymentModel,
  CreatePaymentRequest,
  ProcessPaymentRequest,
  RefundPaymentRequest,
  PaymentResponse,
  TransactionResponse,
  PaymentStatusResponse
} from '../models/payment.model';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private apiUrl = `${environment.apiUrl}/payments`;

  constructor(private http: HttpClient) {}

  /**
   * Create a new payment for a cart
   */
  createPayment(request: CreatePaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(`${this.apiUrl}`, request)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to create payment';
          console.error('Error creating payment:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Get payment by ID
   */
  getPayment(paymentId: number): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(`${this.apiUrl}/${paymentId}`)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to fetch payment';
          console.error('Error fetching payment:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Get payment by cart ID
   */
  getPaymentByCart(cartId: number): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(`${this.apiUrl}/cart/${cartId}`)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to fetch payment';
          console.error('Error fetching payment by cart:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Get payment status
   */
  getPaymentStatus(paymentId: number): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(`${this.apiUrl}/${paymentId}/status`)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to fetch payment status';
          console.error('Error fetching payment status:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Process payment (authorize and capture)
   */
  processPayment(paymentId: number, request: ProcessPaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(
      `${this.apiUrl}/${paymentId}/process`,
      request
    ).pipe(
      catchError((error: HttpErrorResponse) => {
        const errorMsg = error.error?.message || error.message || 'Failed to process payment';
        console.error('Error processing payment:', errorMsg);
        return throwError(() => new Error(errorMsg));
      })
    );
  }

  /**
   * Refund payment
   */
  refundPayment(paymentId: number, request: RefundPaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(
      `${this.apiUrl}/${paymentId}/refund`,
      request
    ).pipe(
      catchError((error: HttpErrorResponse) => {
        const errorMsg = error.error?.message || error.message || 'Failed to refund payment';
        console.error('Error refunding payment:', errorMsg);
        return throwError(() => new Error(errorMsg));
      })
    );
  }

  /**
   * Get customer payments
   */
  getCustomerPayments(customerId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/customer/${customerId}`)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to fetch customer payments';
          console.error('Error fetching customer payments:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Get daily payments
   */
  getDailyPayments(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/daily`)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          const errorMsg = error.error?.message || error.message || 'Failed to fetch daily payments';
          console.error('Error fetching daily payments:', errorMsg);
          return throwError(() => new Error(errorMsg));
        })
      );
  }

  /**
   * Validate card number (Luhn algorithm)
   */
  validateCardNumber(cardNumber: string): boolean {
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) {
      return false;
    }

    let sum = 0;
    let isEven = false;

    for (let i = digits.length - 1; i >= 0; i--) {
      let digit = parseInt(digits[i], 10);

      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }

      sum += digit;
      isEven = !isEven;
    }

    return sum % 10 === 0;
  }

  /**
   * Detect card brand
   */
  detectCardBrand(cardNumber: string): string {
    const number = cardNumber.replace(/\D/g, '');

    if (/^4[0-9]{12}(?:[0-9]{3})?$/.test(number)) {
      return 'Visa';
    } else if (/^5[1-5][0-9]{14}$/.test(number)) {
      return 'Mastercard';
    } else if (/^3[47][0-9]{13}$/.test(number)) {
      return 'AmEx';
    } else if (/^6(?:011|5[0-9]{2})[0-9]{12}$/.test(number)) {
      return 'Discover';
    }

    return 'Unknown';
  }

  /**
   * Format card number
   */
  formatCardNumber(cardNumber: string): string {
    return cardNumber.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim();
  }

  /**
   * Mask card number
   */
  maskCardNumber(cardNumber: string): string {
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 4) {
      return cardNumber;
    }
    return '**** **** **** ' + digits.substring(digits.length - 4);
  }
}
