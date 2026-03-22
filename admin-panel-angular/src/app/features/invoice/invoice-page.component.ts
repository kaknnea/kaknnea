import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { SettingsDataService } from '../settings/settings-data.service';

interface ReceiptLine {
  saleLineId?: number;
  nameEn: string;
  nameKm: string;
  qty: number;
  unitSymbol?: string;
  unitPrice: number;
  lineTotal: number;
  refundedQty?: number;
}

interface ReceiptPayment {
  method: string;
  amount: number;
}

interface Receipt {
  businessName: string;
  address: string;
  phone: string;
  currency: string;
  footer: string;
  saleId: number;
  shiftId?: number;
  storeId?: number;
  cashierName?: string;
  storeName?: string;
  createdAt: string;
  customerName?: string;
  customerPhone?: string;
  orderMode?: string;
  deliveryRecipientName?: string;
  deliveryPhone?: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  deliveryNote?: string;
  lines: ReceiptLine[];
  payments?: ReceiptPayment[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  paidAmount: number;
  changeAmount?: number;
  refundedAmount?: number;
  status: string;
  qrImageData?: string;
}

@Component({
  selector: 'app-invoice-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="invoice-container" [class.invoice-thermal]="thermal()" *ngIf="receipt()">
      <div class="receipt-header">
        <div class="header-content">
          <div class="business-info">
            <div class="header-kicker">KAKNNEA POS</div>
            <div class="business-name">{{ receipt()?.businessName }}</div>
            <div class="business-details">
              <div *ngIf="receipt()?.address" class="address">{{ receipt()?.address }}</div>
              <div *ngIf="receipt()?.phone" class="phone">{{ receipt()?.phone }}</div>
            </div>
          </div>

          <div class="receipt-info">
            <div class="receipt-badge">Receipt</div>
            <div class="receipt-number">#{{ receipt()?.saleId }}</div>
            <div class="receipt-status-chip" [ngClass]="{
              'status-paid': receipt()?.status === 'PAID',
              'status-credit': receipt()?.status === 'CREDIT',
              'status-refund': receipt()?.status === 'REFUNDED' || receipt()?.status === 'PARTIALLY_REFUNDED',
              'status-void': receipt()?.status === 'VOID'
            }">{{ receipt()?.status }}</div>
          </div>
        </div>

        <!-- Customer Name in Header -->
        <div class="customer-header" *ngIf="receipt()?.customerName">
          <div class="customer-label">Customer:</div>
          <div class="customer-name">{{ receipt()?.customerName }}</div>
          <div class="customer-phone" *ngIf="receipt()?.customerPhone">{{ receipt()?.customerPhone }}</div>
        </div>

        <!-- Delivery Info (shown only in DELIVERY mode) -->
        <div class="delivery-header" *ngIf="receipt()?.orderMode === 'DELIVERY' && hasDeliveryInfo()">
          <div class="delivery-header-title">
            <span class="delivery-mode-badge">🚚 DELIVERY</span>
          </div>
          <div class="delivery-row" *ngIf="receipt()?.deliveryRecipientName">
            <span class="delivery-label">Recipient:</span>
            <span class="delivery-value">{{ receipt()?.deliveryRecipientName }}</span>
          </div>
          <div class="delivery-row" *ngIf="receipt()?.deliveryPhone">
            <span class="delivery-label">Phone:</span>
            <span class="delivery-value">{{ receipt()?.deliveryPhone }}</span>
          </div>
          <div class="delivery-row" *ngIf="receipt()?.deliveryAddress">
            <span class="delivery-label">Address:</span>
            <span class="delivery-value">{{ receipt()?.deliveryAddress }}</span>
          </div>
          <div class="delivery-row" *ngIf="receipt()?.deliveryLandmark">
            <span class="delivery-label">Landmark:</span>
            <span class="delivery-value">{{ receipt()?.deliveryLandmark }}</span>
          </div>
          <div class="delivery-row" *ngIf="receipt()?.deliveryNote">
            <span class="delivery-label">Note:</span>
            <span class="delivery-value delivery-note">{{ receipt()?.deliveryNote }}</span>
          </div>
        </div>
      </div>

      <!-- Separator Line -->
      <div class="separator-line"></div>

      <!-- Sale Details -->
      <div class="sale-details">
        <div class="detail-row">
          <span class="label">Date:</span>
          <span class="value">{{ receipt()?.createdAt | date:'short' }}</span>
        </div>
        <div class="detail-row" *ngIf="receipt()?.cashierName">
          <span class="label">Cashier:</span>
          <span class="value">{{ receipt()?.cashierName }}</span>
        </div>
        <div class="detail-row" *ngIf="receipt()?.shiftId">
          <span class="label">Shift:</span>
          <span class="value">#{{ receipt()?.shiftId }}</span>
        </div>
        <div class="detail-row" *ngIf="receipt()?.storeName">
          <span class="label">Store:</span>
          <span class="value">{{ receipt()?.storeName }}</span>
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

        <div class="item-row" *ngFor="let line of receipt()?.lines">
          <div class="item-info">
            <div class="item-name" *ngIf="line.nameKm">{{ line.nameKm }}</div>
            <div class="item-name item-name-en" *ngIf="line.nameEn">{{ line.nameEn }}</div>
            <div class="item-refund-note" *ngIf="line.refundedQty && line.refundedQty > 0">
              Refunded qty: {{ line.refundedQty | number:'1.0-2' }}
            </div>
          </div>
          <div class="item-qty">{{ line.qty | number:'1.0-2' }}<span *ngIf="line.unitSymbol" class="item-unit"> {{ line.unitSymbol }}</span></div>
          <div class="item-price">៛ {{ line.unitPrice | number }}</div>
          <div class="item-total">៛ {{ line.lineTotal | number }}</div>
        </div>
      </div>

      <!-- Separator Line -->
      <div class="separator-line"></div>

      <!-- Totals Section -->
      <div class="totals-section">
        <div class="total-row" *ngIf="receipt()?.subtotal">
          <span class="label">Subtotal:</span>
          <span class="value">៛ {{ receipt()?.subtotal | number }}</span>
        </div>
        <div class="total-row" *ngIf="receipt()?.discountAmount && receipt()?.discountAmount > 0">
          <span class="label">Discount:</span>
          <span class="value discount">-៛ {{ receipt()?.discountAmount | number }}</span>
        </div>
        <div class="total-row" *ngIf="receipt()?.taxAmount && receipt()?.taxAmount > 0">
          <span class="label">Tax:</span>
          <span class="value">៛ {{ receipt()?.taxAmount | number }}</span>
        </div>
        <div class="separator-line thin"></div>
        <div class="total-row grand-total">
          <span class="label">TOTAL:</span>
          <span class="value">៛ {{ receipt()?.total | number }}</span>
        </div>
        <div class="total-row usd-equiv" *ngIf="receipt()?.total">
          <span class="label usd-equiv-label">≈ USD</span>
          <span class="value usd-equiv-value">$ {{ toUsd(receipt()!.total) }}</span>
        </div>
        <div class="total-row" *ngIf="receipt()?.paidAmount">
          <span class="label">Paid:</span>
          <span class="value">៛ {{ receipt()?.paidAmount | number }}</span>
        </div>
        <div class="total-row change" *ngIf="receipt()?.changeAmount && receipt()!.changeAmount! > 0">
          <span class="label">Change:</span>
          <span class="value">៛ {{ receipt()?.changeAmount | number }}</span>
        </div>
        <div class="total-row refund" *ngIf="receipt()?.refundedAmount && receipt()!.refundedAmount! > 0">
          <span class="label">Refunded:</span>
          <span class="value">៛ {{ receipt()?.refundedAmount | number }}</span>
        </div>
        <div class="separator-line thin" *ngIf="receipt()?.payments?.length"></div>
        <div class="total-row payment-breakdown" *ngFor="let payment of receipt()?.payments">
          <span class="label">{{ payment.method === 'CASH' ? 'Cash Received' : payment.method }}</span>
          <span class="value">៛ {{ payment.amount | number }}</span>
        </div>
      </div>

      <!-- QR Section:
           • showKhqr=ON  + khqrImageUrl set  → KHQR replaces receipt QR
           • showKhqr=OFF or no khqrImageUrl  → fallback to receipt link QR
           • Neither                           → no QR block
      -->
      <div class="qr-section" *ngIf="(showKhqr() && khqrImageUrl()) || receipt()?.qrImageData">
        <div class="qr-content">
          <ng-container *ngIf="showKhqr() && khqrImageUrl(); else receiptQr">
            <!-- KHQR payment QR (from Settings → Company Profile) -->
            <div class="qr-card">
              <div class="khqr-badge">KHQR</div>
              <img class="qr-image khqr-img" [src]="khqrImageUrl()!" alt="KHQR payment code" />
              <div class="qr-text">Scan to pay</div>
            </div>
          </ng-container>
          <ng-template #receiptQr>
            <!-- Fallback: digital receipt link QR from backend -->
            <div class="qr-card" *ngIf="receipt()?.qrImageData">
              <img class="qr-image" [src]="receipt()?.qrImageData" alt="Invoice QR code" />
              <div class="qr-text">Scan for digital receipt</div>
            </div>
            <div class="branding" *ngIf="!thermal() && receipt()?.qrImageData">
              <div class="branding-text">Digital invoice</div>
              <div class="brand-name">KAKNNEA SOLUTIONS</div>
              <div class="branding-copy">Secure bill lookup and customer receipt access.</div>
            </div>
          </ng-template>
        </div>
      </div>

      <!-- Footer -->
      <div class="receipt-footer">
        <div class="separator-line thin"></div>
        <div class="footer-content">
          <div class="thank-you-message">Thank you for your business!</div>
          <div class="footer-text" *ngIf="receipt()?.footer">{{ receipt()?.footer }}</div>
        </div>
      </div>

      <!-- Print Actions (hidden in print) -->
      <div class="print-actions">
        <button class="print-btn" (click)="print()">Print Receipt</button>
        <button class="back-btn" (click)="goBack()">Back</button>
      </div>
    </div>

    <div class="loading" *ngIf="loading()">
      Loading receipt...
    </div>

    <div class="error-state" *ngIf="!loading() && errorMessage()">
      <div class="error-title">Unable to open invoice</div>
      <div class="error-message">{{ errorMessage() }}</div>
      <button class="back-btn" (click)="goBack()">Back</button>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      background: linear-gradient(180deg, #f5f7f6 0%, #edf3f0 100%);
      padding: 24px 16px 40px;
      box-sizing: border-box;
    }

    @font-face {
      font-family: 'InvoiceKhmer';
      src: url('/assets/fonts/NotoSansKhmer-Regular.ttf') format('truetype');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }

    @font-face {
      font-family: 'InvoiceKhmer';
      src: url('/assets/fonts/NotoSansKhmer-Medium.ttf') format('truetype');
      font-weight: 500;
      font-style: normal;
      font-display: swap;
    }

    @font-face {
      font-family: 'InvoiceKhmer';
      src: url('/assets/fonts/NotoSansKhmer-Bold.ttf') format('truetype');
      font-weight: 700;
      font-style: normal;
      font-display: swap;
    }

    .invoice-container {
      max-width: 400px;
      margin: 0 auto;
      padding: 18px;
      font-family: 'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI', 'Segoe UI', sans-serif;
      background: #ffffff;
      border: 1px solid #d8e2dd;
      border-radius: 20px;
      box-shadow: 0 12px 28px rgba(18, 47, 38, 0.08);
      text-rendering: geometricPrecision;
    }

    .invoice-thermal {
      width: 80mm;
      max-width: 80mm;
      padding: 12px;
      border-radius: 0;
      border-color: #e5e7eb;
      box-shadow: none;
    }

    /* Receipt Header - Centered Layout */
    .receipt-header {
      margin-bottom: 18px;
      padding: 16px;
      border: 1px solid #dbe7e1;
      border-radius: 18px;
      background: #fafcfb;
    }

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 12px;
    }

