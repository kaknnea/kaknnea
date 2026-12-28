import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

interface ReceiptLine {
  nameEn: string;
  nameKm: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

interface Receipt {
  businessName: string;
  address: string;
  phone: string;
  currency: string;
  footer: string;
  saleId: number;
  createdAt: string;
  customerName?: string;
  customerPhone?: string;
  lines: ReceiptLine[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  paidAmount: number;
  status: string;
}

@Component({
  selector: 'app-invoice-page',
  imports: [CommonModule],
  template: `
    @if (receipt()) {
      <div class="invoice-container">
        <!-- Receipt Header - Centered -->
        <div class="receipt-header">
          <div class="header-content">
            <div class="business-info">
              <div class="business-name">{{ receipt()?.businessName }}</div>
              <div class="business-details">
                @if (receipt()?.address) {
                  <div class="address">{{ receipt()?.address }}</div>
                }
                @if (receipt()?.phone) {
                  <div class="phone">📞 {{ receipt()?.phone }}</div>
                }
              </div>
            </div>
            <div class="receipt-info">
              <div class="receipt-badge">RECEIPT</div>
              <div class="receipt-number">#{{ receipt()?.saleId }}</div>
            </div>
          </div>
          <!-- Customer Name in Header -->
          @if (receipt()?.customerName) {
            <div class="customer-header">
              <div class="customer-label">Customer:</div>
              <div class="customer-name">{{ receipt()?.customerName }}</div>
              @if (receipt()?.customerPhone) {
                <div class="customer-phone">{{ receipt()?.customerPhone }}</div>
              }
            </div>
          }
        </div>
        <!-- Separator Line -->
        <div class="separator-line"></div>
        <!-- Sale Details -->
        <div class="sale-details">
          <div class="detail-row">
            <span class="label">Date:</span>
            <span class="value">{{ receipt()?.createdAt | date: 'short' }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Status:</span>
            <span
              class="value status"
              [ngClass]="{
                paid: receipt()?.status === 'PAID',
                credit: receipt()?.status === 'CREDIT',
                void: receipt()?.status === 'VOID' || receipt()?.status === 'REFUNDED',
              }"
              >{{ receipt()?.status }}</span
            >
          </div>
        </div>
        <!-- Separator Line -->
        <div class="separator-line"></div>
        <!-- Items Table -->
        <div class="items-section">
          <div class="table-header">
            <span class="item-col">Item</span>
            <span class="qty-col">Qty</span>
            <span class="price-col">Price</span>
            <span class="total-col">Total</span>
          </div>
          <div class="separator-line thin"></div>
          @for (line of receipt()?.lines; track line) {
            <div class="item-row">
              <div class="item-info">
                <div class="item-name">{{ line.nameEn }}</div>
                @if (line.nameKm) {
                  <div class="item-name-kh">{{ line.nameKm }}</div>
                }
              </div>
              <div class="item-qty">{{ line.qty }}</div>
              <div class="item-price">៛ {{ line.unitPrice | number }}</div>
              <div class="item-total">៛ {{ line.lineTotal | number }}</div>
            </div>
          }
        </div>
        <!-- Separator Line -->
        <div class="separator-line"></div>
        <!-- Totals Section -->
        <div class="totals-section">
          @if (receipt()?.subtotal) {
            <div class="total-row">
              <span class="label">Subtotal:</span>
              <span class="value">៛ {{ receipt()?.subtotal | number }}</span>
            </div>
          }
          @if (receipt()?.discountAmount && receipt()?.discountAmount > 0) {
            <div class="total-row">
              <span class="label">Discount:</span>
              <span class="value discount">-៛ {{ receipt()?.discountAmount | number }}</span>
            </div>
          }
          @if (receipt()?.taxAmount && receipt()?.taxAmount > 0) {
            <div class="total-row">
              <span class="label">Tax:</span>
              <span class="value">៛ {{ receipt()?.taxAmount | number }}</span>
            </div>
          }
          <div class="separator-line thin"></div>
          <div class="total-row grand-total">
            <span class="label">TOTAL:</span>
            <span class="value">៛ {{ receipt()?.total | number }}</span>
          </div>
          @if (receipt()?.paidAmount) {
            <div class="total-row">
              <span class="label">Paid:</span>
              <span class="value">៛ {{ receipt()?.paidAmount | number }}</span>
            </div>
          }
          @if (receipt()?.paidAmount && receipt()?.paidAmount - receipt()?.total > 0) {
            <div class="total-row change">
              <span class="label">Change:</span>
              <span class="value">៛ {{ receipt()?.paidAmount - receipt()?.total | number }}</span>
            </div>
          }
        </div>
        <!-- QR Code Section -->
        <div class="qr-section">
          <div class="separator-line thin"></div>
          <div class="qr-content">
            <div class="qr-placeholder">
              <div class="qr-code">QR</div>
              <div class="qr-text">Scan for digital receipt</div>
            </div>
            <div class="branding">
              <div class="branding-text">Powered by</div>
              <div class="brand-name">KAKNNEA SOLUTIONS</div>
            </div>
          </div>
        </div>
        <!-- Footer -->
        <div class="receipt-footer">
          <div class="separator-line thin"></div>
          <div class="footer-content">
            <div class="thank-you-message">Thank you for your business!</div>
            @if (receipt()?.footer) {
              <div class="footer-text">{{ receipt()?.footer }}</div>
            }
          </div>
        </div>
        <!-- Print Actions (hidden in print) -->
        <div class="print-actions">
          <button class="print-btn" (click)="print()">🖨️ Print Receipt</button>
          <button class="back-btn" (click)="goBack()">⬅️ Back to Transactions</button>
        </div>
      </div>
    }

    @if (!receipt()) {
      <div class="loading">Loading receipt...</div>
    }
  `,
  styles: [
    `
      .invoice-container {
        max-width: 400px;
        margin: 0 auto;
        padding: 20px;
        font-family: 'Courier New', monospace;
        background: white;
        border: 1px solid #ddd;
        box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
      }

      /* Receipt Header - Centered Layout */
      .receipt-header {
        text-align: center;
        margin-bottom: 20px;
        border-bottom: 1px dashed #ccc;
        padding-bottom: 15px;
      }

      .header-content {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 10px;
      }

      .business-info {
        text-align: left;
        flex: 1;
      }

      .receipt-info {
        text-align: right;
      }

      .receipt-badge {
        font-size: 16px;
        font-weight: bold;
        color: #2563eb;
        margin-bottom: 5px;
      }

      .receipt-number {
        font-size: 14px;
        font-weight: bold;
        color: #374151;
      }

      /* Customer Header */
      .customer-header {
        background: #f8fafc;
        padding: 8px 12px;
        border-radius: 6px;
        margin-top: 10px;
        border: 1px solid #e2e8f0;
      }

      .customer-label {
        font-size: 10px;
        color: #64748b;
        font-weight: bold;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 2px;
      }

      .customer-name {
        font-size: 14px;
        font-weight: bold;
        color: #1e293b;
        margin-bottom: 2px;
      }

      .customer-phone {
        font-size: 12px;
        color: #64748b;
      }

      .invoice-details {
        margin-bottom: 20px;
      }

      .detail-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 5px;
        font-size: 12px;
      }

      .status.paid {
        color: #22c55e;
        font-weight: bold;
      }
      .status.credit {
        color: #f59e0b;
        font-weight: bold;
      }
      .status.void {
        color: #ef4444;
        font-weight: bold;
      }

      /* Items Section Styling */
      .items-section {
        margin-bottom: 20px;
      }

      .table-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: bold;
        font-size: 12px;
        padding: 8px 0;
        border-bottom: 1px dashed #ccc;
        margin-bottom: 5px;
      }

      .item-col {
        flex: 1;
        text-align: left;
      }

      .qty-col {
        width: 60px;
        text-align: center;
      }

      .price-col {
        width: 70px;
        text-align: right;
      }

      .total-col {
        width: 70px;
        text-align: right;
      }

      .item-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding: 6px 0;
        border-bottom: 1px dotted #ddd;
        min-height: 24px;
      }

      .item-row:last-child {
        border-bottom: none;
      }

      .item-info {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .item-name {
        font-weight: bold;
        font-size: 12px;
        line-height: 1.2;
      }

      .item-name-kh {
        font-size: 10px;
        color: #666;
        font-style: italic;
        line-height: 1.1;
      }

      .item-qty {
        width: 60px;
        text-align: center;
        font-size: 12px;
        font-weight: bold;
      }

      .item-price {
        width: 70px;
        text-align: right;
        font-size: 12px;
      }

      .item-total {
        width: 70px;
        text-align: right;
        font-size: 12px;
        font-weight: bold;
      }

      .separator-line {
        border-top: 1px dashed #ccc;
        margin: 8px 0;
        height: 0;
      }

      .separator-line.thin {
        border-top: 1px dotted #ccc;
        margin: 4px 0;
      }

      .invoice-totals {
        border-top: 1px dashed #ccc;
        padding-top: 10px;
        margin-bottom: 20px;
      }

      .total-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 5px;
        font-size: 12px;
      }

      .total-row.total {
        font-weight: bold;
        font-size: 14px;
        border-top: 1px solid #ccc;
        padding-top: 5px;
        margin-top: 5px;
      }

      .total-row.change {
        color: #22c55e;
      }

      .invoice-footer {
        text-align: center;
        border-top: 1px dashed #ccc;
        padding-top: 15px;
        margin-bottom: 20px;
      }

      .footer-text {
        font-size: 10px;
        color: #666;
        white-space: pre-line;
      }

      .print-actions {
        display: flex;
        gap: 10px;
        justify-content: center;
      }

      .print-btn,
      .back-btn {
        padding: 10px 20px;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        font-size: 14px;
        font-weight: bold;
      }

      .print-btn {
        background: #3b82f6;
        color: white;
      }

      .print-btn:hover {
        background: #2563eb;
      }

      .back-btn {
        background: #6b7280;
        color: white;
      }

      .back-btn:hover {
        background: #4b5563;
      }

      .loading {
        text-align: center;
        padding: 50px;
        font-size: 16px;
        color: #666;
      }

      /* QR Code Section */
      .qr-section {
        margin-top: 15px;
      }

      .qr-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 0;
      }

      .qr-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
      }

      .qr-code {
        width: 60px;
        height: 60px;
        border: 2px solid #e2e8f0;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        font-weight: bold;
        color: #64748b;
        background: #f8fafc;
      }

      .qr-text {
        font-size: 9px;
        color: #64748b;
        text-align: center;
      }

      .branding {
        text-align: right;
      }

      .branding-text {
        font-size: 8px;
        color: #94a3b8;
        margin-bottom: 2px;
      }

      .brand-name {
        font-size: 10px;
        font-weight: bold;
        color: #2563eb;
        letter-spacing: 1px;
      }

      /* Enhanced Footer */
      .receipt-footer {
        margin-top: 15px;
      }

      .footer-content {
        text-align: center;
      }

      .thank-you-message {
        font-size: 14px;
        font-weight: bold;
        color: #059669;
        margin-bottom: 8px;
      }

      .footer-text {
        font-size: 9px;
        color: #64748b;
        line-height: 1.4;
        white-space: pre-line;
      }

      @media print {
        /* Hide everything except the receipt */
        body * {
          visibility: hidden;
        }

        /* Show only the invoice container and its contents */
        .invoice-container,
        .invoice-container * {
          visibility: visible;
        }

        /* Reset body for printing */
        body {
          margin: 0 !important;
          padding: 0 !important;
          background: white !important;
        }

        /* Hide any navigation, sidebars, headers, footers globally */
        nav,
        aside,
        header,
        footer,
        .sidebar,
        .navbar,
        .navigation,
        .menu,
        .header,
        .footer,
        .nav,
        .side-panel,
        .drawer {
          display: none !important;
        }

        /* Hide any modal overlays or dialogs */
        .modal,
        .overlay,
        .dialog,
        .popup {
          display: none !important;
        }

        /* Hide buttons and actions */
        .print-actions,
        button,
        .btn,
        .button,
        input,
        select,
        textarea {
          display: none !important;
        }

        /* Ensure receipt takes full width for printing */
        .invoice-container {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 80mm !important; /* Standard thermal receipt width */
          max-width: none !important;
          margin: 0 !important;
          padding: 5px !important;
          box-shadow: none !important;
          border: none !important;
          background: white !important;
          font-size: 11px !important;
          font-family: 'Courier New', monospace !important;
        }

        /* Optimize receipt layout for printing */
        /* Print styles for centered header */
        .receipt-header {
          text-align: center !important;
          margin-bottom: 12px !important;
          border-bottom: 1px dashed #ccc !important;
          padding-bottom: 10px !important;
        }

        .header-content {
          display: flex !important;
          justify-content: space-between !important;
          align-items: flex-start !important;
          margin-bottom: 8px !important;
        }

        .business-info {
          text-align: left !important;
          flex: 1 !important;
        }

        .receipt-info {
          text-align: right !important;
        }

        .receipt-badge {
          font-size: 12px !important;
          font-weight: bold !important;
          color: #2563eb !important;
          margin-bottom: 3px !important;
        }

        .receipt-number {
          font-size: 11px !important;
          font-weight: bold !important;
          color: #374151 !important;
        }

        /* Print styles for customer header */
        .customer-header {
          background: #f8fafc !important;
          padding: 6px 8px !important;
          border-radius: 4px !important;
          margin-top: 8px !important;
          border: 1px solid #e2e8f0 !important;
        }

        .customer-label {
          font-size: 8px !important;
          color: #64748b !important;
          font-weight: bold !important;
          text-transform: uppercase !important;
          letter-spacing: 0.5px !important;
          margin-bottom: 1px !important;
        }

        .customer-name {
          font-size: 11px !important;
          font-weight: bold !important;
          color: #1e293b !important;
          margin-bottom: 1px !important;
        }

        .customer-phone {
          font-size: 9px !important;
          color: #64748b !important;
        }

        .invoice-details {
          margin-bottom: 15px !important;
        }

        .detail-row {
          display: flex !important;
          justify-content: space-between !important;
          margin-bottom: 3px !important;
          font-size: 10px !important;
        }

        .items-table {
          width: 100% !important;
          border-collapse: collapse !important;
          margin-bottom: 15px !important;
          font-size: 10px !important;
        }

        .items-table th,
        .items-table td {
          padding: 3px 0 !important;
          text-align: left !important;
          border-bottom: 1px solid #eee !important;
        }

        .item-name {
          width: 50% !important;
        }

        .item-en {
          font-weight: bold !important;
        }

        .item-km {
          font-size: 9px !important;
          color: #666 !important;
        }

        .qty {
          text-align: center !important;
          width: 15% !important;
        }

        .price,
        .total {
          text-align: right !important;
          width: 17.5% !important;
        }

        /* Print styles for new item table layout */
        .items-section {
          margin-bottom: 15px !important;
        }

        .table-header {
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
          font-weight: bold !important;
          font-size: 10px !important;
          padding: 5px 0 !important;
          border-bottom: 1px dashed #ccc !important;
          margin-bottom: 3px !important;
        }

        .item-col {
          flex: 1 !important;
          text-align: left !important;
        }

        .qty-col {
          width: 50px !important;
          text-align: center !important;
        }

        .price-col {
          width: 60px !important;
          text-align: right !important;
        }

        .total-col {
          width: 60px !important;
          text-align: right !important;
        }

        .item-row {
          display: flex !important;
          justify-content: space-between !important;
          align-items: flex-start !important;
          padding: 4px 0 !important;
          border-bottom: 1px dotted #ddd !important;
          min-height: 20px !important;
        }

        .item-row:last-child {
          border-bottom: none !important;
        }

        .item-info {
          flex: 1 !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 1px !important;
        }

        .item-name {
          font-weight: bold !important;
          font-size: 10px !important;
          line-height: 1.2 !important;
        }

        .item-name-kh {
          font-size: 9px !important;
          color: #666 !important;
          font-style: italic !important;
          line-height: 1.1 !important;
        }

        .item-qty {
          width: 50px !important;
          text-align: center !important;
          font-size: 10px !important;
          font-weight: bold !important;
        }

        .item-price {
          width: 60px !important;
          text-align: right !important;
          font-size: 10px !important;
        }

        .item-total {
          width: 60px !important;
          text-align: right !important;
          font-size: 10px !important;
          font-weight: bold !important;
        }

        .separator-line {
          border-top: 1px dashed #ccc !important;
          margin: 6px 0 !important;
          height: 0 !important;
        }

        .separator-line.thin {
          border-top: 1px dotted #ccc !important;
          margin: 3px 0 !important;
        }

        .invoice-totals {
          border-top: 1px dashed #ccc !important;
          padding-top: 8px !important;
          margin-bottom: 15px !important;
        }

        .total-row {
          display: flex !important;
          justify-content: space-between !important;
          margin-bottom: 3px !important;
          font-size: 10px !important;
        }

        .total-row.total {
          font-weight: bold !important;
          font-size: 12px !important;
          border-top: 1px solid #ccc !important;
          padding-top: 3px !important;
          margin-top: 3px !important;
        }

        /* Print styles for QR section */
        .qr-section {
          margin-top: 12px !important;
        }

        .qr-content {
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
          padding: 8px 0 !important;
        }

        .qr-placeholder {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          gap: 3px !important;
        }

        .qr-code {
          width: 50px !important;
          height: 50px !important;
          border: 1px solid #e2e8f0 !important;
          border-radius: 4px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          font-size: 14px !important;
          font-weight: bold !important;
          color: #64748b !important;
          background: #f8fafc !important;
        }

        .qr-text {
          font-size: 7px !important;
          color: #64748b !important;
          text-align: center !important;
        }

        .branding {
          text-align: right !important;
        }

        .branding-text {
          font-size: 6px !important;
          color: #94a3b8 !important;
          margin-bottom: 1px !important;
        }

        .brand-name {
          font-size: 8px !important;
          font-weight: bold !important;
          color: #2563eb !important;
          letter-spacing: 0.5px !important;
        }

        /* Print styles for enhanced footer */
        .receipt-footer {
          margin-top: 12px !important;
        }

        .footer-content {
          text-align: center !important;
        }

        .thank-you-message {
          font-size: 11px !important;
          font-weight: bold !important;
          color: #059669 !important;
          margin-bottom: 6px !important;
        }

        .footer-text {
          font-size: 7px !important;
          color: #64748b !important;
          line-height: 1.3 !important;
          white-space: pre-line !important;
        }

        /* Force page breaks and layout */
        @page {
          size: auto;
          margin: 0;
        }

        /* Ensure no page breaks within receipt */
        .invoice-container {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }

        /* Hide any remaining Angular router outlet content */
        router-outlet,
        router-outlet + * {
          display: none !important;
        }

        /* Hide any remaining app-level components */
        app-notification-toasts,
        app-loading-spinner,
        .notification,
        .toast {
          display: none !important;
        }
      }
    `,
  ],
})
export class InvoicePageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  receipt = signal<Receipt | null>(null);

  ngOnInit() {
    const id = this.route.snapshot.params['id'];
    if (id) {
      this.loadReceipt(+id);
    }
  }

  loadReceipt(saleId: number) {
    this.api.get<Receipt>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: receipt => this.receipt.set(receipt),
      error: error => console.error('Error loading receipt:', error),
    });
  }

  print() {
    // Add print-specific class to body for additional styling control
    document.body.classList.add('printing-receipt');

    // Small delay to ensure styles are applied
    setTimeout(() => {
      window.print();

      // Remove the class after printing
      setTimeout(() => {
        document.body.classList.remove('printing-receipt');
      }, 100);
    }, 50);
  }

  goBack() {
    window.history.back();
  }
}
