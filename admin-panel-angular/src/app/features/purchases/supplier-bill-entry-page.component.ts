import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { Product } from '../../pos/models/product.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';

@Component({
  selector: 'app-supplier-bill-entry-page',
  imports: [FormsModule, RouterLink, IconComponent, SearchSelectComponent, DecimalPipe, DatePipe],
  template: `
    <div class="pos-page bill-entry-page animate-slideUp">
      <div class="bill-entry-nav">
        <a class="bill-back-link" [routerLink]="['/purchases/bills']">
          <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
          {{ t('purchases.invoice.label') }}
        </a>
        <div class="bill-entry-title">
          <span>{{
            invoiceForm.id ? t('purchases.invoice.form.label') : t('purchases.invoice.new')
          }}</span>
          @if (invoiceForm.invoiceNumber) {
            <strong>{{ invoiceForm.invoiceNumber }}</strong>
          }
        </div>
      </div>

      <section class="qb-bill-form">
        <div class="qb-bill-top">
          <div class="qb-bill-fields">
            <div class="qb-bill-vendor-row">
              <label>{{ t('purchases.invoice.form.vendor') }}</label>
              <app-search-select
                [ngModel]="invoiceForm.supplierId"
                (ngModelChange)="onSupplierChange($event)"
                [options]="supplierOptions()"
                [placeholder]="t('purchases.invoice.form.vendor')"
                [searchPlaceholder]="t('purchases.search_supplier')"
                [emptyMessage]="t('purchases.no_suppliers')"
                density="compact"
                [panelMinWidth]="560"
              />
            </div>

            <div class="qb-bill-meta-grid">
              <div>
                <label>{{ t('purchases.invoice.form.mailing_address') }}</label>
                <textarea
                  class="qb-bill-address"
                  [ngModel]="
                    invoiceSelectedSupplier()?.address || invoiceSelectedSupplier()?.name || ''
                  "
                  readonly
                ></textarea>
              </div>
              <div>
                <label>{{ t('purchases.invoice.form.terms') }}</label>
                <input
                  class="qb-bill-input"
                  [ngModel]="invoiceSelectedSupplier()?.paymentTerms || 'Net 30'"
                  readonly
                />
              </div>
              <div>
                <label>{{ t('purchases.invoice.form.bill_date') }}</label>
                <input
                  class="qb-bill-input"
                  type="date"
                  [ngModel]="invoiceForm.invoiceDate"
                  (ngModelChange)="onInvoiceDateChange($event)"
                />
              </div>
              <div>
                <label>{{ t('purchases.invoice.form.due_date') }}</label>
                <input class="qb-bill-input" type="date" [(ngModel)]="invoiceForm.dueDate" />
              </div>
              <div>
                <label>{{ t('purchases.invoice.form.bill_no') }}</label>
                <input
                  class="qb-bill-input"
                  [ngModel]="invoiceForm.invoiceNumber"
                  (ngModelChange)="onInvoiceNumberChange($event)"
                  [placeholder]="generatedBillNumber()"
                />
              </div>
              <div>
                <label>{{ t('purchases.grn.table.store') }}</label>
                <app-search-select
                  [(ngModel)]="invoiceForm.storeId"
                  [options]="storeOptions()"
                  [placeholder]="t('purchases.grn.table.store')"
                  [searchPlaceholder]="t('purchases.grn.table.store')"
                  density="compact"
                  [panelMinWidth]="360"
                />
              </div>
            </div>

            <div class="qb-bill-tags-row">
              <label>{{ t('purchases.invoice.form.tags') }}</label>
              <input
                class="qb-bill-input"
                [placeholder]="t('purchases.invoice.form.tags_placeholder')"
              />
            </div>

            @if (invoiceForm.purchaseOrderId) {
              <div class="qb-bill-source-note">
                <span>Copied from Purchase Order #{{ invoiceForm.purchaseOrderId }}</span>
                <a [routerLink]="['/purchases/orders', invoiceForm.purchaseOrderId, 'edit']"
                  >View source</a
                >
              </div>
            }
          </div>

          <div class="qb-bill-balance">
            <span>{{ t('purchases.invoice.form.balance_due') }}</span>
            <strong>{{ money(invoiceRemainingAmount()) }}</strong>
          </div>
        </div>

        <div class="qb-bill-lines">
          <div class="qb-bill-line-header">
            <div>#</div>
            <div>{{ t('sales_orders.product_service') }}</div>
            <div>{{ t('purchases.invoice.form.col_qty') }}</div>
            <div>{{ t('sales_orders.unit') }}</div>
            <div>{{ t('sales_orders.rate') }}</div>
            <div>{{ t('purchases.invoice.form.col_amount') }}</div>
            <div></div>
          </div>

          @for (line of invoiceForm.lines; track trackByInvoiceLineIndex(i, line); let i = $index) {
            <div
              class="qb-bill-line"
              [class.qb-bill-line-active]="activeInvoiceLineIndex() === i"
              (click)="startInvoiceLineEdit(i)"
              (focusin)="startInvoiceLineEdit(i)"
              (focusout)="clearActiveInvoiceLine(i, line, $event)"
            >
              <div class="qb-line-index">
                <button
                  type="button"
                  class="qb-line-add"
                  (click)="$event.stopPropagation(); insertInvoiceLine(i + 1)"
                >
                  <app-icon name="add_circle" size="1.15rem" ariaHidden="true"></app-icon>
                </button>
                <span class="qb-line-drag" aria-hidden="true">
                  <span></span><span></span><span></span><span></span><span></span><span></span>
                </span>
                <span class="qb-line-number">{{ i + 1 }}</span>
              </div>
              @if (isInvoiceLineEditing(i, line)) {
                <app-search-select
                  [(ngModel)]="line.productId"
                  [options]="purchasableProductOptions()"
                  [placeholder]="t('sales_orders.search_item')"
                  [searchPlaceholder]="t('sales_orders.search_item')"
                  [emptyMessage]="purchasableProductEmptyMessage()"
                  density="compact"
                  [panelMinWidth]="680"
                  (ngModelChange)="updateInvoiceLine(i, 'productId', $event)"
                />
              } @else {
                <button
                  type="button"
                  class="qb-cell-display qb-cell-display-product"
                  (click)="startInvoiceLineEdit(i, true)"
                >
                  {{
                    invoiceLineProductName(line.productId) ||
                      t('purchases.invoice.form.col_category')
                  }}
                </button>
              }
              @if (isInvoiceLineEditing(i, line)) {
                <input
                  class="qb-bill-line-input text-right"
                  type="number"
                  step="0.01"
                  [ngModel]="line.quantity"
                  (ngModelChange)="updateInvoiceLine(i, 'quantity', $event)"
                />
              } @else {
                <button
                  type="button"
                  class="qb-cell-display qb-cell-display-number"
                  (click)="startInvoiceLineEdit(i, true)"
                >
                  {{ toDisplayNumber(line.quantity) }}
                </button>
              }
              <button type="button" class="qb-cell-display" (click)="startInvoiceLineEdit(i, true)">
                {{ invoiceLineUnitLabel(line) }}
              </button>
              @if (isInvoiceLineEditing(i, line)) {
                <input
                  class="qb-bill-line-input text-right"
                  type="number"
                  step="0.01"
                  [ngModel]="line.unitCost"
                  (ngModelChange)="updateInvoiceLine(i, 'unitCost', $event)"
                />
              } @else {
                <button
                  type="button"
                  class="qb-cell-display qb-cell-display-number"
                  (click)="startInvoiceLineEdit(i, true)"
                >
                  {{ toDisplayMoney(line.unitCost) }}
                </button>
              }
              <div class="qb-bill-line-amount">{{ money(invoiceLineAmount(line)) }}</div>
              <button type="button" class="qb-line-delete" (click)="removeInvoiceLine(i)">
                <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
              </button>
            </div>
          }

          @if (!invoiceForm.lines.length) {
            <div class="qb-bill-empty">
              {{ t('purchases.invoice.form.empty_lines') }}
            </div>
          }
        </div>

        <div class="qb-bill-line-actions">
          <button type="button" class="qb-light-button" (click)="addInvoiceLine()">
            {{ t('purchases.invoice.form.add_line') }}
          </button>
          <button type="button" class="qb-light-button" (click)="clearInvoiceLines()">
            {{ t('purchases.invoice.form.clear_all_lines') }}
          </button>
        </div>

        <div class="qb-bill-bottom">
          <div>
            <label>{{ t('purchases.invoice.form.memo') }}</label>
            <textarea
              class="qb-bill-memo"
              [(ngModel)]="invoiceForm.notes"
              [placeholder]="t('purchases.invoice.form.notes_placeholder')"
            ></textarea>
          </div>
          <div class="qb-bill-summary">
            <div>
              <span>{{ t('purchases.invoice.form.subtotal') }}</span
              ><strong>{{ money(invoiceSubtotal()) }}</strong>
            </div>
            <div>
              <span>{{ t('purchases.invoice.form.tax') }}</span
              ><input class="qb-bill-tax-input" type="number" [(ngModel)]="invoiceForm.taxAmount" />
            </div>
            <div class="qb-bill-total-row">
              <span>{{ t('purchases.invoice.form.total') }}</span
              ><strong>{{ money(invoiceTotal()) }}</strong>
            </div>
            <div class="qb-bill-balance-row">
              <span>{{ t('purchases.invoice.form.balance_due') }}</span
              ><strong>{{ money(invoiceRemainingAmount()) }}</strong>
            </div>
          </div>
        </div>
      </section>

      <div class="qb-bill-footer">
        <div class="qb-footer-left">
          <button type="button" class="qb-dark-outline" (click)="cancel()">
            {{ t('common.cancel') }}
          </button>
          <button type="button" class="qb-footer-link" (click)="clearForm()">
            {{ t('common.clear') }}
          </button>
        </div>
        <button type="button" class="qb-footer-link">
          {{ t('purchases.invoice.form.make_recurring') }}
        </button>
        <div class="qb-footer-right">
          <button
            type="button"
            class="qb-dark-outline"
            [disabled]="saving()"
            (click)="saveSupplierInvoice('stay')"
          >
            {{ t('purchases.invoice.form.save_short') }}
          </button>
          <button
            type="button"
            class="qb-green-button"
            [disabled]="saving()"
            (click)="saveSupplierInvoice('payment')"
          >
            {{ t('purchases.invoice.form.save_schedule_payment') }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .bill-entry-page {
        padding-bottom: 6rem;
      }
      .bill-entry-nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1rem;
      }
      .bill-back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        color: #0f766e;
        font-weight: 800;
        text-decoration: none;
      }
      .bill-entry-title {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        color: #111827;
        font-size: 1.25rem;
        font-weight: 900;
      }
      .bill-entry-title strong {
        border-radius: 999px;
        background: #eef7f2;
        color: #176b53;
        padding: 0.25rem 0.7rem;
        font-size: 0.8rem;
        letter-spacing: 0.04em;
      }
      .qb-bill-form {
        background: #fff;
        border: 1px solid #d7e2ec;
        border-radius: 0.9rem;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
      }
      .qb-bill-top {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 240px;
        gap: 2rem;
        background: #eef3f4;
        padding: 1.35rem 1.5rem;
      }
      .qb-bill-fields label,
      .qb-bill-bottom label {
        display: block;
        margin-bottom: 0.35rem;
        color: #475569;
        font-size: 0.78rem;
        font-weight: 800;
      }
      .qb-bill-vendor-row {
        width: min(720px, 100%);
      }
      .qb-bill-meta-grid {
        display: grid;
        grid-template-columns: 260px 170px 170px 170px 160px 190px;
        gap: 1rem;
        align-items: end;
        margin-top: 1.2rem;
      }
      .qb-bill-tags-row {
        width: min(720px, 100%);
        margin-top: 1rem;
      }
      .qb-bill-source-note {
        display: inline-flex;
        align-items: center;
        gap: 0.75rem;
        margin-top: 0.85rem;
        border: 1px solid #c9e7d1;
        border-radius: 0.35rem;
        background: #f2fbf4;
        color: #1f6f3d;
        padding: 0.48rem 0.7rem;
        font-size: 0.82rem;
        font-weight: 800;
      }
      .qb-bill-source-note a {
        color: #0f766e;
        font-weight: 900;
        text-decoration: none;
      }
      .qb-bill-source-note a:hover {
        text-decoration: underline;
      }
      .qb-bill-input,
      .qb-bill-address,
      .qb-bill-line-input,
      .qb-bill-memo {
        width: 100%;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        background: #fff;
        color: #111827;
        font-weight: 700;
        outline: none;
        transition:
          border-color 0.15s ease,
          box-shadow 0.15s ease;
      }
      .qb-bill-input {
        min-height: 42px;
        padding: 0.68rem 0.85rem;
        font-size: 16px;
        font-weight: 500;
      }
      .qb-bill-address {
        min-height: 5.1rem;
        padding: 0.6rem 0.7rem;
        resize: vertical;
      }
      .qb-bill-input:focus,
      .qb-bill-address:focus,
      .qb-bill-line-input:focus,
      .qb-bill-memo:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .qb-bill-balance {
        justify-self: end;
        min-width: 190px;
        text-align: right;
        color: #374151;
      }
      .qb-bill-balance span {
        display: block;
        font-size: 0.75rem;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .qb-bill-balance strong {
        display: block;
        margin-top: 0.35rem;
        color: #111827;
        font-size: 2.4rem;
        line-height: 1;
      }
      :host ::ng-deep .qb-bill-form app-search-select {
        display: block;
        width: 100%;
      }
      :host ::ng-deep .qb-bill-form .search-select-trigger {
        min-height: 42px;
        padding: 0.68rem 0.85rem !important;
        border-radius: 0.25rem;
      }
      :host ::ng-deep .qb-bill-form .search-select-trigger-label {
        color: #0f172a;
        font-size: 16px;
        font-weight: 500;
      }
      :host ::ng-deep .qb-bill-form .search-select-trigger-meta {
        font-size: 0.68rem;
        padding: 0.12rem 0.42rem;
      }
      :host ::ng-deep .qb-bill-lines .search-select-trigger {
        min-height: 40px;
        padding: 0.58rem 0.74rem !important;
      }
      :host ::ng-deep .qb-bill-lines .search-select-trigger-label {
        font-size: 0.88rem;
      }
      .qb-bill-lines {
        margin: 1.35rem 1.5rem 0;
        padding: 0;
        border: 1px solid #d7dee8;
        border-radius: 0;
        overflow-x: auto;
        background: #fff;
      }
      .qb-bill-line-header,
      .qb-bill-line {
        display: grid;
        grid-template-columns: 4.6rem minmax(18rem, 1.6fr) 8.5rem 8.5rem 9rem 9.5rem 3rem;
        min-width: 980px;
        align-items: stretch;
        border-bottom: 1px solid #d7dee8;
      }
      .qb-bill-line-header {
        min-height: 2.55rem;
        background: #fbfcfd;
        color: #334155;
        font-size: 0.68rem;
        font-weight: 900;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .qb-bill-line {
        min-height: 3.1rem;
        background: #fff;
        cursor: pointer;
      }
      .qb-bill-line-header > div,
      .qb-bill-line > * {
        display: flex;
        align-items: center;
        min-height: inherit;
        padding: 0.45rem 0.5rem;
        border-right: 1px solid #d7dee8;
      }
      .qb-bill-line-header > div:last-child,
      .qb-bill-line > *:last-child {
        border-right: 0;
      }
      .qb-bill-line-active {
        box-shadow:
          inset 0 2px 0 #2ca01c,
          inset 0 -2px 0 #2ca01c;
      }
      .qb-line-index {
        display: grid !important;
        grid-template-columns: 1.7rem 1fr;
        align-items: center;
        gap: 0.35rem;
        color: #64748b;
        font-weight: 700;
        text-align: right;
      }
      .qb-line-add {
        grid-column: 1;
        grid-row: 1;
        width: 1.25rem;
        height: 1.25rem;
        border: 0;
        background: transparent;
        color: #2ca01c;
        opacity: 0;
      }
      .qb-line-drag {
        grid-column: 1;
        grid-row: 1;
        display: grid;
        grid-template-columns: repeat(2, 0.18rem);
        gap: 0.16rem;
        justify-content: center;
        opacity: 0.8;
      }
      .qb-line-drag span {
        width: 0.18rem;
        height: 0.18rem;
        border-radius: 999px;
        background: #cbd5e1;
      }
      .qb-bill-line:hover .qb-line-add,
      .qb-line-add:focus-visible {
        opacity: 1;
      }
      .qb-bill-line:hover .qb-line-drag,
      .qb-line-add:focus-visible + .qb-line-drag {
        opacity: 0;
      }
      .qb-line-number {
        grid-column: 2;
        text-align: right;
        color: #64748b;
        font-weight: 800;
      }
      .qb-bill-line-input {
        min-height: 40px;
        padding: 0.58rem 0.74rem;
        border-radius: 0.25rem;
        font-size: 0.88rem;
        font-weight: 500;
      }
      .qb-bill-line-amount {
        justify-content: flex-end;
        color: #111827;
        font-weight: 800;
        text-align: right;
      }
      .qb-cell-display {
        width: 100%;
        min-height: 40px;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        background: transparent;
        color: #0f172a;
        padding: 0.58rem 0.74rem;
        text-align: left;
        font-size: 0.88rem;
        font-weight: 600;
      }
      .qb-cell-display-number {
        justify-content: flex-end;
        text-align: right;
      }
      .qb-cell-display-product {
        font-weight: 700;
      }
      .qb-bill-line:hover .qb-cell-display {
        border-color: #dbe3ef;
        background: #fff;
      }
      .qb-line-delete {
        border: 0;
        background: transparent;
        color: #94a3b8;
        opacity: 0;
      }
      .qb-bill-line:hover .qb-line-delete,
      .qb-line-delete:focus-visible {
        opacity: 1;
      }
      .qb-bill-empty {
        padding: 1.5rem;
        color: #94a3b8;
        text-align: center;
      }
      .qb-bill-line-actions {
        display: flex;
        gap: 0.65rem;
        margin: 0 1.5rem;
        padding: 0.55rem 0.85rem;
        border: 1px solid #d7dee8;
        border-top: 2px solid #8b8f94;
      }
      .qb-light-button {
        min-height: 2rem;
        border: 1px solid #94a3b8;
        border-radius: 0.25rem;
        background: #fff;
        color: #334155;
        padding: 0.35rem 1rem;
        font-weight: 800;
      }
      .qb-bill-bottom {
        display: grid;
        grid-template-columns: minmax(360px, 560px) minmax(320px, 440px);
        justify-content: space-between;
        gap: 2rem;
        padding: 0 1.5rem 2rem;
      }
      .qb-bill-memo {
        min-height: 5.8rem;
        padding: 0.7rem;
        resize: vertical;
      }
      .qb-bill-summary {
        color: #111827;
        font-weight: 800;
      }
      .qb-bill-summary > div {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        min-height: 2.6rem;
        border-bottom: 1px solid #e2e8f0;
      }
      .qb-bill-summary strong {
        font-size: 1.1rem;
      }
      .qb-bill-tax-input {
        width: 7rem;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        padding: 0.35rem 0.5rem;
        text-align: right;
        font-weight: 800;
      }
      .qb-bill-tax-input:focus {
        border-color: #2ca01c;
        outline: none;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .qb-bill-total-row strong,
      .qb-bill-balance-row strong {
        font-size: 1.45rem;
      }
      .qb-bill-balance-row {
        margin-top: 1rem;
        border: 1px solid #d7e2ec;
        border-radius: 0.4rem;
        background: #f8fafc;
        padding: 0 1rem;
      }
      .qb-bill-footer {
        position: fixed;
        right: 0;
        bottom: 0;
        left: 0;
        z-index: 30;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 1rem;
        min-height: 4.8rem;
        background: #232526;
        color: #fff;
        padding: 0.8rem 1.5rem;
        box-shadow: 0 -8px 20px rgba(15, 23, 42, 0.16);
      }
      .qb-footer-left,
      .qb-footer-right {
        display: flex;
        align-items: center;
        gap: 0.7rem;
      }
      .qb-footer-right {
        justify-content: flex-end;
      }
      .qb-dark-outline {
        min-height: 2.6rem;
        border: 1px solid #d1d5db;
        border-radius: 999px;
        background: transparent;
        color: #fff;
        padding: 0 1.25rem;
        font-weight: 900;
      }
      .qb-dark-outline:disabled,
      .qb-green-button:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }
      .qb-footer-link {
        border: 0;
        background: transparent;
        color: #e5e7eb;
        font-weight: 900;
      }
      .qb-green-button {
        min-height: 2.8rem;
        border: 0;
        border-radius: 999px;
        background: #2ca01c;
        color: #fff;
        padding: 0 1.5rem;
        font-weight: 900;
      }
      @media (max-width: 1100px) {
        .qb-bill-top,
        .qb-bill-bottom {
          grid-template-columns: 1fr;
        }
        .qb-bill-balance {
          justify-self: start;
          text-align: left;
        }
        .qb-bill-meta-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .qb-bill-footer {
          grid-template-columns: 1fr;
          position: sticky;
        }
        .qb-footer-right {
          justify-content: flex-start;
          flex-wrap: wrap;
        }
      }
    `,
  ],
})
export class SupplierBillEntryPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  suppliers = signal<any[]>([]);
  stores = signal<any[]>([]);
  purchasableProducts = signal<Product[]>([]);
  saving = signal(false);
  loading = signal(false);
  activeInvoiceLineIndex = signal<number | null>(0);
  invoiceForm: any = this.emptyInvoiceForm();
  private lastGeneratedInvoiceNumber = '';

  constructor() {
    this.loadSuppliers();
    this.loadStores();
    this.loadPurchasableProducts();

    const supplierId = this.toNullableNumber(this.route.snapshot.queryParamMap.get('supplierId'));
    if (supplierId) {
      this.invoiceForm = { ...this.invoiceForm, supplierId };
    }

    const purchaseOrderId = this.toNullableNumber(
      this.route.snapshot.queryParamMap.get('purchaseOrderId') ||
        this.route.snapshot.queryParamMap.get('poId')
    );
    const invoiceId = this.toNullableNumber(this.route.snapshot.paramMap.get('id'));
    if (invoiceId) {
      this.loadInvoice(invoiceId);
    } else if (purchaseOrderId) {
      this.loadPurchaseOrderForBill(purchaseOrderId);
    } else {
      this.ensureInvoiceDefaults();
    }
  }

  t(key: string) {
    return this.i18n.t(key);
  }

  supplierOptions(): SearchSelectOption[] {
    return this.suppliers().map(supplier => ({
      value: supplier.id,
      label: supplier.name,
      meta: supplier.phone || supplier.email || undefined,
      searchText: `${supplier.name || ''} ${supplier.phone || ''} ${supplier.email || ''}`,
    }));
  }

  storeOptions(): SearchSelectOption[] {
    return this.stores().map(store => ({
      value: store.id,
      label: store.name,
      searchText: `${store.name || ''} ${store.address || ''} ${store.phone || ''}`,
    }));
  }

  purchasableProductOptions(): SearchSelectOption[] {
    return this.purchasableProducts().map(product => ({
      value: product.id,
      label: product.nameEn || product.nameKm || `Product #${product.id}`,
      meta: product.purchaseUnitCode || 'EACH',
      searchText: `${product.nameEn || ''} ${product.nameKm || ''} ${product.sku || ''} ${product.barcode || ''}`,
    }));
  }

  purchasableProductEmptyMessage() {
    return this.purchasableProducts().length
      ? 'No matching products.'
      : 'No purchasable products are configured. Mark products as purchasable in Item List first.';
  }

  invoiceSelectedSupplier() {
    return this.suppliers().find(supplier => supplier.id === this.invoiceForm.supplierId) || null;
  }

  onSupplierChange(value: any) {
    this.invoiceForm.supplierId = this.toNullableNumber(value);
    this.refreshGeneratedBillNumber();
  }

  onInvoiceDateChange(value: string) {
    this.invoiceForm.invoiceDate = value;
    this.syncDueDate();
    this.refreshGeneratedBillNumber();
  }

  onInvoiceNumberChange(value: string) {
    this.invoiceForm.invoiceNumber = value;
  }

  addInvoiceLine() {
    this.invoiceForm.lines = [
      ...this.invoiceForm.lines,
      { productId: null, description: '', quantity: 1, unitCost: 0 },
    ];
  }

  insertInvoiceLine(index: number) {
    this.invoiceForm.lines = [
      ...this.invoiceForm.lines.slice(0, index),
      { productId: null, description: '', quantity: 1, unitCost: 0 },
      ...this.invoiceForm.lines.slice(index),
    ];
    this.activeInvoiceLineIndex.set(index);
  }

  clearInvoiceLines() {
    this.invoiceForm.lines = [{ productId: null, description: '', quantity: 1, unitCost: 0 }];
    this.activeInvoiceLineIndex.set(0);
  }

  updateInvoiceLine(index: number, field: string, value: any) {
    this.invoiceForm.lines = this.invoiceForm.lines.map((line: any, i: number) => {
      if (i !== index) return line;
      if (field === 'productId') {
        const productId = this.toNullableNumber(value);
        const product = this.purchasableProducts().find(item => item.id === productId);
        return {
          ...line,
          productId,
          description: line.description || product?.nameEn || product?.nameKm || '',
          unitCost:
            product && (!line.unitCost || Number(line.unitCost) <= 0)
              ? Number(product.cost || 0)
              : line.unitCost,
        };
      }
      if (field === 'quantity' || field === 'unitCost') {
        return { ...line, [field]: this.toNumber(value) };
      }
      return { ...line, [field]: value };
    });
  }

  removeInvoiceLine(index: number) {
    this.invoiceForm.lines = this.invoiceForm.lines.filter((_: any, i: number) => i !== index);
    if (!this.invoiceForm.lines.length) this.addInvoiceLine();
    const nextIndex = Math.max(0, Math.min(index, this.invoiceForm.lines.length - 1));
    this.activeInvoiceLineIndex.set(this.invoiceForm.lines.length ? nextIndex : null);
  }

  trackByInvoiceLineIndex(index: number, _line?: unknown) {
    return index;
  }

  startInvoiceLineEdit(index: number, focusFirstInput = false) {
    this.activeInvoiceLineIndex.set(index);
    if (!focusFirstInput) return;
    setTimeout(() => {
      const row = document.querySelectorAll('.qb-bill-line').item(index) as HTMLElement | null;
      const focusTarget = row?.querySelector<HTMLElement>(
        'app-search-select button, input, button.qb-cell-display'
      );
      focusTarget?.focus();
    });
  }

  isInvoiceLineEditing(index: number, line: any) {
    return this.activeInvoiceLineIndex() === index || !line.productId;
  }

  clearActiveInvoiceLine(index: number, line: any, event: FocusEvent) {
    const nextTarget = event.relatedTarget as Node | null;
    const currentTarget = event.currentTarget as HTMLElement | null;
    if (!line?.productId) return;
    if (!nextTarget || !currentTarget?.contains(nextTarget)) {
      window.setTimeout(() => {
        const activeElement = document.activeElement;
        if (activeElement && currentTarget?.contains(activeElement)) return;
        if (this.activeInvoiceLineIndex() === index) {
          this.activeInvoiceLineIndex.set(null);
        }
      }, 120);
    }
  }

  saveSupplierInvoice(postAction: 'close' | 'stay' | 'payment' = 'close') {
    if (!this.invoiceForm.supplierId) {
      this.toast.error(this.t('purchases.toast.invoice_supplier_required'));
      return;
    }
    if (
      !this.invoiceForm.storeId &&
      !this.invoiceForm.purchaseOrderId &&
      !this.invoiceForm.goodsReceiptId
    ) {
      this.toast.error('Store is required for direct supplier bills');
      return;
    }
    const payload = {
      supplierId: this.invoiceForm.supplierId,
      purchaseOrderId: this.invoiceForm.purchaseOrderId || null,
      goodsReceiptId: this.invoiceForm.goodsReceiptId || null,
      storeId: this.invoiceForm.storeId || null,
      invoiceNumber: this.invoiceForm.invoiceNumber?.trim() || this.generatedBillNumber(),
      invoiceDate: this.invoiceForm.invoiceDate,
      dueDate: this.invoiceForm.dueDate || null,
      taxAmount: Number(this.invoiceForm.taxAmount || 0),
      notes: this.invoiceForm.notes?.trim() || null,
      lines: this.invoiceForm.lines
        .filter((line: any) => line.productId && Number(line.quantity) > 0)
        .map((line: any) => ({
          productId: Number(line.productId),
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
        })),
    };
    if (!payload.invoiceDate) {
      this.toast.error(this.t('purchases.toast.invoice_date_required'));
      return;
    }
    if (!payload.lines.length) {
      this.toast.error(this.t('purchases.toast.invoice_line_required'));
      return;
    }

    this.saving.set(true);
    const request = this.invoiceForm.id
      ? this.api.put(`/api/supplier-invoices/${this.invoiceForm.id}`, payload)
      : this.api.post('/api/supplier-invoices', payload);

    request.subscribe({
      next: (saved: any) => {
        this.saving.set(false);
        this.toast.success(
          this.invoiceForm.id
            ? this.t('purchases.toast.invoice_updated')
            : this.t('purchases.toast.invoice_created')
        );
        if (saved?.id) {
          this.invoiceForm = { ...this.invoiceForm, id: saved.id };
        }
        if (postAction === 'stay') {
          if (saved?.id && !this.route.snapshot.paramMap.get('id')) {
            this.router.navigate(['/purchases/bills', saved.id, 'edit']);
          }
          return;
        }
        if (postAction === 'payment') {
          this.router.navigate(['/purchases/payments'], {
            queryParams: { create: '1', supplierInvoiceId: saved?.id || this.invoiceForm.id },
          });
          return;
        }
        this.router.navigate(['/purchases/bills']);
      },
      error: err => {
        this.saving.set(false);
        if (err.status !== 403)
          this.toast.error(err.error?.message || this.t('purchases.toast.invoice_failed'));
      },
    });
  }

  cancel() {
    this.router.navigate(['/purchases/bills']);
  }

  clearForm() {
    const supplierId = this.invoiceForm.supplierId;
    this.invoiceForm = { ...this.emptyInvoiceForm(), supplierId };
    this.ensureInvoiceDefaults();
    this.refreshGeneratedBillNumber(true);
  }

  syncDueDate() {
    if (!this.invoiceForm.dueDate && this.invoiceForm.invoiceDate) {
      const due = new Date(`${this.invoiceForm.invoiceDate}T00:00:00`);
      due.setDate(due.getDate() + 30);
      this.invoiceForm.dueDate = due.toISOString().slice(0, 10);
    }
  }

  invoiceLineProductName(productId: number | null) {
    const product = this.purchasableProducts().find(item => item.id === Number(productId));
    return product?.nameEn || product?.nameKm || '';
  }

  invoiceLineUnitLabel(line: any) {
    const product = this.purchasableProducts().find(item => item.id === Number(line?.productId));
    return product?.purchaseUnitCode || this.t('sales_orders.select_unit');
  }

  invoiceLineAmount(line: any) {
    return this.toNumber(line.quantity) * this.toNumber(line.unitCost);
  }

  toDisplayNumber(value: number | string | null | undefined) {
    return Number(value || 0).toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  toDisplayMoney(value: number | string | null | undefined) {
    return Number(value || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  invoiceSubtotal() {
    return this.invoiceForm.lines.reduce(
      (sum: number, line: any) => sum + this.invoiceLineAmount(line),
      0
    );
  }

  invoiceTaxAmount() {
    return this.toNumber(this.invoiceForm.taxAmount);
  }

  invoiceTotal() {
    return this.invoiceSubtotal() + this.invoiceTaxAmount();
  }

  invoiceRemainingAmount() {
    return this.invoiceTotal();
  }

  money(value: number | string | null | undefined) {
    const amount = Number(value || 0);
    return `${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private loadInvoice(id: number) {
    this.loading.set(true);
    this.api.get<any>(`/api/supplier-invoices/${id}`).subscribe({
      next: invoice => {
        this.loading.set(false);
        this.invoiceForm = {
          id: invoice.id,
          supplierId: invoice.supplierId,
          purchaseOrderId: invoice.purchaseOrderId || null,
          goodsReceiptId: invoice.goodsReceiptId || null,
          storeId: invoice.storeId || null,
          invoiceNumber: invoice.invoiceNumber || '',
          invoiceDate: invoice.invoiceDate || new Date().toISOString().slice(0, 10),
          dueDate: invoice.dueDate || '',
          taxAmount: invoice.taxAmount || 0,
          notes: invoice.notes || '',
          lines: (invoice.lines || []).map((line: any) => ({
            productId: line.productId,
            description: line.description || line.productNameEn || '',
            quantity: line.quantity,
            unitCost: line.unitCost,
          })),
        };
        this.ensureInvoiceDefaults();
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Bill could not be loaded');
        this.router.navigate(['/purchases/bills']);
      },
    });
  }

  private loadPurchaseOrderForBill(purchaseOrderId: number) {
    this.loading.set(true);
    this.api.get<any[]>('/api/purchase-orders').subscribe({
      next: purchaseOrders => {
        this.loading.set(false);
        const purchaseOrder = (purchaseOrders || []).find(
          row => Number(row?.id) === purchaseOrderId
        );
        if (!purchaseOrder) {
          this.toast.error('Purchase order could not be loaded');
          this.ensureInvoiceDefaults();
          return;
        }
        this.copyPurchaseOrderToBill(purchaseOrder);
      },
      error: err => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Purchase order could not be loaded');
        this.ensureInvoiceDefaults();
      },
    });
  }

  private copyPurchaseOrderToBill(purchaseOrder: any) {
    const invoiceDate = new Date().toISOString().slice(0, 10);
    const dueDate =
      this.dateOnly(purchaseOrder.expectedArrival || purchaseOrder.orderDeadline) ||
      this.defaultDueDate(invoiceDate);
    const lines = (purchaseOrder.lines || [])
      .map((line: any) => {
        const orderedQuantity = this.toNumber(line.quantity);
        const receivedQuantity = this.toNumber(line.receivedQuantity || 0);
        const openQuantity =
          orderedQuantity > receivedQuantity ? orderedQuantity - receivedQuantity : orderedQuantity;
        return {
          productId: this.toNullableNumber(line.productId),
          description: line.description || line.productNameEn || line.productNameKm || '',
          quantity: openQuantity,
          unitCost: this.toNumber(line.unitCost),
        };
      })
      .filter((line: any) => line.productId && Number(line.quantity) > 0);

    const sourceNote = `Copied from Purchase Order #${purchaseOrder.id}`;
    this.invoiceForm = {
      ...this.emptyInvoiceForm(),
      supplierId: this.toNullableNumber(purchaseOrder.supplierId),
      purchaseOrderId: purchaseOrder.id,
      goodsReceiptId: null,
      storeId: this.toNullableNumber(purchaseOrder.storeId) || this.invoiceForm.storeId || null,
      invoiceNumber: '',
      invoiceDate,
      dueDate,
      taxAmount: this.purchaseOrderTaxAmount(purchaseOrder, lines),
      notes: [sourceNote, purchaseOrder.notes].filter(Boolean).join('\n'),
      lines,
    };
    this.activeInvoiceLineIndex.set(lines.length ? 0 : null);
    this.ensureInvoiceDefaults();
    this.refreshGeneratedBillNumber(true);
  }

  private loadSuppliers() {
    this.api.get<any[]>('/api/suppliers').subscribe({
      next: res => this.suppliers.set(res || []),
      error: () => this.suppliers.set([]),
    });
  }

  private loadStores() {
    this.api.get<any[]>('/api/stores').subscribe({
      next: res => {
        const stores = res || [];
        this.stores.set(stores);
        if (!this.invoiceForm.storeId && stores[0]?.id) {
          this.invoiceForm = { ...this.invoiceForm, storeId: stores[0].id };
          this.refreshGeneratedBillNumber();
        }
      },
      error: () => this.stores.set([]),
    });
  }

  private loadPurchasableProducts() {
    this.api.get<Product[]>('/api/products/purchasable-catalog').subscribe({
      next: res => this.purchasableProducts.set(res || []),
      error: () => this.purchasableProducts.set([]),
    });
  }

  private ensureInvoiceDefaults() {
    if (!this.invoiceForm.invoiceDate) {
      this.invoiceForm.invoiceDate = new Date().toISOString().slice(0, 10);
    }
    if (!this.invoiceForm.invoiceNumber?.trim()) {
      this.refreshGeneratedBillNumber(true);
    }
    if (!this.invoiceForm.dueDate) {
      const due = new Date(`${this.invoiceForm.invoiceDate}T00:00:00`);
      due.setDate(due.getDate() + 30);
      this.invoiceForm.dueDate = due.toISOString().slice(0, 10);
    }
    if (!this.invoiceForm.lines.length) {
      this.addInvoiceLine();
    }
  }

  private purchaseOrderTaxAmount(purchaseOrder: any, invoiceLines: any[]) {
    const explicitTaxAmount = this.toNumber(purchaseOrder.taxAmount);
    if (explicitTaxAmount > 0) return explicitTaxAmount;
    const taxRate = this.toNumber(purchaseOrder.taxRate);
    if (taxRate <= 0) return 0;
    const subtotal = invoiceLines.reduce(
      (sum: number, line: any) => sum + this.invoiceLineAmount(line),
      0
    );
    return subtotal * (taxRate / 100);
  }

  private defaultDueDate(invoiceDate: string) {
    const due = new Date(`${invoiceDate}T00:00:00`);
    due.setDate(due.getDate() + 30);
    return due.toISOString().slice(0, 10);
  }

  private dateOnly(value: string | null | undefined) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
  }

  private emptyInvoiceForm() {
    const invoiceDate = new Date();
    const dueDate = new Date(invoiceDate);
    dueDate.setDate(dueDate.getDate() + 30);
    return {
      id: null,
      supplierId: null,
      purchaseOrderId: null,
      goodsReceiptId: null,
      storeId: null,
      invoiceNumber: '',
      invoiceDate: invoiceDate.toISOString().slice(0, 10),
      dueDate: dueDate.toISOString().slice(0, 10),
      taxAmount: 0,
      notes: '',
      lines: [] as any[],
    };
  }

  private toNumber(value: any) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private toNullableNumber(value: any): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  generatedBillNumber() {
    const date = new Date(this.invoiceForm?.invoiceDate || new Date());
    const year = Number.isFinite(date.getTime()) ? date.getFullYear() : new Date().getFullYear();
    const month = Number.isFinite(date.getTime())
      ? String(date.getMonth() + 1).padStart(2, '0')
      : String(new Date().getMonth() + 1).padStart(2, '0');
    const day = Number.isFinite(date.getTime())
      ? String(date.getDate()).padStart(2, '0')
      : String(new Date().getDate()).padStart(2, '0');
    return `BILL-${year}${month}${day}-${String(this.invoiceForm?.supplierId || 'NEW').padStart(3, '0')}`;
  }

  private refreshGeneratedBillNumber(force = false) {
    const current = String(this.invoiceForm.invoiceNumber || '').trim();
    const generatedPattern = /^BILL-\d{8}-(NEW|\d+)$/;
    const shouldReplace =
      force ||
      !current ||
      current === this.lastGeneratedInvoiceNumber ||
      current === 'BILL-0001' ||
      generatedPattern.test(current);
    if (!shouldReplace) return;

    const next = this.generatedBillNumber();
    this.invoiceForm.invoiceNumber = next;
    this.lastGeneratedInvoiceNumber = next;
  }
}