    .business-info {
      text-align: left;
      flex: 1;
    }

    .header-kicker {
      margin-bottom: 8px;
      color: #6b8177;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
    }

    .business-name {
      color: #132a22;
      font-size: 22px;
      line-height: 1.1;
      font-weight: 800;
      letter-spacing: -0.04em;
      margin-bottom: 8px;
    }

    .business-details {
      display: grid;
      gap: 4px;
      color: #52675f;
      font-size: 13px;
      line-height: 1.35;
    }

    .receipt-info {
      text-align: right;
    }

    .receipt-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 6px 12px;
      border-radius: 999px;
      background: #f0f3f2;
      color: #22312c;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      margin-bottom: 10px;
    }

    .receipt-number {
      font-size: 24px;
      font-weight: 800;
      color: #132a22;
      letter-spacing: -0.04em;
      margin-bottom: 8px;
    }

    .receipt-status-chip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 26px;
      padding: 4px 10px;
      border-radius: 999px;
      background: #f3f4f6;
      color: #4b5563;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    .receipt-status-chip.status-paid {
      background: #f3f4f6;
      color: #111827;
    }

    .receipt-status-chip.status-credit {
      background: #f3f4f6;
      color: #111827;
    }

    .receipt-status-chip.status-refund {
      background: #f3f4f6;
      color: #111827;
    }

    .receipt-status-chip.status-void {
      background: #f3f4f6;
      color: #111827;
    }

    /* Customer Header */
    .customer-header {
      background: #ffffff;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid #dde7e2;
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

    /* ── Delivery Info Block ── */
    .delivery-header {
      margin-top: 10px;
      padding: 10px 12px;
      border: 1px dashed #93c5fd;
      border-radius: 10px;
      background: #eff6ff;
    }

    .delivery-header-title {
      margin-bottom: 6px;
    }

    .delivery-mode-badge {
      font-size: 10px;
      font-weight: 800;
      color: #1d4ed8;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .delivery-row {
      display: flex;
      gap: 6px;
      font-size: 11px;
      margin-bottom: 3px;
      line-height: 1.4;
    }

    .delivery-label {
      color: #6b7280;
      font-weight: 700;
      min-width: 58px;
      flex-shrink: 0;
    }

    .delivery-value {
      color: #1e293b;
      font-weight: 500;
      flex: 1;
    }

    .delivery-note {
      font-style: italic;
      color: #374151;
    }

    /* Thermal delivery styles */
    .invoice-thermal .delivery-header {
      margin-top: 8px;
      padding: 6px 8px;
      border-radius: 4px;
      background: #f0f7ff;
      border: 1px dashed #93c5fd;
    }

    .invoice-thermal .delivery-row {
      font-size: 10px;
    }

    .invoice-thermal .delivery-mode-badge {
      font-size: 9px;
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
      font-weight: 700;
      font-size: 12px;
      line-height: 1.4;
      word-break: break-word;
    }

    .item-name-en {
      font-size: 10px;
      color: #666;
      line-height: 1.25;
      font-family: 'Segoe UI', Arial, sans-serif;
    }

    .item-refund-note {
      font-size: 10px;
      color: #7c2d12;
      font-weight: 700;
    }

    .item-unit {
      font-size: 10px;
      color: #6b7280;
      font-weight: 400;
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

    .total-row.usd-equiv {
      margin-top: -3px;
      margin-bottom: 6px;
    }
    .usd-equiv-label {
      color: #6b7280;
      font-size: 10px;
      font-style: italic;
    }
    .usd-equiv-value {
      color: #374151;
      font-size: 11px;
      font-weight: 600;
    }

    .total-row.change {
      color: #111827;
    }

    .total-row.refund {
      color: #7c2d12;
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

    .print-btn, .back-btn {
      padding: 10px 20px;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      font-size: 14px;
      font-weight: 800;
    }

    .print-btn {
      background: #111827;
      color: white;
    }

    .print-btn:hover {
      background: #000000;
    }

    .back-btn {
      background: #6b7280;
      color: white;
    }

    .back-btn:hover {
      background: #4b5563;
    }

    .loading {
      max-width: 460px;
      margin: 48px auto;
      border: 1px solid #d7e3dd;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.96);
      box-shadow: 0 18px 36px rgba(20, 46, 38, 0.08);
      text-align: center;
      padding: 40px 24px;
      font-size: 16px;
      color: #486258;
    }

    .error-state {
      max-width: 460px;
      margin: 48px auto;
      padding: 24px;
      border: 1px solid #fecaca;
      border-radius: 16px;
      background: #fff5f5;
      color: #7f1d1d;
      text-align: center;
      box-shadow: 0 12px 28px rgba(127, 29, 29, 0.08);
    }

    .error-title {
      font-size: 20px;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .error-message {
      font-size: 14px;
      margin-bottom: 16px;
      color: #991b1b;
      word-break: break-word;
    }

    /* QR Code Section */
    .qr-section {
      margin-top: 18px;
    }

    .qr-content {
      display: flex;
      flex-direction: row;
      justify-content: center;
      align-items: center;
      gap: 16px;
      padding: 14px;
      border: 1px solid #dbe7e1;
      border-radius: 18px;
      background: #fafcfb;
    }

    .qr-card {
      display: grid;
      justify-items: center;
      gap: 8px;
    }

    .qr-code {
      width: 108px;
      height: 108px;
      border: 1px solid #d3ddd8;
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      font-weight: 700;
      color: #64748b;
      background: #ffffff;
      box-shadow: inset 0 0 0 1px #eff4f1;
    }

    .qr-image {
      width: 116px;
      height: 116px;
      object-fit: contain;
      padding: 6px;
      border: 1px solid #d1d5db;
      border-radius: 10px;
      background: #ffffff;
      box-shadow: none;
    }

    .qr-text {
      font-size: 10px;
      color: #5f746c;
      text-align: center;
      font-weight: 700;
    }

    .khqr-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #c8102e, #a00d26);
      color: #fff;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.12em;
      padding: 3px 10px;
      border-radius: 999px;
    }

    .khqr-img {
      width: 160px;
      height: 160px;
    }

    .invoice-thermal .khqr-img {
      width: 132px;
      height: 132px;
      border-radius: 0;
    }

    .invoice-thermal .khqr-badge {
      font-size: 9px;
      padding: 2px 8px;
    }

    .branding {
      text-align: left;
    }

    .branding-text {
      font-size: 10px;
      color: #758b82;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      margin-bottom: 6px;
    }

    .brand-name {
      font-size: 16px;
      font-weight: 800;
      color: #173b31;
      letter-spacing: 0.06em;
      margin-bottom: 8px;
    }

    .branding-copy {
      font-size: 11px;
      color: #5f746c;
      line-height: 1.45;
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
      color: #111827;
      margin-bottom: 8px;
    }

    .invoice-thermal .receipt-header {
      padding: 0 0 10px;
      border: 0;
      border-bottom: 1px dashed #cfcfcf;
      border-radius: 0;
      background: transparent;
    }

    .invoice-thermal .header-content {
      gap: 10px;
      margin-bottom: 8px;
    }

    .invoice-thermal .header-kicker {
      margin-bottom: 4px;
      color: #6b7280;
      font-size: 9px;
    }

    .invoice-thermal .business-name {
      font-size: 18px;
      margin-bottom: 4px;
    }

    .invoice-thermal .business-details {
      gap: 2px;
      font-size: 11px;
      color: #374151;
    }

    .invoice-thermal .receipt-badge,
    .invoice-thermal .receipt-status-chip {
      padding: 0;
      min-height: auto;
      border-radius: 0;
      background: transparent;
      color: #111827;
      letter-spacing: 0.08em;
    }

    .invoice-thermal .receipt-number {
      font-size: 18px;
      margin-bottom: 2px;
    }

    .invoice-thermal .customer-header {
      padding: 6px 0 0;
      border: 0;
      border-top: 1px dashed #cfcfcf;
      border-radius: 0;
      background: transparent;
    }

    .invoice-thermal .qr-content {
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 10px;
      padding: 10px 0 0;
      border: 0;
      border-top: 1px dashed #cfcfcf;
      border-radius: 0;
      background: transparent;
    }

    .invoice-thermal .qr-card {
      gap: 6px;
    }

    .invoice-thermal .qr-image,
    .invoice-thermal .qr-code {
      width: 132px;
      height: 132px;
      border-radius: 0;
      border-color: #d1d5db;
    }

    .invoice-thermal .qr-text {
      font-size: 9px;
      color: #374151;
    }

    .invoice-thermal .receipt-footer {
      margin-top: 10px;
    }

    .invoice-thermal .thank-you-message {
      font-size: 12px;
      font-weight: 700;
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
        font-family: 'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI', 'Segoe UI', sans-serif !important;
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

      .delivery-header {
        margin-top: 8px !important;
        padding: 6px 8px !important;
        border: 1px dashed #93c5fd !important;
        border-radius: 4px !important;
        background: #eff6ff !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .delivery-row {
        font-size: 9px !important;
        margin-bottom: 2px !important;
      }

      .delivery-mode-badge {
        font-size: 8px !important;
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
        font-weight: 700 !important;
        font-size: 10px !important;
        line-height: 1.35 !important;
      }

      .item-name-en {
        font-size: 9px !important;
        color: #666 !important;
        line-height: 1.2 !important;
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
        justify-content: center !important;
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
  `]
})
export class InvoicePageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private settingsData = inject(SettingsDataService);

  receipt = signal<Receipt | null>(null);
  thermal = signal(false);
  autoPrint = signal(false);
  loading = signal(true);
  errorMessage = signal('');
  khrPerUsd = signal(4100);
  khqrImageUrl = signal<string | null>(null);
  showKhqr = signal(true);
  thermalSetByUrl = false;

  ngOnInit() {
    const id = this.route.snapshot.params['id'];
    const thermalParam = this.route.snapshot.queryParamMap.get('thermal');
    if (thermalParam !== null) {
      this.thermalSetByUrl = true;
      this.thermal.set(thermalParam === 'true');
    }
    this.autoPrint.set(this.route.snapshot.queryParamMap.get('autoprint') === 'true');
    if (id) {
      this.loadReceipt(+id);
    }
    this.loadExchangeRate();
    this.loadSettings();
  }

  private loadSettings() {
    // Load general settings for showKhqr toggle + default receipt format
    this.settingsData.getGeneral().subscribe({
      next: (s) => {
        this.showKhqr.set(s?.showKhqr !== false);
        // Only apply the setting default when URL doesn't explicitly set thermal
        if (!this.thermalSetByUrl) {
          this.thermal.set(s?.defaultReceiptFormat === 'THERMAL');
        }
      },
      error: () => {}
    });
    // Load company profile for KHQR image + exchange rate
    this.settingsData.getCompanyProfile().subscribe({
      next: (profile) => {
        if (profile?.khqrImageUrl) {
          this.khqrImageUrl.set(profile.khqrImageUrl);
        }
      },
      error: () => {}
    });
  }

  private loadExchangeRate() {
    this.settingsData.listCurrencies({ page: 0, size: 50 }).subscribe({
      next: (res) => {
        const list = (res as any)?.content ?? res ?? [];
        // Find KHR currency — its exchangeRate = how many KHR per 1 USD
        const khr = list.find((c: any) => c.code === 'KHR' && c.active !== false);
        if (khr?.exchangeRate && khr.exchangeRate > 1) {
          this.khrPerUsd.set(khr.exchangeRate);
        }
      },
      error: () => { /* keep default 4100 */ }
    });
  }

  loadReceipt(saleId: number) {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api.get<Receipt>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: (receipt) => {
        this.receipt.set(receipt);
        this.loading.set(false);
        if (this.autoPrint()) {
          this.waitForFontsAndPrint();
        }
      },
      error: (error) => {
        console.error('Error loading receipt:', error);
        this.loading.set(false);
        const status = error?.status ? ` (${error.status})` : '';
        this.errorMessage.set(error?.error?.message || `Failed to load receipt #${saleId}${status}`);
      }
    });
  }

  private waitForFontsAndPrint() {
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts;
    const ready = fonts?.ready ?? Promise.resolve();
    ready.finally(() => setTimeout(() => this.print(), 150));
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

  toUsd(khrAmount: number): string {
    return (khrAmount / this.khrPerUsd()).toFixed(2);
  }

  hasDeliveryInfo(): boolean {
    const r = this.receipt();
    return !!(r?.deliveryRecipientName || r?.deliveryAddress || r?.deliveryPhone);
  }
}
