import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SettingsDataService } from '../settings/settings-data.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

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
  saleNumber?: string;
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
  deliveryCharge?: number;
  otherCharge?: number;
  total: number;
  paidAmount: number;
  changeAmount?: number;
  refundedAmount?: number;
  oldBalance?: number;
  totalBalance?: number;
  status: string;
  qrImageData?: string;
  logoUrl?: string;
}

type PreviewPrintFormat = 'A4' | 'TERMINAL';
type PreviewTab = 'DESIGN' | 'CONTENT' | 'EMAIL';
type DesignPanel = 'TEMPLATE' | 'LOGO' | 'COLOR' | 'FONT' | 'PRINT';
type InvoiceTemplate = 'MODERN' | 'AIRY' | 'CLASSIC' | 'CLEAN' | 'FORMAL' | 'BOLD' | 'FRESH';
type LogoMode = 'INITIALS' | 'BLOCK' | 'IMAGE' | 'NONE';
type ColorTheme =
  | 'GREEN'
  | 'TEAL'
  | 'BLUE'
  | 'NAVY'
  | 'SLATE'
  | 'BURGUNDY'
  | 'GOLD'
  | 'INDIGO'
  | 'ORANGE'
  | 'PURPLE';
type FontTheme = 'SANS' | 'SERIF' | 'COMPACT';
type ContentField =
  | 'COMPANY_DETAILS'
  | 'CUSTOMER_DETAILS'
  | 'DATES'
  | 'ITEM_UNIT'
  | 'ITEM_RATE'
  | 'TAX'
  | 'PAYMENTS'
  | 'BALANCE'
  | 'QR'
  | 'FOOTER';
type ContentOptions = Record<ContentField, boolean>;

const DEFAULT_CONTENT_OPTIONS: ContentOptions = {
  COMPANY_DETAILS: true,
  CUSTOMER_DETAILS: true,
  DATES: true,
  ITEM_UNIT: true,
  ITEM_RATE: true,
  TAX: true,
  PAYMENTS: true,
  BALANCE: true,
  QR: true,
  FOOTER: true,
};

