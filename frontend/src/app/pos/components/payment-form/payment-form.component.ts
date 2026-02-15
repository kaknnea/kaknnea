import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PaymentService } from '../../services/payment.service';
import {
  PaymentMethod,
  ProcessPaymentRequest,
  PaymentResponse,
  CardDetails
} from '../../models/payment.model';

@Component({
  selector: 'app-payment-form',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './payment-form.component.html',
  styleUrls: ['./payment-form.component.css']
})
export class PaymentFormComponent implements OnInit, OnDestroy {
  @Input() paymentId!: number;
  @Input() totalAmount!: number;
  @Input() paymentMethod: PaymentMethod = PaymentMethod.CREDIT_CARD;
  @Output() paymentProcessed = new EventEmitter<PaymentResponse>();
  @Output() paymentCancelled = new EventEmitter<void>();

  paymentForm!: FormGroup;
  isProcessing = false;
  isLoading = false;
  errorMessage: string | null = null;
  successMessage: string | null = null;
  cardBrand = '';

  paymentMethods = Object.values(PaymentMethod);
  PaymentMethod = PaymentMethod;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private paymentService: PaymentService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.setupFormValueChanges();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeForm(): void {
    this.paymentForm = this.fb.group({
      paymentMethod: [this.paymentMethod, Validators.required],
      cardNumber: ['', [Validators.required, Validators.minLength(13), Validators.maxLength(19)]],
      cardholderName: ['', [Validators.required, Validators.minLength(3)]],
      expiryMonth: ['', [Validators.required, Validators.min(1), Validators.max(12)]],
      expiryYear: ['', [Validators.required]],
      cvv: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(4)]],
      billingZipCode: ['', Validators.required],
      notes: ['']
    });
  }

  private setupFormValueChanges(): void {
    this.paymentForm.get('cardNumber')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value: string) => {
        if (value) {
          this.cardBrand = this.paymentService.detectCardBrand(value);
          const formatted = this.paymentService.formatCardNumber(value);
          this.paymentForm.patchValue({ cardNumber: formatted }, { emitEvent: false });
        }
      });

    this.paymentForm.get('cvv')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value: string) => {
        // Remove non-numeric characters
        if (value && !/^\d*$/.test(value)) {
          const cleaned = value.replace(/\D/g, '');
          this.paymentForm.patchValue({ cvv: cleaned }, { emitEvent: false });
        }
      });

    this.paymentForm.get('cardNumber')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value: string) => {
        // Remove non-numeric characters
        if (value && !/^\d*\s*$/.test(value)) {
          const cleaned = value.replace(/\D/g, '');
          this.paymentForm.patchValue({ cardNumber: cleaned }, { emitEvent: false });
        }
      });
  }

  validateForm(): boolean {
    if (!this.paymentForm.valid) {
      this.errorMessage = 'Please fill in all required fields correctly';
      return false;
    }

    const cardNumber = this.paymentForm.get('cardNumber')?.value.replace(/\D/g, '');
    if (!this.paymentService.validateCardNumber(cardNumber)) {
      this.errorMessage = 'Invalid card number';
      return false;
    }

    const expiryMonth = parseInt(this.paymentForm.get('expiryMonth')?.value, 10);
    const expiryYear = parseInt(this.paymentForm.get('expiryYear')?.value, 10);

    if (!this.isValidExpiry(expiryMonth, expiryYear)) {
      this.errorMessage = 'Card has expired or invalid expiry date';
      return false;
    }

    return true;
  }

  private isValidExpiry(month: number, year: number): boolean {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (year < currentYear) {
      return false;
    }

    if (year === currentYear && month < currentMonth) {
      return false;
    }

    return true;
  }

  onSubmit(): void {
    this.errorMessage = null;
    this.successMessage = null;

    if (!this.validateForm()) {
      return;
    }

    this.isProcessing = true;

    const cardDetails = this.paymentForm.value as CardDetails;
    const cardToken = cardDetails.cardNumber.replace(/\D/g, '');

    const request: ProcessPaymentRequest = {
      paymentId: this.paymentId,
      cardToken: cardToken,
      billingZipCode: cardDetails.billingZipCode,
      notes: cardDetails.notes
    };

    this.paymentService.processPayment(this.paymentId, request)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: PaymentResponse) => {
          this.isProcessing = false;
          this.successMessage = `Payment of $${this.totalAmount} processed successfully!`;
          setTimeout(() => {
            this.paymentProcessed.emit(response);
          }, 1500);
        },
        error: (error) => {
          this.isProcessing = false;
          this.errorMessage = error.message || 'Payment processing failed. Please try again.';
          console.error('Payment processing error:', error);
        }
      });
  }

  onCancel(): void {
    this.paymentForm.reset();
    this.errorMessage = null;
    this.successMessage = null;
    this.paymentCancelled.emit();
  }

  getMaskedCardNumber(): string {
    const cardNumber = this.paymentForm.get('cardNumber')?.value;
    if (cardNumber) {
      return this.paymentService.maskCardNumber(cardNumber);
    }
    return '';
  }

  getExpiryYears(): number[] {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = 0; i < 20; i++) {
      years.push(currentYear + i);
    }
    return years;
  }

  getMonths(): number[] {
    return Array.from({ length: 12 }, (_, i) => i + 1);
  }

  isFormValid(): boolean {
    return this.paymentForm.valid && !this.isProcessing;
  }

  getCardNumberError(): string {
    const control = this.paymentForm.get('cardNumber');
    if (control?.hasError('required')) {
      return 'Card number is required';
    }
    if (control?.hasError('minlength') || control?.hasError('maxlength')) {
      return 'Card number must be between 13-19 digits';
    }
    return '';
  }

  getCardholderNameError(): string {
    const control = this.paymentForm.get('cardholderName');
    if (control?.hasError('required')) {
      return 'Cardholder name is required';
    }
    if (control?.hasError('minlength')) {
      return 'Name must be at least 3 characters';
    }
    return '';
  }

  getCvvError(): string {
    const control = this.paymentForm.get('cvv');
    if (control?.hasError('required')) {
      return 'CVV is required';
    }
    if (control?.hasError('minlength') || control?.hasError('maxlength')) {
      return 'CVV must be 3-4 digits';
    }
    return '';
  }

  formatPaymentMethodName(method: string): string {
    return method.replace(/_/g, ' ');
  }
}
