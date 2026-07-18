import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaymentResponse, PaymentConfirmation } from '../../models/payment.model';
import { IconComponent as IconComponent } from "../../../shared/components/icon/icon.component";

@Component({
  selector: 'app-payment-confirmation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './payment-confirmation.component.html',
  styleUrls: ['./payment-confirmation.component.css']
})
export class PaymentConfirmationComponent implements OnInit {
  @Input() payment!: PaymentResponse;
  @Input() orderId?: number;
  @Input() receiptUrl?: string;
  @Output() printReceipt = new EventEmitter<void>();
  @Output() downloadReceipt = new EventEmitter<void>();
  @Output() closeConfirmation = new EventEmitter<void>();

  confirmation!: PaymentConfirmation;
  showDetails = false;

  ngOnInit(): void {
    this.buildConfirmation();
  }

  private buildConfirmation(): void {
    this.confirmation = {
      paymentId: this.payment.id,
      cartId: this.payment.cartId,
      orderId: this.orderId || 0,
      totalAmount: this.payment.amount,
      currency: this.payment.currency,
      paymentMethod: this.payment.paymentMethod,
      transactionId: this.payment.transactionId || '',
      referenceNumber: this.payment.referenceNumber,
      confirmedAt: new Date(this.payment.createdAt),
      receiptUrl: this.receiptUrl || '',
      status: this.payment.status
    };
  }

  onPrintReceipt(): void {
    this.printReceipt.emit();
  }

  onDownloadReceipt(): void {
    this.downloadReceipt.emit();
  }

  onClose(): void {
    this.closeConfirmation.emit();
  }

  toggleDetails(): void {
    this.showDetails = !this.showDetails;
  }

  getStatusColor(): string {
    switch (this.payment.status) {
      case 'COMPLETED':
        return 'success';
      case 'FAILED':
        return 'danger';
      case 'PROCESSING':
        return 'warning';
      default:
        return 'info';
    }
  }

  getStatusDisplay(): string {
    const statusMap: { [key: string]: string } = {
      'COMPLETED': 'Payment Completed',
      'FAILED': 'Payment Failed',
      'PROCESSING': 'Payment Processing',
      'PENDING': 'Payment Pending',
      'REFUNDED': 'Payment Refunded'
    };
    return statusMap[this.payment.status] || this.payment.status;
  }

  getLastFourDigits(): string {
    if (this.payment.transactions && this.payment.transactions.length > 0) {
      return this.payment.transactions[0].lastFourDigits || '****';
    }
    return '****';
  }

  getCardBrand(): string {
    if (this.payment.transactions && this.payment.transactions.length > 0) {
      return this.payment.transactions[0].cardBrand || 'Card';
    }
    return 'Card';
  }

  getAuthCode(): string {
    if (this.payment.transactions && this.payment.transactions.length > 0) {
      return this.payment.transactions[0].authCode || 'N/A';
    }
    return 'N/A';
  }

  getTransactionDate(): Date {
    if (this.payment.transactions && this.payment.transactions.length > 0) {
      return new Date(this.payment.transactions[0].transactionDate);
    }
    return new Date(this.payment.createdAt);
  }

  copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      // Show visual feedback (toast, snackbar, etc.)
      console.log('Copied to clipboard:', text);
    });
  }
}