@Component({
  selector: 'app-invoice-page',
  imports: [CommonModule, FormsModule, IconComponent, RouterLink],
  template: `
    @if (receipt()) {
      @if (!autoPrint()) {
        <div class="qbo-preview-shell">
          <div class="qbo-preview-topbar">
            <div class="qbo-preview-title">{{ previewEditorTitle() }}</div>
            <button type="button" class="qbo-feedback-btn">
              {{ t('invoice.share_feedback') }}
            </button>
            <button type="button" class="qbo-close-btn" (click)="goBack()" aria-label="Close">
              ×
            </button>
          </div>
          <div class="qbo-preview-body">
            <aside class="qbo-preview-sidebar">
              <div class="qbo-tabs" role="tablist" aria-label="Invoice editor sections">
                <button
                  type="button"
                  class="qbo-tab"
                  [class.qbo-tab-active]="previewTab() === 'DESIGN'"
                  (click)="previewTab.set('DESIGN')"
                >
                  {{ t('invoice.preview_design') }}
                </button>
                <button
                  type="button"
                  class="qbo-tab"
                  [class.qbo-tab-active]="previewTab() === 'CONTENT'"
                  (click)="previewTab.set('CONTENT')"
                >
                  {{ t('invoice.preview_content') }}
                </button>
                <button
                  type="button"
                  class="qbo-tab"
                  [class.qbo-tab-active]="previewTab() === 'EMAIL'"
                  (click)="previewTab.set('EMAIL')"
                >
                  {{ t('invoice.preview_emails') }}
                </button>
              </div>
              @if (previewTab() === 'DESIGN') {
                <div class="qbo-design-list">
                  <section
                    class="qbo-design-section"
                    [class.qbo-design-section-open]="activeDesignPanel() === 'TEMPLATE'"
                  >
                    <button
                      type="button"
                      class="qbo-design-item"
                      (click)="toggleDesignPanel('TEMPLATE')"
                    >
                      <span class="qbo-design-icon qbo-template-icon" aria-hidden="true"></span>
                      <span>{{ t('invoice.preview_template') }}</span>
                    </button>
                    @if (activeDesignPanel() === 'TEMPLATE') {
                      <div class="qbo-design-options qbo-template-options">
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'MODERN'"
                          (click)="setInvoiceTemplate('MODERN')"
                        >
                          <span class="qbo-template-card qbo-template-modern"></span>
                          <strong>Modern</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'AIRY'"
                          (click)="setInvoiceTemplate('AIRY')"
                        >
                          <span class="qbo-template-card qbo-template-airy"></span>
                          <strong>Airy</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'CLASSIC'"
                          (click)="setInvoiceTemplate('CLASSIC')"
                        >
                          <span class="qbo-template-card qbo-template-classic"></span>
                          <strong>Classic</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'CLEAN'"
                          (click)="setInvoiceTemplate('CLEAN')"
                        >
                          <span class="qbo-template-card qbo-template-clean"></span>
                          <strong>Clean</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'FORMAL'"
                          (click)="setInvoiceTemplate('FORMAL')"
                        >
                          <span class="qbo-template-card qbo-template-formal"></span>
                          <strong>Formal</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'BOLD'"
                          (click)="setInvoiceTemplate('BOLD')"
                        >
                          <span class="qbo-template-card qbo-template-bold"></span>
                          <strong>Bold</strong>
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="invoiceTemplate() === 'FRESH'"
                          (click)="setInvoiceTemplate('FRESH')"
                        >
                          <span class="qbo-template-card qbo-template-fresh"></span>
                          <strong>Fresh</strong>
                        </button>
                      </div>
                    }
                  </section>
                  <section
                    class="qbo-design-section"
                    [class.qbo-design-section-open]="activeDesignPanel() === 'LOGO'"
                  >
                    <button
                      type="button"
                      class="qbo-design-item"
                      (click)="toggleDesignPanel('LOGO')"
                    >
                      <span class="qbo-design-icon qbo-logo-icon" aria-hidden="true">{{
                        logoMode() === 'NONE' ? '+' : logoPreviewText()
                      }}</span>
                      <span>{{ t('invoice.preview_logo') }}</span>
                    </button>
                    @if (activeDesignPanel() === 'LOGO') {
                      <div class="qbo-design-options qbo-choice-row">
                        <button
                          type="button"
                          [class.qbo-option-active]="logoMode() === 'INITIALS'"
                          (click)="setLogoMode('INITIALS')"
                        >
                          Initials
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="logoMode() === 'BLOCK'"
                          (click)="setLogoMode('BLOCK')"
                        >
                          Block
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="logoMode() === 'IMAGE'"
                          (click)="setLogoMode('IMAGE')"
                          [disabled]="!receipt()?.logoUrl"
                        >
                          Image
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="logoMode() === 'NONE'"
                          (click)="setLogoMode('NONE')"
                        >
                          None
                        </button>
                      </div>
                    }
                    @if (logoMode() === 'IMAGE' && !receipt()?.logoUrl) {
                      <div class="qbo-design-note">
                        Upload a logo in
                        <a [routerLink]="['/settings/company-profile']" target="_blank"
                          >Company Profile</a
                        >
                        settings.
                      </div>
                    }
                  </section>
                  <section
                    class="qbo-design-section"
                    [class.qbo-design-section-open]="activeDesignPanel() === 'COLOR'"
                  >
                    <button
                      type="button"
                      class="qbo-design-item"
                      (click)="toggleDesignPanel('COLOR')"
                    >
                      <span class="qbo-design-icon qbo-color-icon" aria-hidden="true"></span>
                      <span>{{ t('invoice.preview_color') }}</span>
                    </button>
                    @if (activeDesignPanel() === 'COLOR') {
                      <div
                        class="qbo-design-options qbo-color-options"
                        aria-label="Invoice colour theme"
                      >
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-green"
                          [class.qbo-swatch-active]="colorTheme() === 'GREEN'"
                          (click)="setColorTheme('GREEN')"
                          aria-label="Green"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-teal"
                          [class.qbo-swatch-active]="colorTheme() === 'TEAL'"
                          (click)="setColorTheme('TEAL')"
                          aria-label="Teal"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-blue"
                          [class.qbo-swatch-active]="colorTheme() === 'BLUE'"
                          (click)="setColorTheme('BLUE')"
                          aria-label="Blue"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-navy"
                          [class.qbo-swatch-active]="colorTheme() === 'NAVY'"
                          (click)="setColorTheme('NAVY')"
                          aria-label="Navy"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-slate"
                          [class.qbo-swatch-active]="colorTheme() === 'SLATE'"
                          (click)="setColorTheme('SLATE')"
                          aria-label="Slate"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-burgundy"
                          [class.qbo-swatch-active]="colorTheme() === 'BURGUNDY'"
                          (click)="setColorTheme('BURGUNDY')"
                          aria-label="Burgundy"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-gold"
                          [class.qbo-swatch-active]="colorTheme() === 'GOLD'"
                          (click)="setColorTheme('GOLD')"
                          aria-label="Gold"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-indigo"
                          [class.qbo-swatch-active]="colorTheme() === 'INDIGO'"
                          (click)="setColorTheme('INDIGO')"
                          aria-label="Indigo"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-orange"
                          [class.qbo-swatch-active]="colorTheme() === 'ORANGE'"
                          (click)="setColorTheme('ORANGE')"
                          aria-label="Orange"
                        ></button>
                        <button
                          type="button"
                          class="qbo-swatch qbo-swatch-purple"
                          [class.qbo-swatch-active]="colorTheme() === 'PURPLE'"
                          (click)="setColorTheme('PURPLE')"
                          aria-label="Purple"
                        ></button>
                      </div>
                    }
                  </section>
                  <section
                    class="qbo-design-section"
                    [class.qbo-design-section-open]="activeDesignPanel() === 'FONT'"
                  >
                    <button
                      type="button"
                      class="qbo-design-item"
                      (click)="toggleDesignPanel('FONT')"
                    >
                      <span class="qbo-design-icon qbo-font-icon" aria-hidden="true">Ff</span>
                      <span>{{ t('invoice.preview_font') }}</span>
                    </button>
                    @if (activeDesignPanel() === 'FONT') {
                      <div class="qbo-design-options qbo-choice-row">
                        <button
                          type="button"
                          [class.qbo-option-active]="fontTheme() === 'SANS'"
                          (click)="setFontTheme('SANS')"
                        >
                          Sans
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="fontTheme() === 'SERIF'"
                          (click)="setFontTheme('SERIF')"
                        >
                          Serif
                        </button>
                        <button
                          type="button"
                          [class.qbo-option-active]="fontTheme() === 'COMPACT'"
                          (click)="setFontTheme('COMPACT')"
                        >
                          Compact
                        </button>
                      </div>
                    }
                  </section>
                  <section
                    class="qbo-design-section"
                    [class.qbo-design-section-open]="activeDesignPanel() === 'PRINT'"
                  >
                    <button
                      type="button"
                      class="qbo-design-item qbo-print-settings-row"
                      (click)="toggleDesignPanel('PRINT')"
                    >
                      <span class="qbo-design-icon qbo-print-icon" aria-hidden="true"></span>
                      <span>{{ t('invoice.preview_print') }}</span>
                    </button>
                    @if (activeDesignPanel() === 'PRINT') {
                      <div class="qbo-design-options qbo-print-settings">
                        <div
                          class="qbo-format-toggle"
                          role="group"
                          aria-label="Invoice print format"
                        >
                          <button
                            type="button"
                            [class.qbo-format-active]="previewPrintFormat() === 'A4'"
                            (click)="setPrintFormat('A4')"
                          >
                            {{ a4FormatLabel() }}
                          </button>
                          <button
                            type="button"
                            [class.qbo-format-active]="previewPrintFormat() === 'TERMINAL'"
                            (click)="setPrintFormat('TERMINAL')"
                          >
                            {{ t('invoice.format_terminal') }}
                          </button>
                        </div>
                      </div>
                    }
                  </section>
                </div>
              }
              @if (previewTab() === 'CONTENT') {
                <div class="qbo-content-panel">
                  <div class="qbo-content-head">
                    <div>
                      <strong>Content</strong>
                      <span>Choose which saved sale fields appear on the invoice.</span>
                    </div>
                    <div class="qbo-content-actions">
                      <button type="button" (click)="setAllContentFields(true)">Show all</button>
                      <button type="button" (click)="setOptionalContentFields(false)">
                        Hide optional
                      </button>
                    </div>
                  </div>
                  <div class="qbo-content-list">
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('COMPANY_DETAILS')"
                        (change)="toggleContentField('COMPANY_DETAILS')"
                      />
                      <span>
                        <strong>Company details</strong>
                        <em>Logo, business name, address, and phone.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('CUSTOMER_DETAILS')"
                        (change)="toggleContentField('CUSTOMER_DETAILS')"
                      />
                      <span>
                        <strong>Customer details</strong>
                        <em>Bill to, phone, delivery, and customer information.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('DATES')"
                        (change)="toggleContentField('DATES')"
                      />
                      <span>
                        <strong>Document details</strong>
                        <em>Invoice number, date, due date, cashier, and store.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('ITEM_UNIT')"
                        (change)="toggleContentField('ITEM_UNIT')"
                      />
                      <span>
                        <strong>Unit column</strong>
                        <em>Show item unit beside quantities.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('ITEM_RATE')"
                        (change)="toggleContentField('ITEM_RATE')"
                      />
                      <span>
                        <strong>Rate column</strong>
                        <em>Show item unit prices.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('TAX')"
                        (change)="toggleContentField('TAX')"
                      />
                      <span>
                        <strong>Tax details</strong>
                        <em>Tax totals and tax summary.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('PAYMENTS')"
                        (change)="toggleContentField('PAYMENTS')"
                      />
                      <span>
                        <strong>Payments applied</strong>
                        <em>Paid amount, payment status, and methods.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('BALANCE')"
                        (change)="toggleContentField('BALANCE')"
                      />
                      <span>
                        <strong>Balance due</strong>
                        <em>Remaining balance and customer balance fields.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('QR')"
                        (change)="toggleContentField('QR')"
                      />
                      <span>
                        <strong>QR payment block</strong>
                        <em>KHQR or digital receipt QR when available.</em>
                      </span>
                    </label>
                    <label class="qbo-content-check">
                      <input
                        type="checkbox"
                        [checked]="showContent('FOOTER')"
                        (change)="toggleContentField('FOOTER')"
                      />
                      <span>
                        <strong>Footer message</strong>
                        <em>Thank-you and receipt footer text.</em>
                      </span>
                    </label>
                  </div>
                </div>
              }
              @if (previewTab() === 'EMAIL') {
                <div class="qbo-email-panel">
                  <div class="qbo-email-head">
                    <strong>{{ t('invoice.email_title') }}</strong>
                    <span>{{ t('invoice.email_description') }}</span>
                  </div>
                  @if (emailSent()) {
                    <div class="qbo-email-success">
                      <span>&#10003;</span> {{ t('invoice.email_sent') }}
                    </div>
                  }
                  <div class="qbo-email-field">
                    <label>{{ t('invoice.email_to') }}</label>
                    <div class="qbo-email-input-row">
                      <input
                        class="qbo-email-input"
                        type="email"
                        [ngModel]="emailAddress()"
                        (ngModelChange)="emailAddress.set($event)"
                        [placeholder]="t('invoice.email_placeholder')"
                        [disabled]="emailSending()"
                      />
                      <button
                        type="button"
                        class="qbo-email-send-btn"
                        (click)="sendEmail()"
                        [disabled]="!emailAddress() || emailSending()"
                      >
                        {{ emailSending() ? t('invoice.email_sending') : t('invoice.email_send') }}
                      </button>
                    </div>
                    @if (emailError()) {
                      <p class="qbo-email-error">{{ emailError() }}</p>
                    }
                  </div>
                  <div class="qbo-email-info">
                    <app-icon name="info" size="0.9rem" ariaHidden="true"></app-icon>
                    <span>{{ t('invoice.email_info') }}</span>
                  </div>
                </div>
              }
            </aside>
            <main class="qbo-paper-stage">
              @if (previewPrintFormat() === 'A4') {
                <ng-container *ngTemplateOutlet="a4InvoiceDocument"></ng-container>
              } @else {
                <ng-container *ngTemplateOutlet="receiptDocument"></ng-container>
              }
            </main>
          </div>
          <div class="qbo-preview-footer">
            <button type="button" class="qbo-preview-pdf-btn" (click)="previewPdf()">
              {{ t('invoice.preview_pdf') }}
            </button>
            <button type="button" class="qbo-preview-print-btn" (click)="printHtml()">Print</button>
            <button type="button" class="qbo-preview-done-btn" (click)="goBack()">Done</button>
          </div>
        </div>
      } @else {
        <ng-container *ngTemplateOutlet="receiptDocument"></ng-container>
      }
    }

    <ng-template #a4InvoiceDocument>
      <div class="qbo-a4-invoice" [ngClass]="invoiceDocumentClasses()">
        <header class="qbo-a4-header">
          @if (showContent('COMPANY_DETAILS') && logoMode() !== 'NONE') {
            <div class="qbo-a4-logo" [class.qbo-a4-logo-block]="logoMode() === 'BLOCK'">
              @if (logoMode() === 'IMAGE' && receipt()?.logoUrl) {
                <img [src]="receipt()?.logoUrl" alt="Business logo" class="qbo-a4-logo-img" />
              } @else {
                {{ logoPreviewText() }}
              }
            </div>
          }
          @if (showContent('COMPANY_DETAILS')) {
            <div class="qbo-a4-company-block">
              <div class="qbo-a4-business">{{ receipt()?.businessName }}</div>
              <div class="qbo-a4-business-lines">
                @if (receipt()?.address) {
                  <div>{{ receipt()?.address }}</div>
                }
                @if (receipt()?.phone) {
                  <div>{{ receipt()?.phone }}</div>
                }
              </div>
            </div>
          }
        </header>

        <section class="qbo-a4-title-row">
          <div>
            <h1>{{ documentTitle() }}</h1>
            @if (showContent('CUSTOMER_DETAILS')) {
              <div class="qbo-a4-bill-label">
                {{ isSaleReceiptDocument() ? 'SOLD TO' : 'BILL TO' }}
              </div>
              <div class="qbo-a4-bill-name">
                {{ receipt()?.customerName || 'Walk-in Customer' }}
              </div>
              @if (receipt()?.customerPhone) {
                <div class="qbo-a4-muted">{{ receipt()?.customerPhone }}</div>
              }
              @if (receipt()?.deliveryAddress) {
                <div class="qbo-a4-muted">{{ receipt()?.deliveryAddress }}</div>
              }
            }
          </div>
          @if (showContent('DATES')) {
            <dl class="qbo-a4-meta">
              <div>
                <dt>{{ documentNumberLabel() }}</dt>
                <dd>{{ displayDocumentNumber() }}</dd>
              </div>
              <div>
                <dt>DATE</dt>
                <dd>{{ receipt()?.createdAt | date: 'dd-MM-yyyy' }}</dd>
              </div>
              @if (!isSaleReceiptDocument()) {
                <div>
                  <dt>DUE DATE</dt>
                  <dd>{{ receipt()?.createdAt | date: 'dd-MM-yyyy' }}</dd>
                </div>
              }
              @if (isSaleReceiptDocument() && receipt()?.paidAmount !== undefined) {
                <div>
                  <dt>PAID</dt>
                  <dd>{{ money(receipt()?.paidAmount) }}</dd>
                </div>
              }
            </dl>
          }
        </section>

        <table class="qbo-a4-lines">
          <thead>
            <tr>
              <th>ITEM</th>
              <th class="qbo-a4-number">QTY</th>
              @if (showContent('ITEM_UNIT')) {
                <th>UNIT</th>
              }
              @if (showContent('ITEM_RATE')) {
                <th class="qbo-a4-number">RATE</th>
              }
              <th class="qbo-a4-number">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            @for (line of receipt()?.lines; track line) {
              <tr>
                <td>
                  <strong>{{ a4LineActivity(line) }}</strong>
                </td>
                <td class="qbo-a4-number">{{ line.qty | number: '1.0-2' }}</td>
                @if (showContent('ITEM_UNIT')) {
                  <td>{{ cleanDisplayText(line.unitSymbol) }}</td>
                }
                @if (showContent('ITEM_RATE')) {
                  <td class="qbo-a4-number">{{ money(line.unitPrice) }}</td>
                }
                <td class="qbo-a4-number">{{ money(line.lineTotal) }}</td>
              </tr>
            }
          </tbody>
        </table>

        @if (showContent('FOOTER')) {
          <div class="qbo-a4-message">{{ t('invoice.thank_you') }}</div>
        }

        <section class="qbo-a4-total-panel">
          <div class="qbo-a4-total-row">
            <span>SUBTOTAL</span>
            <strong>{{ money(receipt()?.subtotal) }}</strong>
          </div>
          @if (receipt()?.discountAmount && receipt()!.discountAmount! > 0) {
            <div class="qbo-a4-total-row">
              <span>DISCOUNT</span>
              <strong>-{{ money(receipt()?.discountAmount) }}</strong>
            </div>
          }
          @if (showContent('TAX') && receipt()?.taxAmount && receipt()!.taxAmount! > 0) {
            <div class="qbo-a4-total-row">
              <span>TAX</span>
              <strong>{{ money(receipt()?.taxAmount) }}</strong>
            </div>
          }
          @if (receipt()?.deliveryCharge && receipt()!.deliveryCharge! > 0) {
            <div class="qbo-a4-total-row">
              <span>SHIPPING</span>
              <strong>{{ money(receipt()?.deliveryCharge) }}</strong>
            </div>
          }
          @if (receipt()?.otherCharge && receipt()!.otherCharge! > 0) {
            <div class="qbo-a4-total-row">
              <span>EXTRA CHARGE</span>
              <strong>{{ money(receipt()?.otherCharge) }}</strong>
            </div>
          }
          <div class="qbo-a4-total-row">
            <span>TOTAL</span>
            <strong>{{ money(receipt()?.total) }}</strong>
          </div>
          @if (showContent('PAYMENTS') && hasPaymentReceived()) {
            <div class="qbo-a4-total-row">
              <span>{{ isSaleReceiptDocument() ? 'AMOUNT PAID' : 'PAYMENT RECEIVED' }}</span>
              <strong>{{ money(receipt()?.paidAmount) }}</strong>
            </div>
          }
          @if (showContent('BALANCE')) {
            <div class="qbo-a4-balance-row">
              <span>BALANCE DUE</span>
              <strong>{{ money(saleBalance()) }}</strong>
            </div>
          }
        </section>

        @if (showContent('PAYMENTS') && hasPaymentDocumentDetails()) {
          <section class="qbo-a4-payment-summary">
            <div class="qbo-a4-section-title">
              {{ isSaleReceiptDocument() ? 'Payment receipt' : 'Payments applied' }}
            </div>
            <div class="qbo-a4-payment-grid">
              <div>
                <span>Payment status</span>
                <strong>{{ translatedStatus(receipt()?.status) }}</strong>
              </div>
              <div>
                <span>Payment date</span>
                <strong>{{ receipt()?.createdAt | date: 'dd-MM-yyyy' }}</strong>
              </div>
              <div>
                <span>Total paid</span>
                <strong>{{ money(receipt()?.paidAmount) }}</strong>
              </div>
            </div>
            @if (receipt()?.payments?.length) {
              <table class="qbo-a4-payments-table">
                <thead>
                  <tr>
                    <th>METHOD</th>
                    <th class="qbo-a4-number">AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  @for (payment of receipt()?.payments; track payment) {
                    <tr>
                      <td>{{ translatedPaymentMethod(payment.method) }}</td>
                      <td class="qbo-a4-number">{{ money(payment.amount) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        }

        @if (showContent('TAX') && receipt()?.taxAmount && receipt()!.taxAmount! > 0) {
          <section class="qbo-a4-tax-summary">
            <div class="qbo-a4-tax-title">Tax summary</div>
            <div class="qbo-a4-tax-head">
              <span>Rate</span>
              <span>VAT</span>
              <span>Net</span>
            </div>
            <div class="qbo-a4-tax-row">
              <span>Tax</span>
              <span>{{ money(receipt()?.taxAmount) }}</span>
              <span>{{ money(receipt()?.subtotal) }}</span>
            </div>
          </section>
        }

        @if (showContent('QR') && shouldShowQrSection()) {
          <section class="qbo-a4-qr-summary">
            @if (showKhqr() && khqrImageUrl()) {
              <div class="qbo-a4-qr-card">
                <div class="qbo-a4-qr-badge">KHQR</div>
                <img [src]="khqrImageUrl()!" alt="KHQR payment code" />
                <span>{{ t('invoice.scan_to_pay') }}</span>
              </div>
            } @else {
              @if (receipt()?.qrImageData) {
                <div class="qbo-a4-qr-card">
                  <img [src]="receipt()?.qrImageData" alt="Invoice QR code" />
                  <span>{{ t('invoice.scan_for_digital_receipt') }}</span>
                </div>
              }
            }
          </section>
        }

        <footer class="qbo-a4-page-footer">Page 1 of 1</footer>
      </div>
    </ng-template>

    <ng-template #receiptDocument>
      <div
        class="invoice-container"
        [class.invoice-thermal]="isTerminalPreview()"
        [ngClass]="invoiceDocumentClasses()"
      >
        <div class="receipt-header">
          <div class="header-content">
            @if (showContent('COMPANY_DETAILS')) {
              <div class="business-info">
                <div class="business-name">{{ receipt()?.businessName }}</div>
                <div class="business-details">
                  @if (receipt()?.address) {
                    <div class="address">{{ receipt()?.address }}</div>
                  }
                  @if (receipt()?.phone) {
                    <div class="phone">{{ receipt()?.phone }}</div>
                  }
                </div>
              </div>
            }

            <div class="receipt-info">
              <div class="receipt-badge">{{ documentTitle() }}</div>
              <div class="receipt-number">{{ displayDocumentNumber() }}</div>
              <div
                class="receipt-status-chip"
                [ngClass]="{
                  'status-paid': receipt()?.status === 'PAID',
                  'status-credit': receipt()?.status === 'CREDIT',
                  'status-refund':
                    receipt()?.status === 'REFUNDED' || receipt()?.status === 'PARTIALLY_REFUNDED',
                  'status-void': receipt()?.status === 'VOID',
                }"
              >
                {{ translatedStatus(receipt()?.status) }}
              </div>
            </div>
          </div>

          <!-- Customer Name in Header -->
          @if (showContent('CUSTOMER_DETAILS') && receipt()?.customerName) {
            <div class="customer-header">
              <div class="customer-label">{{ t('common.customer') }}:</div>
              <div class="customer-name">{{ receipt()?.customerName }}</div>
              @if (receipt()?.customerPhone) {
                <div class="customer-phone">{{ receipt()?.customerPhone }}</div>
              }
            </div>
          }

          <!-- Delivery Info (shown only in DELIVERY mode) -->
          @if (
            showContent('CUSTOMER_DETAILS') &&
            receipt()?.orderMode === 'DELIVERY' &&
            hasDeliveryInfo()
          ) {
            <div class="delivery-header">
              <div class="delivery-header-title">
                <span class="delivery-mode-badge">🚚 DELIVERY</span>
              </div>
              @if (receipt()?.deliveryRecipientName) {
                <div class="delivery-row">
                  <span class="delivery-label">Recipient:</span>
                  <span class="delivery-value">{{ receipt()?.deliveryRecipientName }}</span>
                </div>
              }
              @if (receipt()?.deliveryPhone) {
                <div class="delivery-row">
                  <span class="delivery-label">Phone:</span>
                  <span class="delivery-value">{{ receipt()?.deliveryPhone }}</span>
                </div>
              }
              @if (receipt()?.deliveryAddress) {
                <div class="delivery-row">
                  <span class="delivery-label">Address:</span>
                  <span class="delivery-value">{{ receipt()?.deliveryAddress }}</span>
                </div>
              }
              @if (receipt()?.deliveryLandmark) {
                <div class="delivery-row">
                  <span class="delivery-label">Landmark:</span>
                  <span class="delivery-value">{{ receipt()?.deliveryLandmark }}</span>
                </div>
              }
              @if (receipt()?.deliveryNote) {
                <div class="delivery-row">
                  <span class="delivery-label">Note:</span>
                  <span class="delivery-value delivery-note">{{ receipt()?.deliveryNote }}</span>
                </div>
              }
            </div>
          }
        </div>

        <!-- Separator Line -->
        <div class="separator-line"></div>

        <!-- Sale Details -->
        @if (showContent('DATES')) {
          <div class="sale-details">
            <div class="detail-row">
              <span class="label">{{ t('common.date') }}:</span>
              <span class="value">{{ receipt()?.createdAt | date: 'short' }}</span>
            </div>
            @if (receipt()?.cashierName) {
              <div class="detail-row">
                <span class="label">{{ t('invoice.cashier') }}:</span>
                <span class="value">{{ receipt()?.cashierName }}</span>
              </div>
            }
            @if (receipt()?.shiftId) {
              <div class="detail-row">
                <span class="label">{{ t('invoice.shift') }}:</span>
                <span class="value">#{{ receipt()?.shiftId }}</span>
              </div>
            }
            @if (receipt()?.storeName) {
              <div class="detail-row">
                <span class="label">{{ t('common.store') }}:</span>
                <span class="value">{{ receipt()?.storeName }}</span>
              </div>
            }
          </div>
        }

        <!-- Separator Line -->
        <div class="separator-line"></div>

        <!-- Items Table -->
        <div class="items-section">
          <div class="table-header">
            <span class="item-col">{{ t('invoice.item') }}</span>
            <span class="qty-col">{{ t('common.qty') }}</span>
            @if (showContent('ITEM_RATE')) {
              <span class="price-col">{{ t('sales_orders.price') }}</span>
            }
            <span class="total-col">{{ t('sales_orders.amount') }}</span>
          </div>
          <div class="separator-line thin"></div>

          @for (line of receipt()?.lines; track line) {
            <div class="item-row">
              <div class="item-info">
                <div class="item-name">{{ terminalLineItemName(line) }}</div>
                @if (line.refundedQty && line.refundedQty > 0) {
                  <div class="item-refund-note">
                    {{ t('invoice.refunded_qty') }}: {{ line.refundedQty | number: '1.0-2' }}
                  </div>
                }
              </div>
              <div class="item-qty">
                {{ line.qty | number: '1.0-2' }}
                @if (showContent('ITEM_UNIT') && line.unitSymbol) {
                  <span class="item-unit"> {{ line.unitSymbol }}</span>
                }
              </div>
              @if (showContent('ITEM_RATE')) {
                <div class="item-price">៛ {{ line.unitPrice | number }}</div>
              }
              <div class="item-total">៛ {{ line.lineTotal | number }}</div>
            </div>
          }
        </div>

        <!-- Separator Line -->
        <div class="separator-line"></div>

        <!-- Totals Section -->
        <div class="totals-section">
          @if (receipt()?.subtotal !== undefined) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.subtotal') }}:</span>
              <span class="value">៛ {{ receipt()?.subtotal | number }}</span>
            </div>
          }
          @if (receipt()?.discountAmount && receipt()?.discountAmount > 0) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.discount') }}:</span>
              <span class="value discount">-៛ {{ receipt()?.discountAmount | number }}</span>
            </div>
          }
          @if (showContent('TAX') && receipt()?.taxAmount && receipt()?.taxAmount > 0) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.tax') }}:</span>
              <span class="value">៛ {{ receipt()?.taxAmount | number }}</span>
            </div>
          }
          @if (receipt()?.deliveryCharge && receipt()!.deliveryCharge! > 0) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.delivery_charge') }}:</span>
              <span class="value">៛ {{ receipt()?.deliveryCharge | number }}</span>
            </div>
          }
          @if (receipt()?.otherCharge && receipt()!.otherCharge! > 0) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.other_charge') }}:</span>
              <span class="value">៛ {{ receipt()?.otherCharge | number }}</span>
            </div>
          }
          @if (receipt()) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.total') }}:</span>
              <span class="value">៛ {{ receipt()?.total | number }}</span>
            </div>
          }
          @if (showContent('PAYMENTS') && receipt()) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.actual_paid') }}:</span>
              <span class="value">៛ {{ receipt()?.paidAmount | number }}</span>
            </div>
          }
          @if (showContent('BALANCE') && receipt()) {
            <div class="total-row grand-total">
              <span class="label">{{ t('common.balance') }}:</span>
              <span class="value">៛ {{ saleBalance() | number }}</span>
            </div>
          }
          @if (showContent('BALANCE') && hasCustomerBalanceSummary()) {
            <div class="total-row">
              <span class="label">{{ t('sales_orders.customer_old_balance') }}:</span>
              <span class="value">៛ {{ receipt()?.oldBalance | number }}</span>
            </div>
          }
          @if (showContent('BALANCE') && hasCustomerBalanceSummary()) {
            <div class="total-row">
              <span class="label">{{ t('invoice.total_balance') }}:</span>
              <span class="value">៛ {{ receipt()?.totalBalance | number }}</span>
            </div>
          }
          @if (receipt()?.changeAmount && receipt()!.changeAmount! > 0) {
            <div class="total-row change">
              <span class="label">{{ t('common.change') }}:</span>
              <span class="value">៛ {{ receipt()?.changeAmount | number }}</span>
            </div>
          }
          @if (receipt()?.refundedAmount && receipt()!.refundedAmount! > 0) {
            <div class="total-row refund">
              <span class="label">{{ t('invoice.refunded') }}:</span>
              <span class="value">៛ {{ receipt()?.refundedAmount | number }}</span>
            </div>
          }
          @if (showContent('PAYMENTS') && receipt()?.payments?.length) {
            <div class="separator-line thin"></div>
          }
          @for (payment of showContent('PAYMENTS') ? receipt()?.payments : []; track payment) {
            <div class="total-row payment-breakdown">
              <span class="label">{{ translatedPaymentMethod(payment.method) }}</span>
              <span class="value">៛ {{ payment.amount | number }}</span>
            </div>
          }
        </div>

        <!-- QR Section:
	        • showKhqr=ON + khqrImageUrl set → print KHQR payment QR
	        • showKhqr=OFF or no KHQR image  → no payment QR block
	        -->
        @if (showContent('QR') && shouldShowQrSection()) {
          <div class="qr-section">
            <div class="qr-content">
              @if (showKhqr() && khqrImageUrl()) {
                <!-- KHQR payment QR (from Settings → Company Profile) -->
                <div class="qr-card">
                  <div class="khqr-badge">KHQR</div>
                  <img class="qr-image khqr-img" [src]="khqrImageUrl()!" alt="KHQR payment code" />
                  <div class="qr-text">{{ t('invoice.scan_to_pay') }}</div>
                </div>
              } @else {
                <!-- Fallback: digital receipt link QR from backend -->
                @if (receipt()?.qrImageData) {
                  <div class="qr-card">
                    <img class="qr-image" [src]="receipt()?.qrImageData" alt="Invoice QR code" />
                    <div class="qr-text">{{ t('invoice.scan_for_digital_receipt') }}</div>
                  </div>
                }
                @if (!thermal() && receipt()?.qrImageData) {
                  <div class="branding">
                    <div class="branding-text">{{ t('invoice.digital_invoice') }}</div>
                    <div class="brand-name">KAKNNEA SOLUTIONS</div>
                    <div class="branding-copy">{{ t('invoice.digital_receipt_copy') }}</div>
                  </div>
                }
              }
            </div>
          </div>
        }

        <!-- Footer -->
        @if (showContent('FOOTER')) {
          <div class="receipt-footer">
            <div class="separator-line thin"></div>
            <div class="footer-content">
              <div class="thank-you-message">{{ t('invoice.thank_you') }}</div>
              @if (receipt()?.footer) {
                <div class="footer-text">{{ receipt()?.footer }}</div>
              }
            </div>
          </div>
        }

        <!-- Print Actions (hidden in print) -->
        <div class="print-actions">
          <button class="print-btn" (click)="print()">{{ t('invoice.print_receipt') }}</button>
          <button class="back-btn" (click)="goBack()">{{ t('invoice.back') }}</button>
        </div>
      </div>
    </ng-template>

    @if (loading()) {
      <div class="loading">
        {{ t('invoice.loading_receipt') }}
      </div>
    }

    @if (!loading() && errorMessage()) {
      <div class="error-state">
        <div class="error-title">{{ t('invoice.error_open') }}</div>
        <div class="error-message">{{ errorMessage() }}</div>
        <button class="back-btn" (click)="goBack()">{{ t('invoice.back') }}</button>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        background: #f5f6f7;
        padding: 0;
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
        font-family:
          'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI',
          'Segoe UI', sans-serif;
        background: #ffffff;
        border: 1px solid #d8e2dd;
        border-radius: 20px;
        box-shadow: 0 12px 28px rgba(18, 47, 38, 0.08);
        text-rendering: geometricPrecision;
      }

      .qbo-preview-shell {
        min-height: 100vh;
        display: grid;
        grid-template-rows: 3rem 1fr 4.25rem;
        background: #f6f7f7;
        color: #111827;
      }

      .qbo-preview-topbar {
        display: flex;
        align-items: center;
        gap: 1rem;
        padding: 0 0.9rem;
        background: #303234;
        color: #f9fafb;
        box-shadow: 0 1px 0 rgba(0, 0, 0, 0.28);
      }

      .qbo-preview-title {
        flex: 1;
        font-size: 1.02rem;
        font-weight: 800;
        letter-spacing: 0;
      }

      .qbo-feedback-btn {
        min-height: 2rem;
        border: 0;
        border-radius: 0.18rem;
        background: #8b8f94;
        color: #ffffff;
        padding: 0.35rem 0.8rem;
        font-size: 0.78rem;
        font-weight: 800;
        cursor: pointer;
      }

      .qbo-close-btn {
        width: 2rem;
        height: 2rem;
        border: 0;
        background: transparent;
        color: #d1d5db;
        font-size: 2rem;
        line-height: 1;
        cursor: pointer;
      }

      .qbo-close-btn:hover {
        color: #ffffff;
      }

      .qbo-preview-body {
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(21rem, 38%) minmax(42rem, 1fr);
        gap: clamp(2rem, 4vw, 4.5rem);
        padding: 3.4rem clamp(2rem, 4vw, 4.25rem) 5.25rem;
        overflow: auto;
      }

      .qbo-preview-sidebar {
        display: flex;
        flex-direction: column;
        gap: 2.85rem;
        max-width: 31rem;
      }

      .qbo-tabs {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        width: min(100%, 27.25rem);
        border: 1px solid #6f7376;
        border-radius: 999px;
        overflow: hidden;
        background: #838383;
      }

      .qbo-tab {
        min-height: 2.05rem;
        border: 0;
        border-right: 1px solid #5f6366;
        background: #808080;
        color: #ffffff;
        font-weight: 800;
        font-size: 0.78rem;
        cursor: pointer;
      }

      .qbo-tab:last-child {
        border-right: 0;
      }

      .qbo-tab-active {
        background: #ffffff;
        color: #2ca01c;
      }

      .qbo-design-list {
        display: grid;
        gap: 1.45rem;
      }

      .qbo-design-section {
        display: grid;
        gap: 0.75rem;
      }

      .qbo-design-section-open {
        padding-bottom: 0.25rem;
      }

      .qbo-design-item {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        border: 0;
        background: transparent;
        color: #5b636a;
        font-size: 1.55rem;
        font-weight: 750;
        text-align: left;
        cursor: pointer;
        padding: 0.15rem 0;
      }

      .qbo-design-item:hover {
        color: #263238;
      }

      .qbo-print-settings-row {
        align-items: flex-start;
      }

      .qbo-design-options {
        margin-left: 5.6rem;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.55rem;
        color: #4b5563;
      }

      .qbo-design-options button {
        cursor: pointer;
      }

      .qbo-choice-row button,
      .qbo-template-options button {
        min-height: 2.1rem;
        border: 1px solid #c8d1d8;
        border-radius: 999px;
        background: #ffffff;
        color: #374151;
        padding: 0.35rem 0.85rem;
        font-weight: 800;
      }

      .qbo-choice-row .qbo-option-active,
      .qbo-template-options .qbo-option-active {
        border-color: #2ca01c;
        background: #ecfdf3;
        color: #176b0b;
      }

      .qbo-template-options {
        align-items: stretch;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .qbo-template-options button {
        display: grid;
        justify-items: center;
        gap: 0.35rem;
        border-radius: 0.45rem;
        padding: 0.55rem 0.65rem;
      }

      .qbo-template-card {
        width: 3.1rem;
        height: 4rem;
        border: 1px solid #d1d9df;
        background: #ffffff;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
      }

      .qbo-template-modern {
        background:
          linear-gradient(#2ca01c 0 0) 0.55rem 0.55rem / 1.35rem 0.25rem no-repeat,
          linear-gradient(#b8ccd6 0 0) 0.55rem 1.35rem / 2rem 0.16rem no-repeat,
          linear-gradient(#e4f0f6 0 0) 0 2.05rem / 100% 0.85rem no-repeat,
          #ffffff;
      }

      .qbo-template-airy {
        background:
          linear-gradient(#2ca01c 0 0) 0 0 / 100% 0.38rem no-repeat,
          linear-gradient(#d9e6ec 0 0) 0.55rem 1.1rem / 2rem 0.18rem no-repeat,
          linear-gradient(#edf4f7 0 0) 0.55rem 2.4rem / 2.15rem 0.18rem no-repeat,
          #ffffff;
      }

      .qbo-template-classic {
        background:
          linear-gradient(#111827 0 0) 0.55rem 0.55rem / 1.5rem 0.18rem no-repeat,
          linear-gradient(#2ca01c 0 0) 0.55rem 1.1rem / 2rem 0.18rem no-repeat,
          repeating-linear-gradient(to bottom, transparent 0 0.48rem, #dbe5ea 0.48rem 0.58rem)
            0.55rem 2rem / 2rem 1.55rem no-repeat,
          #ffffff;
      }

      .qbo-template-clean {
        background:
          linear-gradient(#111827 0 0) 0.55rem 0.72rem / 1.75rem 0.16rem no-repeat,
          linear-gradient(#edf4f7 0 0) 0.55rem 1.28rem / 2.05rem 0.14rem no-repeat,
          linear-gradient(#2ca01c 0 0) 0.55rem 2.1rem / 2rem 0.18rem no-repeat,
          repeating-linear-gradient(to right, #dbe5ea 0 0.08rem, transparent 0.08rem 0.82rem)
            0.55rem 2.85rem / 2rem 0.9rem no-repeat,
          #ffffff;
      }

      .qbo-template-formal {
        background:
          linear-gradient(#2ca01c 0 0) 0 0 / 100% 0.18rem no-repeat,
          linear-gradient(#111827 0 0) center 0.72rem / 1.65rem 0.18rem no-repeat,
          linear-gradient(#dbe5ea 0 0) center 1.23rem / 2.2rem 0.12rem no-repeat,
          linear-gradient(#eef3f6 0 0) 0.45rem 2.25rem / 2.2rem 1.35rem no-repeat,
          #ffffff;
      }

      .qbo-template-bold {
        background:
          linear-gradient(#2ca01c 0 0) 0 0 / 100% 1.05rem no-repeat,
          linear-gradient(#ffffff 0 0) 0.55rem 0.42rem / 1.55rem 0.16rem no-repeat,
          linear-gradient(#111827 0 0) 0.55rem 1.7rem / 1.35rem 0.22rem no-repeat,
          linear-gradient(#dbe5ea 0 0) 0 2.55rem / 100% 0.7rem no-repeat,
          #ffffff;
      }

      .qbo-template-fresh {
        background:
          linear-gradient(#2ca01c 0 0) 0 0 / 0.34rem 100% no-repeat,
          radial-gradient(circle at 1.25rem 0.92rem, #2ca01c 0 0.36rem, transparent 0.38rem),
          linear-gradient(#111827 0 0) 1.72rem 0.72rem / 1.55rem 0.18rem no-repeat,
          linear-gradient(#e5eef2 0 0) 1.72rem 1.28rem / 1.75rem 0.14rem no-repeat,
          linear-gradient(#eef5f7 0 0) 0.72rem 2.45rem / 2.45rem 0.95rem no-repeat,
          #ffffff;
      }

      .qbo-color-options {
        gap: 0.7rem;
        max-width: 17rem;
      }

      .qbo-swatch {
        width: 2.05rem;
        height: 2.05rem;
        border: 3px solid #ffffff;
        border-radius: 999px;
        box-shadow: 0 0 0 1px #c8d1d8;
      }

      .qbo-swatch-active {
        box-shadow: 0 0 0 3px #111827;
      }

      .qbo-swatch-green {
        background: #2ca01c;
      }
      .qbo-swatch-teal {
        background: #0f766e;
      }
      .qbo-swatch-blue {
        background: #2563eb;
      }
      .qbo-swatch-navy {
        background: #17324d;
      }
      .qbo-swatch-slate {
        background: #475569;
      }
      .qbo-swatch-burgundy {
        background: #9f1239;
      }
      .qbo-swatch-gold {
        background: #b7791f;
      }
      .qbo-swatch-indigo {
        background: #4338ca;
      }
      .qbo-swatch-orange {
        background: #ea580c;
      }
      .qbo-swatch-purple {
        background: #7c3aed;
      }

      .qbo-print-settings {
        display: grid;
        gap: 0.55rem;
      }

      .qbo-preview-note {
        display: grid;
        gap: 0.4rem;
        max-width: 28rem;
        margin-top: -1rem;
        color: #5b636a;
        font-size: 1rem;
        line-height: 1.45;
      }

      .qbo-preview-note strong {
        color: #263238;
        font-size: 1.15rem;
      }

      .qbo-email-panel {
        display: grid;
        gap: 1.25rem;
        margin-top: -1rem;
        color: #263238;
      }

      .qbo-email-head {
        display: grid;
        gap: 0.35rem;
      }

      .qbo-email-head strong {
        font-size: 1.15rem;
        line-height: 1.2;
      }

      .qbo-email-head span {
        color: #5b636a;
        font-size: 0.93rem;
        line-height: 1.4;
      }

      .qbo-email-success {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.7rem 0.9rem;
        border-radius: 0.5rem;
        background: #dcfce7;
        color: #166534;
        font-weight: 700;
        font-size: 0.95rem;
      }

      .qbo-email-field {
        display: grid;
        gap: 0.5rem;
      }

      .qbo-email-field label {
        font-size: 0.85rem;
        font-weight: 700;
        color: #374151;
      }

      .qbo-email-input-row {
        display: flex;
        gap: 0.5rem;
      }

      .qbo-email-input {
        flex: 1;
        min-height: 2.5rem;
        padding: 0.5rem 0.75rem;
        border: 1px solid #c8d1d8;
        border-radius: 0.35rem;
        font-size: 0.9rem;
        color: #111827;
        background: #ffffff;
        outline: none;
      }

      .qbo-email-input:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 2px rgba(44, 160, 28, 0.15);
      }

      .qbo-email-send-btn {
        min-height: 2.5rem;
        padding: 0.5rem 1.25rem;
        border: 0;
        border-radius: 0.35rem;
        background: #2ca01c;
        color: #ffffff;
        font-weight: 800;
        font-size: 0.9rem;
        cursor: pointer;
        white-space: nowrap;
      }

      .qbo-email-send-btn:hover:not(:disabled) {
        background: #238315;
      }

      .qbo-email-send-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }

      .qbo-email-error {
        margin: 0;
        color: #dc2626;
        font-size: 0.82rem;
        font-weight: 600;
      }

      .qbo-email-info {
        display: flex;
        align-items: flex-start;
        gap: 0.45rem;
        padding: 0.65rem 0.75rem;
        border-radius: 0.4rem;
        background: #eef2ff;
        color: #4338ca;
        font-size: 0.82rem;
        line-height: 1.4;
      }

      .qbo-content-panel {
        display: grid;
        gap: 1rem;
        margin-top: -1rem;
        color: #263238;
      }

      .qbo-content-head {
        display: grid;
        gap: 0.9rem;
      }

      .qbo-content-head > div:first-child {
        display: grid;
        gap: 0.3rem;
      }

      .qbo-content-head strong {
        font-size: 1.3rem;
        line-height: 1.15;
      }

      .qbo-content-head span {
        color: #5b636a;
        font-size: 0.93rem;
        line-height: 1.4;
      }

      .qbo-content-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .qbo-content-actions button {
        min-height: 2.15rem;
        border: 1px solid #c8d1d8;
        border-radius: 999px;
        background: #ffffff;
        color: #106579;
        padding: 0.35rem 0.8rem;
        font-weight: 800;
        cursor: pointer;
      }

      .qbo-content-list {
        display: grid;
        border: 1px solid #d8e0e6;
        border-radius: 0.6rem;
        overflow: hidden;
        background: #ffffff;
      }

      .qbo-content-check {
        display: grid;
        grid-template-columns: 1.25rem 1fr;
        gap: 0.75rem;
        align-items: flex-start;
        padding: 0.85rem 0.9rem;
        border-bottom: 1px solid #e5ecef;
        cursor: pointer;
      }

      .qbo-content-check:last-child {
        border-bottom: 0;
      }

      .qbo-content-check:hover {
        background: #f8faf9;
      }

      .qbo-content-check input {
        width: 1rem;
        height: 1rem;
        margin: 0.17rem 0 0;
        accent-color: #2ca01c;
      }

      .qbo-content-check span {
        display: grid;
        gap: 0.16rem;
        min-width: 0;
      }

      .qbo-content-check strong {
        color: #1f2937;
        font-size: 0.94rem;
        line-height: 1.2;
      }

      .qbo-content-check em {
        color: #687581;
        font-size: 0.8rem;
        line-height: 1.35;
        font-style: normal;
      }

      .qbo-format-toggle {
        display: inline-flex;
        width: fit-content;
        border: 1px solid #c8d1d8;
        border-radius: 999px;
        overflow: hidden;
        background: #f8fafc;
      }

      .qbo-format-toggle button {
        min-height: 1.75rem;
        border: 0;
        border-right: 1px solid #c8d1d8;
        background: transparent;
        color: #4b5563;
        padding: 0.28rem 0.68rem;
        font-size: 0.72rem;
        font-weight: 800;
        cursor: pointer;
      }

      .qbo-format-toggle button:last-child {
        border-right: 0;
      }

      .qbo-format-toggle .qbo-format-active {
        background: #ffffff;
        color: #2ca01c;
        box-shadow: inset 0 0 0 1px rgba(44, 160, 28, 0.25);
      }

      .qbo-design-icon {
        width: 4.25rem;
        height: 4.25rem;
        flex: 0 0 auto;
        border: 1px solid #d7dde2;
        background: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #2ca01c;
        font-weight: 800;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
      }

      .qbo-template-icon::before {
        content: '';
        width: 2.45rem;
        height: 2.85rem;
        border-top: 0.32rem solid #2ca01c;
        border-bottom: 0.28rem solid #dbe5ea;
        background: linear-gradient(#dbe5ea, #dbe5ea) 0 52% / 100% 0.22rem no-repeat;
      }

      .qbo-logo-icon {
        border-style: dashed;
        font-size: 1.9rem;
        border-radius: 0.15rem;
      }

      .qbo-color-icon {
        display: grid;
        grid-template-columns: repeat(3, 0.7rem);
        grid-template-rows: repeat(2, 0.7rem);
        gap: 0.34rem;
      }

      .qbo-color-icon::before,
      .qbo-color-icon::after {
        content: '';
        width: 0.7rem;
        height: 0.7rem;
        border-radius: 999px;
        background: #f59e0b;
        box-shadow:
          1rem 0 #14b8a6,
          0 1rem #84cc16,
          1rem 1rem #c026d3;
      }

      .qbo-font-icon {
        color: #4b5563;
        font-family: Georgia, serif;
        font-size: 1.75rem;
        font-weight: 400;
      }

      .qbo-print-icon {
        background:
          linear-gradient(#b9e6f2 0 0) 0.35rem 0.35rem / 0.35rem 1.9rem no-repeat,
          linear-gradient(#b9e6f2 0 0) 1.05rem 0.35rem / 0.35rem 1.9rem no-repeat,
          linear-gradient(#b9e6f2 0 0) 1.75rem 0.35rem / 0.35rem 1.9rem no-repeat,
          #ffffff;
      }

      .qbo-paper-stage {
        min-width: 0;
        display: flex;
        align-items: flex-start;
        justify-content: flex-start;
      }

      .qbo-paper-stage .invoice-container {
        width: min(100%, 50rem);
        max-width: 50rem;
        min-height: 64rem;
        margin: 0;
        border-radius: 0;
        border: 1px solid #cfd5d9;
        box-shadow: 0 2px 5px rgba(15, 23, 42, 0.12);
        padding: 4.2rem 3.9rem;
        font-family: 'InvoiceKhmer', 'Noto Sans Khmer', Arial, sans-serif;
      }

      .qbo-paper-stage .invoice-container.invoice-thermal {
        width: 80mm;
        max-width: 80mm;
        min-height: auto;
        padding: 12px;
        border-radius: 0;
      }

      .qbo-a4-invoice {
        position: relative;
        width: min(100%, 50rem);
        max-width: 50rem;
        min-height: 64rem;
        padding: 4.15rem 3.9rem 3rem;
        background: #ffffff;
        border: 1px solid #cfd5d9;
        box-shadow: 0 2px 5px rgba(15, 23, 42, 0.12);
        color: #1f2933;
        font-family: Arial, 'InvoiceKhmer', 'Noto Sans Khmer', sans-serif;
        font-size: 0.72rem;
        line-height: 1.35;
      }

      .invoice-theme-green {
        --invoice-accent: #2ca01c;
        --invoice-accent-soft: #e4f5e0;
        --invoice-heading: #2f7f96;
      }

      .invoice-theme-teal {
        --invoice-accent: #0f766e;
        --invoice-accent-soft: #dff5f2;
        --invoice-heading: #0f766e;
      }

      .invoice-theme-blue {
        --invoice-accent: #2563eb;
        --invoice-accent-soft: #e7efff;
        --invoice-heading: #1d4ed8;
      }

      .invoice-theme-navy {
        --invoice-accent: #17324d;
        --invoice-accent-soft: #e8eef4;
        --invoice-heading: #17324d;
      }

      .invoice-theme-slate {
        --invoice-accent: #475569;
        --invoice-accent-soft: #eef2f6;
        --invoice-heading: #334155;
      }

      .invoice-theme-burgundy {
        --invoice-accent: #9f1239;
        --invoice-accent-soft: #fde8ee;
        --invoice-heading: #881337;
      }

      .invoice-theme-gold {
        --invoice-accent: #b7791f;
        --invoice-accent-soft: #fff4d6;
        --invoice-heading: #8a5a12;
      }

      .invoice-theme-indigo {
        --invoice-accent: #4338ca;
        --invoice-accent-soft: #ecebff;
        --invoice-heading: #3730a3;
      }

      .invoice-theme-orange {
        --invoice-accent: #ea580c;
        --invoice-accent-soft: #fff0e6;
        --invoice-heading: #c2410c;
      }

      .invoice-theme-purple {
        --invoice-accent: #7c3aed;
        --invoice-accent-soft: #f0e9ff;
        --invoice-heading: #6d28d9;
      }

      .invoice-template-airy {
        padding-top: 3.4rem;
      }

      .invoice-template-airy .qbo-a4-header {
        padding-bottom: 1rem;
        border-bottom: 0.22rem solid var(--invoice-accent);
      }

      .invoice-template-classic {
        border-top: 0.45rem solid var(--invoice-accent);
      }

      .invoice-template-classic .qbo-a4-lines thead {
        background: #f3f4f6;
        border-top: 2px solid var(--invoice-accent);
        border-bottom: 1px solid #cfd5d9;
      }

      .invoice-template-classic .qbo-a4-lines {
        border-color: #aeb9c2;
      }

      .invoice-template-clean {
        padding-top: 3.7rem;
        box-shadow: none;
      }

      .invoice-template-clean .qbo-a4-header {
        padding-bottom: 1.25rem;
        border-bottom: 1px solid #dbe3e8;
      }

      .invoice-template-clean .qbo-a4-lines thead {
        background: transparent;
        border-top: 2px solid var(--invoice-accent);
        border-bottom: 1px solid #cfd5d9;
      }

      .invoice-template-clean .qbo-a4-lines {
        border-radius: 0;
        box-shadow: none;
      }

      .invoice-template-formal .qbo-a4-header {
        justify-content: center;
        text-align: center;
        padding-bottom: 1.35rem;
        border-bottom: 1px double #aeb9c2;
      }

      .invoice-template-formal .qbo-a4-logo {
        display: none;
      }

      .invoice-template-formal .qbo-a4-title-row h1 {
        color: #111827;
        letter-spacing: 0.08em;
      }

      .invoice-template-formal .qbo-a4-lines thead {
        background: #f6f7f8;
        border-top: 1px solid #aeb9c2;
        border-bottom: 1px solid #aeb9c2;
      }

      .invoice-template-formal .qbo-a4-lines {
        border-color: #aeb9c2;
        border-radius: 0;
      }

      .invoice-template-bold {
        padding-top: 3.25rem;
      }

      .invoice-template-bold .qbo-a4-header {
        margin: -3.25rem -3.9rem 2.3rem;
        padding: 1.6rem 3.9rem;
        background: var(--invoice-accent);
        color: #ffffff;
      }

      .invoice-template-bold .qbo-a4-business,
      .invoice-template-bold .qbo-a4-business-lines,
      .invoice-template-bold .qbo-a4-logo {
        color: #ffffff;
      }

      .invoice-template-bold .qbo-a4-logo {
        border-color: rgba(255, 255, 255, 0.8);
        background: rgba(255, 255, 255, 0.14);
      }

      .invoice-template-bold .qbo-a4-lines thead {
        background: var(--invoice-accent);
        color: #ffffff;
        border-bottom: 0;
      }

      .invoice-template-bold .qbo-a4-lines {
        border-color: var(--invoice-accent);
      }

      .invoice-template-bold .qbo-a4-lines th {
        border-color: rgba(255, 255, 255, 0.35);
        color: #ffffff;
      }

      .invoice-template-fresh {
        border-left: 0.55rem solid var(--invoice-accent);
        padding-left: 3.35rem;
      }

      .invoice-template-fresh .qbo-a4-logo {
        border-radius: 999px;
        background: var(--invoice-accent);
        color: #ffffff;
      }

      .invoice-template-fresh .qbo-a4-title-row {
        border-top: 1px solid #dbe3e8;
        padding-top: 1.2rem;
      }

      .invoice-template-fresh .qbo-a4-lines thead {
        background: var(--invoice-accent-soft);
        border-bottom: 2px solid var(--invoice-accent);
      }

      .invoice-template-fresh .qbo-a4-lines {
        border-left: 3px solid var(--invoice-accent);
      }

      .invoice-font-serif {
        font-family: Georgia, 'Times New Roman', 'InvoiceKhmer', serif;
      }

      .invoice-font-serif .qbo-a4-business,
      .invoice-font-serif .qbo-a4-title-row h1 {
        font-family: Georgia, 'Times New Roman', 'InvoiceKhmer', serif;
      }

      .invoice-font-compact {
        font-size: 0.66rem;
        line-height: 1.25;
      }

      .qbo-a4-header {
        display: flex;
        align-items: flex-start;
        justify-content: flex-start;
        gap: 2rem;
        margin-bottom: 3rem;
      }

      .qbo-a4-company-block {
        min-width: 0;
      }

      .qbo-a4-business {
        margin-bottom: 0.45rem;
        color: #111827;
        font-size: 0.9rem;
        font-weight: 800;
      }

      .qbo-a4-business-lines,
      .qbo-a4-muted {
        color: #4b5563;
        font-size: 0.64rem;
      }

      .qbo-a4-logo {
        width: 4.3rem;
        height: 3.8rem;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.2rem;
        border: 1px solid #d1d9df;
        background: var(--invoice-accent-soft);
        color: var(--invoice-accent);
        font-size: 1.25rem;
        font-weight: 900;
        letter-spacing: 0.02em;
        text-transform: uppercase;
      }

      .qbo-a4-logo-block {
        background: var(--invoice-accent);
        color: #ffffff;
        border-color: var(--invoice-accent);
      }

      .qbo-a4-logo-img {
        max-height: 4rem;
        max-width: 12rem;
        object-fit: contain;
        display: block;
      }

      .qbo-a4-title-row {
        display: grid;
        grid-template-columns: minmax(18rem, 1fr) minmax(14rem, auto);
        gap: 2rem;
        margin-bottom: 2.9rem;
      }

      .qbo-a4-title-row h1 {
        margin: 0 0 1.1rem;
        color: var(--invoice-heading);
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: 0.01em;
      }

      .qbo-a4-bill-label,
      .qbo-a4-meta dt {
        color: #88939b;
        font-weight: 800;
        text-transform: uppercase;
      }

      .qbo-a4-bill-name {
        margin-top: 0.3rem;
        color: #111827;
        font-weight: 800;
      }

      .qbo-a4-meta {
        display: grid;
        gap: 0.2rem;
        margin: 1.65rem 0 0;
      }

      .qbo-a4-meta div {
        display: grid;
        grid-template-columns: 7.5rem 1fr;
        gap: 0.8rem;
      }

      .qbo-a4-meta dd {
        margin: 0;
        color: #111827;
        font-weight: 800;
      }

      .qbo-a4-lines {
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
        margin-bottom: 2.2rem;
        border: 1px solid #d5dde3;
        border-radius: 0.3rem;
        overflow: hidden;
        box-shadow: 0 1px 0 rgba(15, 23, 42, 0.03);
      }

      .qbo-a4-lines thead {
        background: var(--invoice-accent-soft);
        color: #6f8593;
      }

      .qbo-a4-lines th {
        padding: 0.48rem 0.55rem;
        text-align: left;
        font-size: 0.65rem;
        font-weight: 800;
        text-transform: uppercase;
        border-right: 1px solid #d5dde3;
        border-bottom: 1px solid #d5dde3;
      }

      .qbo-a4-lines td {
        padding: 0.78rem 0.55rem;
        vertical-align: top;
        border-right: 1px solid #e1e7eb;
        border-bottom: 1px solid #edf1f3;
        color: #111827;
      }

      .qbo-a4-lines th:last-child,
      .qbo-a4-lines td:last-child {
        border-right: 0;
      }

      .qbo-a4-lines tbody tr:last-child td {
        border-bottom: 0;
      }

      .qbo-a4-lines tbody tr:nth-child(even) td {
        background: #fbfcfd;
      }

      .qbo-a4-number {
        text-align: right !important;
        white-space: nowrap;
      }

      .qbo-a4-message {
        width: 50%;
        margin-top: 1.5rem;
        padding-top: 1.45rem;
        border-top: 1px dashed #d1d5db;
        color: #4b5563;
        font-size: 0.65rem;
      }

      .qbo-a4-total-panel {
        width: min(100%, 19rem);
        margin: -2.5rem 0 2.4rem auto;
        display: grid;
        gap: 0.45rem;
      }

      .qbo-a4-total-row,
      .qbo-a4-balance-row {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 1rem;
        align-items: baseline;
        color: #7b838a;
      }

      .qbo-a4-total-row strong,
      .qbo-a4-balance-row strong {
        color: #111827;
        font-weight: 800;
      }

      .qbo-a4-balance-row {
        margin-top: 1.05rem;
        padding-top: 1rem;
        border-top: 1px dashed #d1d5db;
        color: #5b636a;
        font-weight: 800;
      }

      .qbo-a4-balance-row strong {
        font-size: 1.15rem;
      }

      .qbo-a4-tax-summary {
        margin-top: 1.2rem;
      }

      .qbo-a4-payment-summary {
        clear: both;
        margin: 1.25rem 0 1.5rem;
        padding: 0.8rem 0;
        border-top: 1px dashed #d1d5db;
        border-bottom: 1px dashed #d1d5db;
      }

      .qbo-a4-section-title {
        margin-bottom: 0.55rem;
        color: var(--invoice-heading);
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
      }

      .qbo-a4-payment-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.75rem;
        margin-bottom: 0.7rem;
      }

      .qbo-a4-payment-grid div {
        display: grid;
        gap: 0.16rem;
      }

      .qbo-a4-payment-grid span {
        color: #88939b;
        font-size: 0.58rem;
        font-weight: 800;
        text-transform: uppercase;
      }

      .qbo-a4-payment-grid strong {
        color: #111827;
        font-weight: 800;
      }

      .qbo-a4-payments-table {
        width: 100%;
        border-collapse: collapse;
      }

      .qbo-a4-payments-table thead {
        background: #f0f6f8;
        color: #6f8593;
      }

      .qbo-a4-payments-table th,
      .qbo-a4-payments-table td {
        padding: 0.42rem 0.55rem;
        text-align: left;
        font-size: 0.62rem;
      }

      .qbo-a4-payments-table td {
        color: #111827;
        border-top: 1px solid #edf2f4;
      }

      .qbo-a4-tax-title {
        color: var(--invoice-heading);
        font-weight: 800;
        font-size: 0.68rem;
        margin-bottom: 0.35rem;
      }

      .qbo-a4-tax-head,
      .qbo-a4-tax-row {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 1rem;
        padding: 0.42rem 0.55rem;
        text-align: right;
      }

      .qbo-a4-tax-head {
        background: var(--invoice-accent-soft);
        color: #6f8593;
        font-weight: 800;
      }

      .qbo-a4-qr-summary {
        width: min(100%, 18rem);
        margin: 1.2rem 0 0 auto;
        padding-top: 1rem;
        border-top: 1px dashed #d1d5db;
      }

      .qbo-a4-qr-card {
        display: grid;
        justify-items: center;
        gap: 0.35rem;
        color: #5b636a;
        font-size: 0.62rem;
        text-align: center;
      }

      .qbo-a4-qr-card img {
        width: 5.75rem;
        height: 5.75rem;
        object-fit: contain;
        border: 1px solid #dce5e9;
        border-radius: 0.35rem;
        background: #ffffff;
        padding: 0.25rem;
      }

      .qbo-a4-qr-badge {
        color: #111827;
        font-weight: 900;
        letter-spacing: 0.08em;
      }

      .qbo-a4-page-footer {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 1.55rem;
        text-align: center;
        color: #9ca3af;
        font-size: 0.7rem;
      }

      .qbo-paper-stage .receipt-header {
        border: 0;
        border-radius: 0;
        background: transparent;
        padding: 0;
        margin-bottom: 2.4rem;
      }

      .qbo-paper-stage .business-name {
        font-size: 1rem;
        letter-spacing: 0;
      }

      .qbo-paper-stage .receipt-badge {
        background: transparent;
        color: #2f7f96;
        padding: 0;
        border-radius: 0;
        font-size: 0.9rem;
        letter-spacing: 0;
        text-transform: none;
      }

      .qbo-paper-stage .receipt-status-chip,
      .qbo-paper-stage .customer-header,
      .qbo-paper-stage .delivery-header {
        border-radius: 0;
      }

      .qbo-paper-stage .items-section .table-header {
        background: #dcecf4;
        color: #50606c;
        border: 1px solid #c9d7de;
        border-bottom: 0;
        padding: 0.42rem 0.65rem;
      }

      .qbo-paper-stage .item-row {
        padding: 0.5rem 0.65rem;
      }

      .qbo-paper-stage .totals-section {
        margin-left: auto;
        width: min(100%, 18rem);
      }

      .qbo-paper-stage .print-actions {
        display: none;
      }

      .qbo-preview-footer {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 1rem;
        min-height: 4.25rem;
        padding: 0 1.6rem;
        background: #ffffff;
        border-top: 1px solid #e5e7eb;
        box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.08);
      }

      .qbo-preview-pdf-btn,
      .qbo-preview-print-btn,
      .qbo-preview-done-btn {
        min-height: 2.35rem;
        border-radius: 999px;
        padding: 0.45rem 1.55rem;
        font-size: 0.9rem;
        font-weight: 800;
        cursor: pointer;
      }

      .qbo-preview-pdf-btn {
        border: 1px solid #6b7280;
        background: #ffffff;
        color: #1f2937;
      }

      .qbo-preview-print-btn {
        border: 1px solid #6b7280;
        background: #ffffff;
        color: #1f2937;
      }

      .qbo-preview-done-btn {
        border: 0;
        background: #2ca01c;
        color: #ffffff;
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
        color: var(--invoice-accent, #22312c);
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
        background: var(--invoice-accent-soft, #f3f4f6);
        color: var(--invoice-accent, #111827);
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
        border: 1px solid #d5dde3;
        border-radius: 10px;
        overflow: hidden;
        background: #ffffff;
      }

      .table-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: bold;
        font-size: 12px;
        padding: 9px 10px;
        border-bottom: 1px solid #d5dde3;
        margin-bottom: 0;
        background: var(--invoice-accent-soft, #f2f7f4);
        color: #50606c;
      }

      .invoice-template-airy.invoice-container {
        border-top: 6px solid var(--invoice-accent);
        border-radius: 0;
      }

      .invoice-template-classic.invoice-container {
        border-radius: 0;
        box-shadow: none;
      }

      .invoice-template-clean.invoice-container {
        border-radius: 0.2rem;
        box-shadow: none;
        border-color: #bfcbd4;
      }

      .invoice-template-formal.invoice-container {
        border-radius: 0;
        border-top: 4px double var(--invoice-accent);
        box-shadow: none;
      }

      .invoice-template-bold.invoice-container .receipt-header {
        margin: -18px -18px 18px;
        padding: 18px;
        border-radius: 0;
        background: var(--invoice-accent);
        color: #ffffff;
      }

      .invoice-template-bold.invoice-container .business-name,
      .invoice-template-bold.invoice-container .business-details,
      .invoice-template-bold.invoice-container .receipt-number {
        color: #ffffff;
      }

      .invoice-template-bold.invoice-container .receipt-badge,
      .invoice-template-bold.invoice-container .receipt-status-chip {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
      }

      .invoice-template-fresh.invoice-container {
        border-left: 6px solid var(--invoice-accent);
        border-radius: 0 16px 16px 0;
      }

      .invoice-font-serif.invoice-container {
        font-family: Georgia, 'Times New Roman', 'InvoiceKhmer', serif;
      }

      .invoice-font-compact.invoice-container {
        font-size: 11px;
      }

      .item-col {
        flex: 1;
        text-align: left;
        min-width: 0;
      }

      .qty-col {
        width: 60px;
        text-align: center;
        padding-left: 8px;
        border-left: 1px solid #d5dde3;
      }

      .price-col {
        width: 70px;
        text-align: right;
        padding-left: 8px;
        border-left: 1px solid #d5dde3;
      }

      .total-col {
        width: 70px;
        text-align: right;
        padding-left: 8px;
        border-left: 1px solid #d5dde3;
      }

      .item-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding: 8px 10px;
        border-bottom: 1px solid #edf1f3;
        min-height: 24px;
      }

      .item-row:nth-child(even) {
        background: #fbfcfd;
      }

      .item-row:last-child {
        border-bottom: none;
      }

      .item-info {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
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
        padding-left: 8px;
        border-left: 1px solid #edf1f3;
      }

      .item-price {
        width: 70px;
        text-align: right;
        font-size: 12px;
        padding-left: 8px;
        border-left: 1px solid #edf1f3;
      }

      .item-total {
        width: 70px;
        text-align: right;
        font-size: 12px;
        font-weight: bold;
        padding-left: 8px;
        border-left: 1px solid #edf1f3;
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

      .print-btn,
      .back-btn {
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
        @page {
          size: A4;
          margin: 0;
        }

        /* Hide everything except the receipt */
        body * {
          visibility: hidden;
        }

        /* Show only the invoice container and its contents */
        .qbo-a4-invoice,
        .qbo-a4-invoice *,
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

        .qbo-preview-topbar,
        .qbo-preview-sidebar,
        .qbo-preview-footer {
          display: none !important;
        }

        .qbo-preview-shell,
        .qbo-preview-body,
        .qbo-paper-stage {
          display: block !important;
          min-height: auto !important;
          padding: 0 !important;
          margin: 0 !important;
          overflow: visible !important;
          background: #ffffff !important;
        }

        .qbo-a4-invoice {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 210mm !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          margin: 0 !important;
          padding: 24mm 18mm 18mm !important;
          border: 0 !important;
          box-shadow: none !important;
          background: #ffffff !important;
          font-family:
            'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI',
            Arial, sans-serif !important;
          color: #1f2933 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        /* Hide any navigation, sidebars, headers, footers globally */
        nav,
        aside,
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
          font-family:
            'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI',
            'Segoe UI', sans-serif !important;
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
          border: 1px solid #d5dde3 !important;
          border-radius: 0 !important;
          overflow: hidden !important;
        }

        .table-header {
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
          font-weight: bold !important;
          font-size: 10px !important;
          padding: 5px 6px !important;
          border-bottom: 1px solid #d5dde3 !important;
          margin-bottom: 0 !important;
          background: #f2f7f4 !important;
        }

        .item-col {
          flex: 1 !important;
          text-align: left !important;
        }

        .qty-col {
          width: 50px !important;
          text-align: center !important;
          padding-left: 5px !important;
          border-left: 1px solid #d5dde3 !important;
        }

        .price-col {
          width: 60px !important;
          text-align: right !important;
          padding-left: 5px !important;
          border-left: 1px solid #d5dde3 !important;
        }

        .total-col {
          width: 60px !important;
          text-align: right !important;
          padding-left: 5px !important;
          border-left: 1px solid #d5dde3 !important;
        }

        .item-row {
          display: flex !important;
          justify-content: space-between !important;
          align-items: flex-start !important;
          padding: 4px 6px !important;
          border-bottom: 1px solid #edf1f3 !important;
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
          padding-left: 5px !important;
          border-left: 1px solid #edf1f3 !important;
        }

        .item-price {
          width: 60px !important;
          text-align: right !important;
          font-size: 10px !important;
          padding-left: 5px !important;
          border-left: 1px solid #edf1f3 !important;
        }

        .item-total {
          width: 60px !important;
          text-align: right !important;
          font-size: 10px !important;
          font-weight: bold !important;
          padding-left: 5px !important;
          border-left: 1px solid #edf1f3 !important;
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
    `,
  ],
})
export class InvoicePageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private settingsData = inject(SettingsDataService);
  private readonly designStorageKey = 'kaknnea.invoice.preview.design.v1';

  receipt = signal<Receipt | null>(null);
  thermal = signal(false);
  previewPrintFormat = signal<PreviewPrintFormat>('A4');
  autoPrint = signal(false);
  previewTab = signal<PreviewTab>('DESIGN');
  activeDesignPanel = signal<DesignPanel>('TEMPLATE');
  invoiceTemplate = signal<InvoiceTemplate>('MODERN');
  logoMode = signal<LogoMode>('INITIALS');
  colorTheme = signal<ColorTheme>('GREEN');
  fontTheme = signal<FontTheme>('SANS');
  contentOptions = signal<ContentOptions>({ ...DEFAULT_CONTENT_OPTIONS });
  loading = signal(true);
  errorMessage = signal('');
  khrPerUsd = signal(4100);
  khqrImageUrl = signal<string | null>(null);
  showKhqr = signal(true);
  thermalSetByUrl = false;
  emailAddress = signal('');
  emailSending = signal(false);
  emailSent = signal(false);
  emailError = signal('');

  ngOnInit() {
    this.loadDesignPreference();
    const id = this.route.snapshot.params['id'];
    const saleId = Number(id);
    const thermalParam = this.route.snapshot.queryParamMap.get('thermal');
    if (thermalParam !== null) {
      this.thermalSetByUrl = true;
      this.thermal.set(thermalParam === 'true');
      this.previewPrintFormat.set(thermalParam === 'true' ? 'TERMINAL' : 'A4');
    }
    this.autoPrint.set(this.route.snapshot.queryParamMap.get('autoprint') === 'true');
    if (id) {
      if (!Number.isFinite(saleId) || saleId <= 0) {
        this.loading.set(false);
        this.errorMessage.set(this.t('invoice.error_invalid_id'));
        return;
      }
      this.loadReceipt(saleId);
    }
    this.loadExchangeRate();
    this.loadSettings();
  }

  toggleDesignPanel(panel: DesignPanel) {
    this.activeDesignPanel.set(this.activeDesignPanel() === panel ? panel : panel);
  }

  setInvoiceTemplate(template: InvoiceTemplate) {
    this.invoiceTemplate.set(template);
    this.saveDesignPreference();
  }

  setLogoMode(mode: LogoMode) {
    this.logoMode.set(mode);
    this.saveDesignPreference();
  }

  setColorTheme(theme: ColorTheme) {
    this.colorTheme.set(theme);
    this.saveDesignPreference();
  }

  setFontTheme(theme: FontTheme) {
    this.fontTheme.set(theme);
    this.saveDesignPreference();
  }

  showContent(field: ContentField): boolean {
    return this.contentOptions()[field] !== false;
  }

  toggleContentField(field: ContentField) {
    this.contentOptions.update(options => ({
      ...options,
      [field]: !options[field],
    }));
    this.saveDesignPreference();
  }

  setAllContentFields(value: boolean) {
    this.contentOptions.set({
      COMPANY_DETAILS: value,
      CUSTOMER_DETAILS: value,
      DATES: value,
      ITEM_UNIT: value,
      ITEM_RATE: value,
      TAX: value,
      PAYMENTS: value,
      BALANCE: value,
      QR: value,
      FOOTER: value,
    });
    this.saveDesignPreference();
  }

  setOptionalContentFields(value: boolean) {
    this.contentOptions.update(options => ({
      ...options,
      ITEM_UNIT: value,
      ITEM_RATE: value,
      TAX: value,
      PAYMENTS: value,
      BALANCE: value,
      QR: value,
      FOOTER: value,
    }));
    this.saveDesignPreference();
  }

  invoiceDocumentClasses(): string[] {
    return [
      `invoice-template-${this.invoiceTemplate().toLowerCase()}`,
      `invoice-theme-${this.colorTheme().toLowerCase()}`,
      `invoice-font-${this.fontTheme().toLowerCase()}`,
    ];
  }

  logoPreviewText(): string {
    const name = this.receipt()?.businessName || 'KAKNNEA';
    const words = name
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const initials = words
      .slice(0, 2)
      .map(word => word.charAt(0))
      .join('');
    return (initials || 'K').toUpperCase();
  }

  private loadDesignPreference() {
    try {
      const raw = localStorage.getItem(this.designStorageKey);
      if (!raw) {
        return;
      }
      const saved = JSON.parse(raw) as Partial<{
        invoiceTemplate: InvoiceTemplate;
        logoMode: LogoMode;
        colorTheme: ColorTheme;
        fontTheme: FontTheme;
        printFormat: PreviewPrintFormat;
        contentOptions: Partial<ContentOptions>;
      }>;
      if (this.isInvoiceTemplate(saved.invoiceTemplate)) {
        this.invoiceTemplate.set(saved.invoiceTemplate);
      }
      if (this.isLogoMode(saved.logoMode)) {
        this.logoMode.set(saved.logoMode);
      }
      if (this.isColorTheme(saved.colorTheme)) {
        this.colorTheme.set(saved.colorTheme);
      }
      if (this.isFontTheme(saved.fontTheme)) {
        this.fontTheme.set(saved.fontTheme);
      }
      if (saved.printFormat === 'A4' || saved.printFormat === 'TERMINAL') {
        this.previewPrintFormat.set(saved.printFormat);
        this.thermal.set(saved.printFormat === 'TERMINAL');
      }
      this.contentOptions.set(this.sanitizeContentOptions(saved.contentOptions));
    } catch {
      localStorage.removeItem(this.designStorageKey);
    }
  }

  private saveDesignPreference() {
    localStorage.setItem(
      this.designStorageKey,
      JSON.stringify({
        invoiceTemplate: this.invoiceTemplate(),
        logoMode: this.logoMode(),
        colorTheme: this.colorTheme(),
        fontTheme: this.fontTheme(),
        printFormat: this.previewPrintFormat(),
        contentOptions: this.contentOptions(),
      })
    );
  }

  private sanitizeContentOptions(value: Partial<ContentOptions> | undefined): ContentOptions {
    if (!value || typeof value !== 'object') {
      return { ...DEFAULT_CONTENT_OPTIONS };
    }
    return (Object.keys(DEFAULT_CONTENT_OPTIONS) as ContentField[]).reduce(
      (options, field) => {
        options[field] =
          typeof value[field] === 'boolean'
            ? Boolean(value[field])
            : DEFAULT_CONTENT_OPTIONS[field];
        return options;
      },
      { ...DEFAULT_CONTENT_OPTIONS }
    );
  }

  private isInvoiceTemplate(value: unknown): value is InvoiceTemplate {
    return (
      value === 'MODERN' ||
      value === 'AIRY' ||
      value === 'CLASSIC' ||
      value === 'CLEAN' ||
      value === 'FORMAL' ||
      value === 'BOLD' ||
      value === 'FRESH'
    );
  }

  private isLogoMode(value: unknown): value is LogoMode {
    return value === 'INITIALS' || value === 'BLOCK' || value === 'IMAGE' || value === 'NONE';
  }

  private isColorTheme(value: unknown): value is ColorTheme {
    return (
      value === 'GREEN' ||
      value === 'TEAL' ||
      value === 'BLUE' ||
      value === 'NAVY' ||
      value === 'SLATE' ||
      value === 'BURGUNDY' ||
      value === 'GOLD' ||
      value === 'INDIGO' ||
      value === 'ORANGE' ||
      value === 'PURPLE'
    );
  }

  private isFontTheme(value: unknown): value is FontTheme {
    return value === 'SANS' || value === 'SERIF' || value === 'COMPACT';
  }

  private loadSettings() {
    // Load general settings for showKhqr toggle + default receipt format
    this.settingsData.getGeneral().subscribe({
      next: s => {
        this.showKhqr.set(s?.showKhqr !== false);
        // Only apply the setting default when URL doesn't explicitly set thermal
        if (!this.thermalSetByUrl && this.autoPrint()) {
          this.thermal.set(s?.defaultReceiptFormat === 'THERMAL');
          this.previewPrintFormat.set(s?.defaultReceiptFormat === 'THERMAL' ? 'TERMINAL' : 'A4');
        }
      },
      error: () => {},
    });
    // Load company profile for KHQR image + exchange rate
    this.settingsData.getCompanyProfile().subscribe({
      next: profile => {
        if (profile?.khqrImageUrl) {
          this.khqrImageUrl.set(profile.khqrImageUrl);
        }
      },
      error: () => {},
    });
  }

  private loadExchangeRate() {
    this.settingsData.listCurrencies({ page: 0, size: 50 }).subscribe({
      next: res => {
        const list = (res as any)?.content ?? res ?? [];
        // Find KHR currency — its exchangeRate = how many KHR per 1 USD
        const khr = list.find((c: any) => c.code === 'KHR' && c.active !== false);
        if (khr?.exchangeRate && khr.exchangeRate > 1) {
          this.khrPerUsd.set(khr.exchangeRate);
        }
      },
      error: () => {
        /* keep default 4100 */
      },
    });
  }

  shouldShowQrSection(): boolean {
    if (!this.showKhqr()) {
      return false;
    }
    return Boolean(this.khqrImageUrl());
  }

  setPrintFormat(format: PreviewPrintFormat) {
    this.previewPrintFormat.set(format);
    this.thermal.set(format === 'TERMINAL');
    this.saveDesignPreference();
  }

  isTerminalPreview() {
    return this.thermal() || this.previewPrintFormat() === 'TERMINAL';
  }

  isEstimateDocument(): boolean {
    if (this.route.snapshot.routeConfig?.path === 'estimates/:id/preview') {
      return true;
    }
    const receipt = this.receipt();
    if (!receipt) return false;
    const status = String(receipt.status || '').toUpperCase();
    return status.startsWith('ESTIMATE') || status === 'DRAFT';
  }

  isSaleReceiptDocument(): boolean {
    const receipt = this.receipt();
    if (this.route.snapshot.routeConfig?.path === 'sales-receipts/:id') {
      return true;
    }
    if (!receipt) {
      return false;
    }
    const status = String(receipt.status || '').toUpperCase();
    const total = Number(receipt.total || 0);
    const paid = Number(receipt.paidAmount || 0);
    if (status === 'CREDIT' || paid < total) {
      return false;
    }
    return ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'VOID'].includes(status) || paid >= total;
  }

  documentTitle(): string {
    if (this.isEstimateDocument()) return 'QUOTATION';
    return this.isSaleReceiptDocument() ? 'SALE RECEIPT' : 'INVOICE';
  }

  documentNumberLabel(): string {
    if (this.isEstimateDocument()) return 'QUOTATION#';
    return this.isSaleReceiptDocument() ? 'SALE RECEIPT#' : 'INVOICE#';
  }

  displayDocumentNumber(): string {
    const receipt = this.receipt();
    const raw = receipt?.saleNumber || `${receipt?.saleId || ''}`;
    if (this.isEstimateDocument()) {
      return this.documentNumberFrom(raw, receipt?.saleId, 'QTN');
    }
    return this.isSaleReceiptDocument()
      ? this.documentNumberFrom(raw, receipt?.saleId, 'SR')
      : this.documentNumberFrom(raw, receipt?.saleId, 'INV');
  }

  private documentNumberFrom(
    raw: string,
    id: number | string | null | undefined,
    prefix: 'INV' | 'SR' | 'QTN'
  ): string {
    const value = String(raw || '').trim();
    const numericId = Number(id || value.replace(/\D/g, ''));
    const fallback = Number.isFinite(numericId) && numericId > 0 ? numericId : 0;
    if (!value || /^(INV|SALE|SR)-\d+$/i.test(value) || /^\d+$/.test(value)) {
      return `${prefix}-${String(fallback).padStart(5, '0')}`;
    }
    if (/^(INV|SALE|SR)-\d{4}-\d+$/i.test(value)) {
      return `${prefix}-${String(fallback).padStart(5, '0')}`;
    }
    return value;
  }

  previewEditorTitle(): string {
    if (this.isEstimateDocument()) return 'Edit quotation — send to customer for approval';
    return this.isSaleReceiptDocument()
      ? 'Edit sale receipts for paid sales'
      : this.t('invoice.preview_title');
  }

  a4FormatLabel(): string {
    if (this.isEstimateDocument()) return 'A4 quotation';
    return this.isSaleReceiptDocument() ? 'A4 sale receipt' : this.t('invoice.format_a4');
  }

  hasPaymentReceived(): boolean {
    return Number(this.receipt()?.paidAmount || 0) > 0;
  }

  hasPaymentDocumentDetails(): boolean {
    const receipt = this.receipt();
    return Number(receipt?.paidAmount || 0) > 0 || Boolean(receipt?.payments?.length);
  }

  loadReceipt(saleId: number) {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api.get<Receipt>(`/api/pos/sales/${saleId}/receipt`).subscribe({
      next: receipt => {
        this.receipt.set(receipt);
        this.loading.set(false);
        if (this.autoPrint()) {
          this.waitForFontsAndPrint();
        }
      },
      error: error => {
        console.error('Error loading receipt:', error);
        this.loading.set(false);
        const status = error?.status ? ` (${error.status})` : '';
        this.errorMessage.set(
          error?.error?.message || `Failed to load receipt #${saleId}${status}`
        );
      },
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

  printHtml() {
    const targetSelector = this.isTerminalPreview() ? '.invoice-container' : '.qbo-a4-invoice';
    const printTarget = document.querySelector<HTMLElement>(targetSelector);
    if (!printTarget) {
      this.errorMessage.set('Nothing to print');
      return;
    }

    const popup = window.open('', '_blank', 'width=960,height=900');
    if (!popup) {
      this.errorMessage.set('Unable to open print window');
      return;
    }

    const origin = window.location.origin;
    const pageSize = this.isTerminalPreview() ? '80mm auto' : 'A4';
    const pagePadding = this.isTerminalPreview() ? '4mm' : '0';
    const bodyWidth = this.isTerminalPreview() ? '80mm' : '210mm';
    const bodyBackground = this.isTerminalPreview() ? '#ffffff' : '#f3f4f6';
    const documentClass = this.isTerminalPreview() ? 'print-terminal' : 'print-a4';
    const accent =
      getComputedStyle(printTarget).getPropertyValue('--invoice-accent').trim() || '#2ca01c';
    const accentSoft =
      getComputedStyle(printTarget).getPropertyValue('--invoice-accent-soft').trim() || '#e4f5e0';
    const heading =
      getComputedStyle(printTarget).getPropertyValue('--invoice-heading').trim() || accent;
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map(node => node.outerHTML)
      .join('\n');

    popup.document.open();
    popup.document.write(`<!doctype html>
	      <html>
	        <head>
	          <meta charset="UTF-8">
	          <title>${this.documentTitle()} Print</title>
	          <base href="${origin}/">
	          ${styles}
	          <style>
	            @font-face {
	              font-family: 'InvoiceKhmer';
	              src: url('${origin}/assets/fonts/NotoSansKhmer-Regular.ttf') format('truetype');
	              font-weight: 400;
	              font-style: normal;
	            }
	            @font-face {
	              font-family: 'InvoiceKhmer';
	              src: url('${origin}/assets/fonts/NotoSansKhmer-Medium.ttf') format('truetype');
	              font-weight: 500;
	              font-style: normal;
	            }
	            @font-face {
	              font-family: 'InvoiceKhmer';
	              src: url('${origin}/assets/fonts/NotoSansKhmer-Bold.ttf') format('truetype');
	              font-weight: 700;
	              font-style: normal;
	            }
	            @page { size: ${pageSize}; margin: ${pagePadding}; }
	            html, body {
	              margin: 0;
	              min-height: 100%;
	              background: ${bodyBackground};
	              --invoice-accent: ${accent};
	              --invoice-accent-soft: ${accentSoft};
	              --invoice-heading: ${heading};
	              font-family: 'InvoiceKhmer', 'Noto Sans Khmer', 'Khmer OS System', 'Khmer UI', 'Leelawadee UI', 'Segoe UI', sans-serif;
	              -webkit-print-color-adjust: exact;
	              print-color-adjust: exact;
	              visibility: visible !important;
	            }
	            body * {
	              visibility: visible !important;
	            }
	            body {
	              width: ${bodyWidth};
	              margin: 0 auto;
	              padding-top: ${this.isTerminalPreview() ? '72px' : '72px'};
	            }
	            .print-toolbar {
	              position: fixed;
	              top: 0;
	              left: 0;
	              right: 0;
	              z-index: 9999;
	              display: flex;
	              align-items: center;
	              justify-content: flex-end;
	              gap: 12px;
	              min-height: 56px;
	              padding: 8px 18px;
	              background: #202124;
	              box-shadow: 0 2px 12px rgba(0, 0, 0, 0.18);
	              box-sizing: border-box;
	            }
	            .print-toolbar button {
	              min-height: 38px;
	              border-radius: 999px;
	              padding: 0 22px;
	              font: 700 15px 'InvoiceKhmer', 'Segoe UI', sans-serif;
	              cursor: pointer;
	            }
	            .print-toolbar .print-now {
	              border: 0;
	              background: #2ca01c;
	              color: #ffffff;
	            }
	            .print-toolbar .print-close {
	              border: 1px solid #d1d5db;
	              background: transparent;
	              color: #ffffff;
	            }
	            .print-a4 .qbo-a4-invoice {
	              margin: 0 auto;
	              box-shadow: none;
	              border: 0;
	              background: #ffffff;
	              -webkit-print-color-adjust: exact;
	              print-color-adjust: exact;
	            }
	            .print-a4 .qbo-a4-header {
	              display: flex !important;
	              align-items: flex-start !important;
	              justify-content: flex-start !important;
	              gap: 20px !important;
	              min-height: 54px !important;
	              margin-bottom: 44px !important;
	              break-inside: avoid;
	            }
	            .print-a4 .qbo-a4-logo {
	              display: inline-flex !important;
	              flex: 0 0 54px !important;
	              width: 54px !important;
	              height: 54px !important;
	              align-items: center !important;
	              justify-content: center !important;
	              border: 2px solid var(--invoice-accent) !important;
	              border-radius: 3px !important;
	              background: var(--invoice-accent) !important;
	              color: #ffffff !important;
	              font: 900 18px/1 'InvoiceKhmer', 'Segoe UI', sans-serif !important;
	              text-transform: uppercase !important;
	              -webkit-print-color-adjust: exact !important;
	              print-color-adjust: exact !important;
	            }
	            .print-a4 .qbo-a4-logo:not(.qbo-a4-logo-block) {
	              background: #ffffff !important;
	              color: var(--invoice-accent) !important;
	            }
	            .print-a4 .qbo-a4-company-block {
	              display: block !important;
	              min-width: 0 !important;
	            }
	            .print-a4 .qbo-a4-business {
	              display: block !important;
	              margin: 0 0 6px !important;
	              color: #111827 !important;
	              font-size: 15px !important;
	              font-weight: 900 !important;
	              line-height: 1.25 !important;
	            }
	            .print-a4 .qbo-a4-business-lines {
	              display: grid !important;
	              gap: 2px !important;
	              color: #4b5563 !important;
	              font-size: 11px !important;
	              line-height: 1.3 !important;
	            }
	            .print-terminal .invoice-container {
	              width: 80mm;
	              max-width: 80mm;
	              margin: 0;
	              box-shadow: none;
	              border: 0;
	              border-radius: 0;
	            }
	            @media print {
	              html, body { background: #ffffff !important; }
	              body { padding-top: 0 !important; }
	              .print-toolbar {
	                display: none !important;
	              }
	              body * {
	                visibility: visible !important;
	              }
	              .qbo-a4-invoice,
	              .qbo-a4-invoice *,
	              .invoice-container,
	              .invoice-container * {
	                visibility: visible !important;
	              }
	              .qbo-a4-invoice, .invoice-container {
	                box-shadow: none !important;
	                display: block !important;
	              }
	              .qbo-a4-header {
	                display: flex !important;
	                opacity: 1 !important;
	                visibility: visible !important;
	                page-break-inside: avoid !important;
	                break-inside: avoid !important;
	              }
	              .qbo-a4-logo {
	                display: inline-flex !important;
	                visibility: visible !important;
	                opacity: 1 !important;
	                border: 2px solid var(--invoice-accent) !important;
	              }
	              .qbo-a4-logo:not(.qbo-a4-logo-block) {
	                background: #ffffff !important;
	                color: var(--invoice-accent) !important;
	              }
	              .qbo-a4-business,
	              .qbo-a4-business-lines {
	                display: block !important;
	                visibility: visible !important;
	                opacity: 1 !important;
	              }
	            }
	          </style>
	        </head>
	        <body class="${documentClass}">
	          <div class="print-toolbar">
	            <button class="print-close" type="button" onclick="window.close()">Close</button>
	            <button class="print-now" type="button" onclick="window.print()">Print</button>
	          </div>
	          ${printTarget.outerHTML}
	          <script>
	            const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
	            ready.finally(() => setTimeout(() => window.focus(), 250));
	          <\/script>
	        </body>
	      </html>`);
    popup.document.close();
  }

  previewPdf() {
    const saleId = this.receipt()?.saleId;
    if (!saleId) return;
    const thermal = this.isTerminalPreview();
    const isEstimate = this.isEstimateDocument();
    const pdfUrl = isEstimate
      ? `/api/pos/sales/${saleId}/estimate.pdf`
      : `/api/pos/sales/${saleId}/invoice.pdf?thermal=${thermal}`;
    const popup = window.open('', '_blank');
    if (popup) {
      popup.document.write(
        `<!doctype html><title>${this.documentTitle()} PDF</title><body style="margin:0;font-family:Arial,sans-serif;color:#111827;"><div style="padding:24px;">Loading ${this.documentTitle().toLowerCase()} PDF...</div></body>`
      );
    }
    this.api.getBlob(pdfUrl).subscribe({
      next: blob => {
        const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (popup) {
          popup.document.open();
          popup.document.write(`<!doctype html>
	            <html>
	              <head>
	                <title>${this.documentTitle()} PDF</title>
	                <style>
	                  html, body { margin: 0; width: 100%; height: 100%; background: #f3f4f6; }
	                  iframe { width: 100%; height: 100%; border: 0; display: block; }
	                </style>
	              </head>
	              <body><iframe src="${url}" title="Invoice PDF"></iframe></body>
	            </html>`);
          popup.document.close();
        } else {
          window.open(url, '_blank');
        }
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: error => {
        popup?.close();
        const status = error?.status ? ` (${error.status})` : '';
        this.errorMessage.set(error?.error?.message || `Failed to open PDF${status}`);
      },
    });
  }

  goBack() {
    if (this.isEstimateDocument()) {
      this.router.navigate(['/estimates']);
      return;
    }
    this.router.navigate([this.isSaleReceiptDocument() ? '/sales-receipts' : '/sales-invoices']);
  }

  toUsd(khrAmount: number): string {
    return (khrAmount / this.khrPerUsd()).toFixed(2);
  }

  t(key: string): string {
    return this.i18n.t(key);
  }

  translatedStatus(status?: string | null): string {
    switch (String(status || '').toUpperCase()) {
      case 'PAID':
        return this.t('sales_orders.filter.paid');
      case 'CREDIT':
        return this.t('sales_orders.terms_credit');
      case 'VOID':
        return this.t('sales_orders.filter.void');
      case 'REFUNDED':
        return this.t('invoice.status.refunded');
      case 'PARTIALLY_REFUNDED':
        return this.t('invoice.status.partially_refunded');
      default:
        return status || '';
    }
  }

  translatedPaymentMethod(method?: string | null): string {
    switch (String(method || '').toUpperCase()) {
      case 'CASH':
        return this.t('invoice.payment.cash_received');
      case 'CARD':
        return this.t('sales_orders.method_card');
      case 'BANK_TRANSFER':
        return this.t('sales_orders.method_bank_transfer');
      default:
        return method || '';
    }
  }

  cleanDisplayText(value?: string | null): string {
    return String(value || '')
      .normalize('NFC')
      .replace(/[\u200B\u200C\u200D\uFEFF]/g, '')
      .trim();
  }

  a4LineActivity(line: ReceiptLine): string {
    return this.cleanDisplayText(line.nameKm || line.nameEn) || 'Item';
  }

  a4LineDescription(line: ReceiptLine): string {
    const activity = this.a4LineActivity(line);
    const description = this.cleanDisplayText(line.nameEn);
    return description && description !== activity ? description : '';
  }

  terminalLineItemName(line: ReceiptLine): string {
    return this.cleanDisplayText(line.nameKm || line.nameEn) || 'Item';
  }

  money(value?: number | null): string {
    const currency = this.receipt()?.currency || '៛';
    const symbol = currency === 'KHR' ? '៛' : currency;
    return `${symbol} ${Number(value || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  saleBalance(): number {
    const receipt = this.receipt();
    if (!receipt) {
      return 0;
    }
    const total = Number(receipt.total ?? 0);
    const paid = Number(receipt.paidAmount ?? 0);
    return Math.max(0, total - paid);
  }

  hasCustomerBalanceSummary(): boolean {
    const receipt = this.receipt();
    return (
      !!receipt?.customerName &&
      receipt.oldBalance !== undefined &&
      receipt.totalBalance !== undefined
    );
  }

  hasDeliveryInfo(): boolean {
    const r = this.receipt();
    return !!(r?.deliveryRecipientName || r?.deliveryAddress || r?.deliveryPhone);
  }

  sendEmail() {
    const email = this.emailAddress().trim();
    if (!email) {
      this.toast.warning('Please enter an email address');
      return;
    }
    const saleId = this.receipt()?.saleId;
    if (!saleId) {
      this.toast.error('No invoice loaded');
      return;
    }
    this.emailSending.set(true);
    this.emailSent.set(false);
    this.emailError.set('');
    this.api.post(`/api/pos/sales/${saleId}/email`, { email }).subscribe({
      next: () => {
        this.emailSent.set(true);
        this.emailSending.set(false);
        this.toast.success('Invoice emailed successfully');
      },
      error: err => {
        this.emailSending.set(false);
        const msg = err?.error?.message || 'Failed to send email';
        this.emailError.set(msg);
        this.toast.error(msg);
      },
    });
  }
}
