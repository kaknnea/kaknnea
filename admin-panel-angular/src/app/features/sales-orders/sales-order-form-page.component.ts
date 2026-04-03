import { CommonModule, DecimalPipe, NgClass, NgFor, NgIf } from '@angular/common';
import { Component, HostListener, computed, inject, signal, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subject, forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyService } from '../../core/services/currency.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SearchSelectComponent, SearchSelectOption } from '../../shared/components/search-select/search-select.component';
import { Unit } from '../../pos/models/product.model';
import {
  SalesOrderForm,
  SalesOrderLineForm,
  buildSalesOrderPayload,
  emptySalesOrderForm,
  isSalesOrderFinalized,
  lineAmount,
  statusLabelKey,
  statusPillClass,
  toSalesOrderForm
} from './sales-orders.shared';

@Component({
  selector: 'app-sales-order-form-page',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIf, NgFor, NgClass, RouterLink, IconComponent, SearchSelectComponent, DecimalPipe],
  template: `
    <div class="so-page animate-slideUp">

      <!-- ── Leave-page confirm modal ── -->
      <div *ngIf="showLeaveConfirm()"
           class="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
        <div class="mx-4 w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
          <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100">
            <app-icon name="warning" size="1.5rem" class="text-amber-600" ariaHidden="true"></app-icon>
          </div>
          <div class="mb-1 text-base font-semibold text-slate-800">{{ t('sales_orders.unsaved_title') }}</div>
          <p class="mb-5 text-sm text-slate-500">{{ t('sales_orders.unsaved_confirm') }}</p>
          <div class="flex justify-end gap-3">
            <button class="pos-secondary-button" (click)="cancelLeave()">{{ t('common.cancel') }}</button>
            <button class="pos-button bg-amber-600 hover:bg-amber-700" (click)="confirmLeave()">{{ t('sales_orders.leave_anyway') }}</button>
          </div>
        </div>
      </div>

      <!-- ── Page header ── -->
      <div class="so-topbar">
        <div class="so-topbar-left">
          <a class="so-back-link" routerLink="/sales-orders">
            <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
            {{ t('sales_orders.back_to_list') }}
          </a>
          <div class="so-title-row">
            <div class="so-page-title">
              {{ isEditMode() ? t('sales_orders.edit_title') : t('sales_orders.title') }}
              <span *ngIf="form().id" class="so-order-num">&nbsp;#{{ form().id }}</span>
            </div>
            <span class="so-status-badge" [ngClass]="statusClass(formStatus())">{{ currentStatusLabel() }}</span>
          </div>
        </div>
        <button class="so-btn-ghost" (click)="resetForm()" [disabled]="saving() || isReadOnly()">
          <app-icon name="restart_alt" size="1rem" ariaHidden="true"></app-icon>
          {{ t('common.reset') }}
        </button>
      </div>

      <div *ngIf="hasCustomerFilter()" class="so-alert-green">
        {{ t('sales_orders.filtered_for_customer') }}
        <strong>{{ customerFilterLabel() || ('#' + customerFilterId()) }}</strong>.
      </div>
      <div *ngIf="isReadOnly()" class="so-alert-gray">
        {{ t('sales_orders.read_only') }}
      </div>

      <div class="so-body">
        <div class="so-main">

          <!-- Customer card -->
          <div class="so-card" data-testid="sales-order-customer-card">
            <div class="so-card-header">{{ t('customers.title') }}</div>
            <div class="so-section-title-row">
              <div>
                <div class="so-section-title">Customer and order details</div>
                <div class="so-section-copy">Set the customer, sale date, and payment terms before adding invoice lines.</div>
              </div>
              <div class="so-mini-pills">
                <span class="so-mini-pill">{{ form().paymentTerms || 'CASH' }}</span>
                <span class="so-mini-pill" *ngIf="form().deliveryDate">Delivery {{ form().deliveryDate }}</span>
              </div>
            </div>
            <div class="so-grid-2">
              <div class="so-col-span-2">
                <label class="so-field-label">{{ t('sales_orders.select_customer') }}</label>
                <app-search-select
                  [(ngModel)]="form().customerId"
                  [options]="customerOptions()"
                  [placeholder]="t('sales_orders.select_customer')"
                  [emptyMessage]="t('sales_orders.no_customers')"
                  [searchPlaceholder]="t('sales_orders.search_customer')"
                  [disabled]="isReadOnly() || saving()"
                  (ngModelChange)="onCustomerChange($event)">
                </app-search-select>
                <div *ngIf="currentCustomer()?.customerCode || currentCustomer()?.code" class="so-customer-code">
                  {{ t('sales_orders.customer_code') }}: {{ currentCustomer()?.customerCode || currentCustomer()?.code }}
                </div>
              </div>
              <div>
                <label class="so-field-label">{{ t('sales_orders.order_date') }}</label>
                <input class="pos-input" type="date" [disabled]="isReadOnly() || saving()" [ngModel]="form().orderDate" (ngModelChange)="updateField('orderDate', $event)" />
              </div>
              <div>
                <label class="so-field-label">{{ t('sales_orders.delivery_date') }}</label>
                <input class="pos-input" type="date" [disabled]="isReadOnly() || saving()" [ngModel]="form().deliveryDate" (ngModelChange)="updateField('deliveryDate', $event)" />
              </div>
              <div>
                <label class="so-field-label">{{ t('sales_orders.payment_terms') }}</label>
                <select class="pos-input" [disabled]="isReadOnly() || saving()" [ngModel]="form().paymentTerms" (ngModelChange)="updateField('paymentTerms', $event)">
                  <option value="CASH">{{ t('sales_orders.terms_cash') }}</option>
                  <option value="CREDIT">{{ t('sales_orders.terms_credit') }}</option>
                  <option value="NET 7">Net 7</option>
                  <option value="NET 30">Net 30</option>
                </select>
              </div>
              <div>
                <label class="so-field-label">{{ t('sales_orders.order_name') }}</label>
                <input class="pos-input" [disabled]="isReadOnly() || saving()" [placeholder]="t('sales_orders.order_name_placeholder')" [ngModel]="form().displayName" (ngModelChange)="updateField('displayName', $event)" />
              </div>
            </div>

            <!-- Delivery contact fields -->
            <div class="so-delivery-section">
              <div class="so-delivery-section-label">
                <app-icon name="local_shipping" size="0.9rem" ariaHidden="true"></app-icon>
                Delivery Contact
              </div>
              <div class="so-grid-3">
                <div>
                  <label class="so-field-label">Recipient Name</label>
                  <input class="pos-input" [disabled]="isReadOnly() || saving()" placeholder="e.g. John Doe" [ngModel]="form().deliveryRecipientName" (ngModelChange)="updateField('deliveryRecipientName', $event)" />
                </div>
                <div>
                  <label class="so-field-label">Phone</label>
                  <input class="pos-input" [disabled]="isReadOnly() || saving()" placeholder="e.g. 012 345 678" [ngModel]="form().deliveryPhone" (ngModelChange)="updateField('deliveryPhone', $event)" />
                </div>
                <div class="so-col-span-2">
                  <label class="so-field-label">Delivery Address</label>
                  <input class="pos-input" [disabled]="isReadOnly() || saving()" placeholder="Street, district, city…" [ngModel]="form().deliveryAddress" (ngModelChange)="updateField('deliveryAddress', $event)" />
                </div>
              </div>
            </div>

            <!-- Amber customer balance alert -->
            <div *ngIf="currentCustomerOutstanding() > 0" class="so-alert-amber">
              <div class="so-alert-amber-label">{{ t('sales_orders.existing_balance') }}</div>
              <div class="so-alert-amber-value">{{ currencySymbol() }} {{ currentCustomerOutstanding() | number:'1.2-2' }}</div>
              <div class="so-alert-amber-hint">{{ t('sales_orders.existing_balance_hint') }}</div>
            </div>
          </div>

          <!-- Products card -->
          <div class="so-card" data-testid="sales-order-products-card">
            <div class="so-card-header-row">
              <div>
                <div class="so-card-header">{{ t('sales_orders.products') }}</div>
                <div class="so-card-hint">{{ t('sales_orders.products_hint') }}</div>
              </div>
              <button class="so-btn-add" (click)="addLine()" [disabled]="isReadOnly() || saving()">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('sales_orders.add_line') }}
              </button>
            </div>
            <div class="so-section-copy so-products-copy">Use one line per sold item. Quantity, unit, and price should match the final invoice the customer will receive.</div>
            <div class="so-line-table">
              <div class="so-line-head">
                <div>{{ t('sales_orders.product') }}</div>
                <div>{{ t('sales_orders.qty') }}</div>
                <div>{{ t('sales_orders.unit') }}</div>
                <div>{{ t('sales_orders.price') }}</div>
                <div>{{ t('sales_orders.amount') }}</div>
                <div></div>
              </div>
              <div *ngFor="let line of form().lines; let i = index" class="so-line-row">
                <div class="so-line-product">
                  <app-search-select
                    [ngModel]="line.productId"
                    (ngModelChange)="selectProduct(i, $event)"
                    [options]="productOptions()"
                    [placeholder]="t('sales_orders.search_item')"
                    [emptyMessage]="t('sales_orders.no_items')"
                    [searchPlaceholder]="t('sales_orders.search_item')"
                    [disabled]="isReadOnly() || saving()">
                  </app-search-select>
                </div>
                <div>
                  <input class="pos-input" type="number" min="1" step="1" [disabled]="isReadOnly() || saving()" [ngModel]="line.quantity" (ngModelChange)="updateLine(i, 'quantity', $event)" />
                </div>
                <div>
                  <select class="pos-input" [disabled]="isReadOnly() || saving() || !unitOptionsForLine(i).length" [ngModel]="line.unitId" (ngModelChange)="updateLine(i, 'unitId', $event)">
                    <option [ngValue]="null">{{ t('sales_orders.select_unit') }}</option>
                    <option *ngFor="let unit of unitOptionsForLine(i)" [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                  </select>
                </div>
                <div>
                  <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="line.unitPrice" (ngModelChange)="updateLine(i, 'unitPrice', $event)" />
                </div>
                <div class="so-line-amount">{{ currencySymbol() }} {{ lineAmountValue(line) | number:'1.2-2' }}</div>
                <div>
                  <button class="so-btn-remove" (click)="removeLine(i)" [disabled]="isReadOnly() || saving() || form().lines.length === 1" title="Remove">
                    <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                  </button>
                </div>
              </div>
            </div>
            <div class="so-line-footer">
              <div class="so-line-footer-copy">
                {{ form().lines.length }} {{ form().lines.length === 1 ? 'line item' : 'line items' }}
              </div>
              <div class="so-line-footer-total">
                <span>{{ t('sales_orders.subtotal') }}</span>
                <strong>{{ currencySymbol() }} {{ subtotal() | number:'1.2-2' }}</strong>
              </div>
            </div>
          </div>

          <div class="so-card" data-testid="sales-order-summary-card">
            <div class="so-card-header-row">
              <div>
                <div class="so-card-header">{{ t('sales_orders.order_summary') }}</div>
                <div class="so-card-hint">Review charges, tax, payment, and final balance before posting the order.</div>
              </div>
            </div>
            <div class="so-summary-layout">
              <div class="so-summary-fields">
                <div class="so-grid-2">
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.tax_rate') }}</label>
                    <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="form().taxRate" (ngModelChange)="updateNumberField('taxRate', $event)" />
                  </div>
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.discount') }}</label>
                    <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="form().invoiceDiscount" (ngModelChange)="updateNumberField('invoiceDiscount', $event)" />
                  </div>
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.delivery_charge') }}</label>
                    <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="form().deliveryCharge" (ngModelChange)="updateNumberField('deliveryCharge', $event)" />
                  </div>
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.other_charge') }}</label>
                    <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="form().otherCharge" (ngModelChange)="updateNumberField('otherCharge', $event)" />
                  </div>
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.deposit_paid') }}</label>
                    <input class="pos-input" type="number" min="0" step="0.01" [disabled]="isReadOnly() || saving()" [ngModel]="form().depositAmount" (ngModelChange)="updateNumberField('depositAmount', $event)" />
                  </div>
                  <div>
                    <label class="so-field-label">{{ t('sales_orders.deposit_method') }}</label>
                    <select class="pos-input" [disabled]="isReadOnly() || saving()" [ngModel]="form().depositMethod" (ngModelChange)="updateField('depositMethod', $event)">
                      <option value="CASH">{{ t('sales_orders.terms_cash') }}</option>
                      <option value="KHQR">KHQR</option>
                      <option value="ABA">ABA</option>
                      <option value="WING">Wing</option>
                      <option value="CARD">{{ t('sales_orders.method_card') }}</option>
                      <option value="BANK_TRANSFER">{{ t('sales_orders.method_bank_transfer') }}</option>
                    </select>
                  </div>
                </div>
                <div class="so-checklist">
                  <div class="so-checklist-title">Before confirm</div>
                  <div class="so-check-item" [ngClass]="hasSelectedCustomer() ? 'is-ready' : 'is-missing'">
                    <span class="so-check-dot"></span>
                    <span>{{ hasSelectedCustomer() ? 'Customer selected' : 'Select a customer' }}</span>
                  </div>
                  <div class="so-check-item" [ngClass]="hasPopulatedLines() ? 'is-ready' : 'is-missing'">
                    <span class="so-check-dot"></span>
                    <span>{{ hasPopulatedLines() ? 'Product lines are ready' : 'Add at least one priced product line' }}</span>
                  </div>
                  <div class="so-check-item" [ngClass]="form().deliveryDate ? 'is-ready' : 'is-missing'">
                    <span class="so-check-dot"></span>
                    <span>{{ form().deliveryDate ? 'Delivery date set' : 'Set the delivery date' }}</span>
                  </div>
                </div>
              </div>

              <div class="so-summary-card">
                <div class="so-summary-title">{{ t('sales_orders.order_summary') }}</div>

                <div class="so-sum-row">
                  <span>{{ t('sales_orders.subtotal') }}</span>
                  <strong>{{ currencySymbol() }} {{ subtotal() | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row">
                  <span>{{ t('sales_orders.tax') }}</span>
                  <strong>{{ currencySymbol() }} {{ taxAmount() | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row">
                  <span>{{ t('sales_orders.discount') }}</span>
                  <strong>{{ currencySymbol() }} {{ form().invoiceDiscount | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row">
                  <span>{{ t('sales_orders.delivery_charge') }}</span>
                  <strong>{{ currencySymbol() }} {{ form().deliveryCharge | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row">
                  <span>{{ t('sales_orders.other_charge') }}</span>
                  <strong>{{ currencySymbol() }} {{ form().otherCharge | number:'1.2-2' }}</strong>
                </div>

                <div class="so-sum-divider"></div>

                <div class="so-sum-row so-sum-total">
                  <span>{{ t('sales_orders.total') }}</span>
                  <strong>{{ currencySymbol() }} {{ total() | number:'1.2-2' }}</strong>
                </div>

                <div class="so-sum-divider"></div>

                <div class="so-sum-row so-sum-deposit">
                  <span>{{ t('sales_orders.deposit_target') }}</span>
                  <strong>{{ currencySymbol() }} {{ depositAmount() | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row so-sum-paid">
                  <span>{{ t('sales_orders.actual_paid') }}</span>
                  <strong>{{ currencySymbol() }} {{ actualPaidAmount() | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row so-sum-balance">
                  <span>{{ t('sales_orders.balance_due') }}</span>
                  <strong>{{ currencySymbol() }} {{ balanceDue() | number:'1.2-2' }}</strong>
                </div>
                <div class="so-sum-row so-sum-old-balance">
                  <span>{{ t('sales_orders.customer_old_balance') }}</span>
                  <strong>{{ currencySymbol() }} {{ currentCustomerOutstanding() | number:'1.2-2' }}</strong>
                </div>
              </div>
            </div>
          </div>

          <div class="so-card" data-testid="sales-order-notes-card">
            <div class="so-card-header">{{ t('sales_orders.notes') }}</div>
            <textarea class="pos-input so-notes" [disabled]="isReadOnly() || saving()" [placeholder]="t('sales_orders.notes_placeholder')" [ngModel]="form().note" (ngModelChange)="updateField('note', $event)"></textarea>
          </div>

          <div class="so-footer-actions" data-testid="sales-order-actions">
            <div class="so-actions">
              <button class="so-btn-draft" [disabled]="saving() || isReadOnly()" (click)="saveDraft()">
                <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                {{ saving() ? 'Saving…' : t('sales_orders.save_draft') }}
              </button>
              <button class="so-btn-confirm" [disabled]="saving() || isReadOnly()" (click)="confirmOrder()">
                <app-icon name="check_circle" size="1rem" ariaHidden="true"></app-icon>
                {{ saving() ? 'Confirming…' : t('sales_orders.confirm_order') }}
              </button>
            </div>

            <div *ngIf="form().id" class="so-quick-actions">
              <a class="so-quick-btn" [href]="'/invoice/' + form().id" target="_blank">
                <app-icon name="receipt_long" size="0.9rem" ariaHidden="true"></app-icon>
                View Invoice
              </a>
              <a class="so-quick-btn" [href]="'/invoice/' + form().id + '?thermal=true'" target="_blank">
                <app-icon name="print" size="0.9rem" ariaHidden="true"></app-icon>
                Print Receipt
              </a>
              <a class="so-quick-btn" [routerLink]="['/delivery-notes']" [queryParams]="{ saleId: form().id }">
                <app-icon name="local_shipping" size="0.9rem" ariaHidden="true"></app-icon>
                Delivery Note
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    /* ── Page ── */
    .so-page { padding: 1.25rem 2rem; max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }

    /* ── Topbar ── */
    .so-topbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
    .so-topbar-left { display: flex; flex-direction: column; gap: 0.3rem; }
    .so-back-link { display: inline-flex; align-items: center; gap: 0.35rem; color: #2563eb; font-size: 0.82rem; font-weight: 500; text-decoration: none; }
    .so-back-link:hover { text-decoration: underline; }
    .so-title-row { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .so-page-title { font-size: 1.3rem; font-weight: 700; color: #0f172a; display: flex; align-items: baseline; flex-wrap: wrap; }
    .so-order-num { font-size: 1rem; font-weight: 500; color: #64748b; }

    /* ── Alerts ── */
    .so-alert-green { border: 1px solid #a7f3d0; background: #ecfdf5; border-radius: 0.75rem; padding: 0.7rem 1rem; font-size: 0.875rem; color: #065f46; }
    .so-alert-gray  { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 0.75rem; padding: 0.7rem 1rem; font-size: 0.875rem; color: #475569; }
    .so-alert-amber { border: 1px solid #fcd34d; background: #fffbeb; border-radius: 0.65rem; padding: 0.75rem 1rem; margin-top: 1rem; }
    .so-alert-amber-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #92400e; margin-bottom: 0.2rem; }
    .so-alert-amber-value { font-size: 1.1rem; font-weight: 700; color: #78350f; }
    .so-alert-amber-hint { font-size: 0.72rem; color: #92400e; margin-top: 0.15rem; }

    .so-body { display: block; }
    .so-main { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }

    /* ── Cards ── */
    .so-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.875rem; padding: 1.25rem; }
    .so-card-header { font-size: 0.68rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #64748b; margin-bottom: 1rem; }
    .so-card-header-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
    .so-card-header-row .so-card-header { margin-bottom: 0; }
    .so-section-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
    .so-section-title { font-size: 1rem; font-weight: 700; color: #0f172a; }
    .so-section-copy { font-size: 0.82rem; line-height: 1.5; color: #64748b; }
    .so-products-copy { margin-bottom: 0.85rem; }
    .so-mini-pills { display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .so-mini-pill { display: inline-flex; align-items: center; border-radius: 999px; background: #f8fafc; border: 1px solid #e2e8f0; color: #475569; font-size: 0.72rem; font-weight: 700; padding: 0.3rem 0.55rem; }

    /* ── Form field labels ── */
    .so-field-label { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 0.3rem; }
    .so-card-hint { font-size: 0.72rem; color: #94a3b8; margin-top: 0.15rem; }

    /* ── Grid ── */
    .so-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
    .so-col-span-2 { grid-column: span 2; }
    .so-customer-code { font-size: 0.75rem; color: #64748b; margin-top: 0.3rem; padding-left: 0.2rem; }

    /* ── Status badge ── */
    .so-status-badge { display: inline-flex; align-items: center; padding: 0.18rem 0.6rem; border-radius: 999px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }

    /* ── Buttons ── */
    .so-btn-ghost { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.5rem 0.9rem; border: 1px solid #e2e8f0; border-radius: 0.55rem; background: transparent; color: #475569; font-size: 0.85rem; font-weight: 500; cursor: pointer; transition: background 0.12s; white-space: nowrap; }
    .so-btn-ghost:hover:not(:disabled) { background: #f1f5f9; }
    .so-btn-ghost:disabled { opacity: 0.5; cursor: default; }
    .so-btn-add { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.4rem 0.8rem; border: 1px solid #2563eb; border-radius: 0.5rem; background: #eff6ff; color: #2563eb; font-size: 0.82rem; font-weight: 600; cursor: pointer; transition: background 0.12s; white-space: nowrap; }
    .so-btn-add:hover:not(:disabled) { background: #dbeafe; }
    .so-btn-add:disabled { opacity: 0.5; cursor: default; }
    .so-btn-remove { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border: none; border-radius: 0.4rem; background: transparent; color: #94a3b8; cursor: pointer; transition: background 0.12s, color 0.12s; }
    .so-btn-remove:hover:not(:disabled) { background: #fee2e2; color: #dc2626; }
    .so-btn-remove:disabled { opacity: 0.4; cursor: default; }

    /* ── Product lines ── */
    .so-line-table { border: 1px solid #e2e8f0; border-radius: 0.75rem; overflow: visible; }
    .so-line-head { display: grid; grid-template-columns: minmax(0,2fr) 90px 140px 110px 100px 44px; gap: 0.5rem; padding: 0.6rem 0.85rem; background: #f8fafc; border-bottom: 1px solid #e2e8f0; font-size: 0.68rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; }
    .so-line-row { display: grid; grid-template-columns: minmax(0,2fr) 90px 140px 110px 100px 44px; gap: 0.5rem; padding: 0.6rem 0.85rem; align-items: center; position: relative; }
    .so-line-row + .so-line-row { border-top: 1px solid #f1f5f9; }
    .so-line-product { display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
    .so-line-amount { font-weight: 700; color: #0f172a; font-size: 0.9rem; }
    .so-line-footer { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; border-top: 1px solid #e2e8f0; margin-top: 0.85rem; padding-top: 0.85rem; flex-wrap: wrap; }
    .so-line-footer-copy { font-size: 0.82rem; color: #64748b; }
    .so-line-footer-total { display: inline-flex; align-items: center; gap: 0.75rem; font-size: 0.9rem; }
    .so-line-footer-total span { color: #64748b; }
    .so-line-footer-total strong { color: #0f172a; font-size: 1rem; }

    /* ── Notes ── */
    .so-notes { min-height: 100px; width: 100%; resize: vertical; }

    /* ── Summary card ── */
    .so-summary-layout { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(280px, 360px); gap: 1rem; align-items: start; }
    .so-summary-fields { min-width: 0; }
    .so-summary-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.875rem; padding: 1.1rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .so-summary-title { font-size: 0.68rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #64748b; margin-bottom: 0.35rem; }
    .so-sum-row { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; font-size: 0.875rem; }
    .so-sum-row span { color: #6b7280; }
    .so-sum-row strong { font-weight: 600; color: #0f172a; }
    .so-sum-divider { height: 1px; background: #e2e8f0; margin: 0.25rem 0; }
    .so-sum-total { font-size: 0.95rem; font-weight: 700; }
    .so-sum-total span, .so-sum-total strong { color: #0f172a; font-weight: 700; }
    .so-sum-deposit { background: #f0fdf4; border-radius: 0.45rem; padding: 0.4rem 0.6rem; }
    .so-sum-deposit span { color: #166534; font-weight: 500; }
    .so-sum-deposit strong { color: #14532d; }
    .so-sum-paid { background: #eff6ff; border-radius: 0.45rem; padding: 0.4rem 0.6rem; }
    .so-sum-paid span { color: #1e40af; font-weight: 500; }
    .so-sum-paid strong { color: #1e3a8a; }
    .so-sum-balance { border: 1.5px solid #fcd34d; border-radius: 0.45rem; padding: 0.4rem 0.6rem; background: #fffbeb; }
    .so-sum-balance span { color: #92400e; font-weight: 500; }
    .so-sum-balance strong { color: #78350f; }
    .so-sum-old-balance { background: #f8fafc; border-radius: 0.45rem; padding: 0.4rem 0.6rem; }
    .so-sum-old-balance span { color: #64748b; }
    .so-sum-old-balance strong { color: #334155; }
    .so-checklist { margin-top: 0.9rem; border: 1px dashed #cbd5e1; border-radius: 0.85rem; padding: 0.9rem; display: grid; gap: 0.55rem; background: #fcfcfd; }
    .so-checklist-title { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; }
    .so-check-item { display: flex; align-items: center; gap: 0.55rem; font-size: 0.85rem; }
    .so-check-dot { width: 0.65rem; height: 0.65rem; border-radius: 999px; background: #cbd5e1; flex-shrink: 0; }
    .so-check-item.is-ready { color: #166534; }
    .so-check-item.is-ready .so-check-dot { background: #22c55e; }
    .so-check-item.is-missing { color: #92400e; }
    .so-check-item.is-missing .so-check-dot { background: #f59e0b; }

    /* ── Action buttons ── */
    .so-footer-actions { display: flex; flex-direction: column; gap: 0.85rem; }
    .so-actions { display: flex; gap: 0.75rem; }
    .so-btn-draft { display: flex; align-items: center; justify-content: center; gap: 0.5rem; width: 100%; padding: 0.65rem 1rem; border: 1px solid #e2e8f0; border-radius: 0.6rem; background: #ffffff; color: #374151; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background 0.12s; }
    .so-btn-draft:hover:not(:disabled) { background: #f1f5f9; }
    .so-btn-draft:disabled { opacity: 0.5; cursor: default; }
    .so-btn-confirm { display: flex; align-items: center; justify-content: center; gap: 0.5rem; width: 100%; padding: 0.7rem 1rem; border: none; border-radius: 0.6rem; background: #16a34a; color: #ffffff; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background 0.12s; }
    .so-btn-confirm:hover:not(:disabled) { background: #15803d; }
    .so-btn-confirm:disabled { opacity: 0.5; cursor: default; }

    /* ── Grid 3 cols ── */
    .so-grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.85rem; }

    /* ── Delivery section ── */
    .so-delivery-section { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px dashed #e2e8f0; }
    .so-delivery-section-label { display: flex; align-items: center; gap: 0.4rem; font-size: 0.68rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; margin-bottom: 0.85rem; }

    /* ── Quick actions ── */
    .so-quick-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
    .so-quick-btn { display: flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0.5rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.55rem; background: #f8fafc; color: #374151; font-size: 0.82rem; font-weight: 500; text-decoration: none; transition: background 0.12s; cursor: pointer; }
    .so-quick-btn:hover { background: #f1f5f9; color: #0f172a; }

    /* ── Responsive ── */

    @media (max-width: 1024px) {
      .so-page { padding: 1rem 1.25rem 5rem; }
      .so-summary-layout { grid-template-columns: 1fr; }
      .so-line-head { grid-template-columns: minmax(0,2fr) 70px 80px 80px 80px 34px; }
      .so-line-row { grid-template-columns: minmax(0,2fr) 70px 80px 80px 80px 34px; }
      .so-line-table { overflow-x: auto; }
      .so-line-head, .so-line-row { font-size: 0.67rem; }
      .so-card { padding: 1rem; }
      .so-grid-3 { grid-template-columns: 1fr 1fr; }
    }

    /* Small tablet / large phone (≤768px): single column */
    @media (max-width: 768px) {
      .so-page { padding: 0.75rem 1rem 5rem; }
      .so-actions { flex-direction: column; }
      .so-section-title-row { flex-direction: column; }
      .so-btn-draft, .so-btn-confirm { flex: 1; }
      .so-quick-actions { flex-direction: row; flex-wrap: wrap; }
      .so-quick-btn { flex: 1; min-width: 120px; }
      .so-grid-2, .so-grid-3 { grid-template-columns: 1fr 1fr; }
      .so-col-span-2 { grid-column: span 2; }
      .so-line-head { display: none; }
      .so-line-row { grid-template-columns: 1fr; gap: 0.6rem; }
      .so-line-row > div { width: 100%; }
      .so-card { padding: 0.9rem; }
      .so-line-footer { align-items: flex-start; flex-direction: column; }
    }

    /* Phone (≤480px): full single column */
    @media (max-width: 480px) {
      .so-grid-2, .so-grid-3 { grid-template-columns: 1fr; }
      .so-col-span-2 { grid-column: span 1; }
      .so-line-row { grid-template-columns: 1fr 1fr; gap: 0.4rem; }
      .so-line-row > :first-child { grid-column: span 2; }
      .so-page { padding: 0.65rem 0.75rem 5rem; }
      .so-title-row { align-items: flex-start; }
      .so-topbar { flex-direction: column; }
    }
  `]
})
export class SalesOrderFormPageComponent {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private currency = inject(CurrencyService);

  readonly currencySymbol = this.currency.symbol;

  customers = signal<any[]>([]);
  products = signal<any[]>([]);
  units = signal<Unit[]>([]);
  currentOrder = signal<any | null>(null);
  saving = signal(false);
  loading = signal(false);
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  initialSnapshot = signal('');
  showLeaveConfirm = signal(false);
  private leaveSubject: Subject<boolean> | null = null;

  form = signal<SalesOrderForm>(emptySalesOrderForm());

  isEditMode = computed(() => !!this.route.snapshot.paramMap.get('id'));
  formStatus = computed(() => this.currentOrder()?.status || 'DRAFT');
  isReadOnly = computed(() => isSalesOrderFinalized(this.formStatus()));

  customerOptions = computed<SearchSelectOption[]>(() =>
    this.customers().map((customer) => ({
      value: customer.id,
      label: customer.displayName || customer.nameEn || customer.nameKm || `Customer #${customer.id}`,
      meta: customer.customerCode || customer.code || null,
      searchText: `${customer.phone || ''} ${customer.email || ''} ${customer.address || ''}`
    }))
  );

  productOptions = computed<SearchSelectOption[]>(() =>
    this.products().map((product) => ({
      value: product.id,
      label: product.nameKm || product.nameEn || `Product #${product.id}`,
      meta: null,
      searchText: `${product.nameEn || ''} ${product.nameKm || ''} ${product.sku || ''} ${product.barcode || ''}`
    }))
  );

  currentCustomer = computed(() =>
    this.customers().find((customer) => Number(customer.id) === Number(this.form().customerId || 0)) || null
  );

  subtotal = computed(() => this.form().lines.reduce((sum, line) => sum + lineAmount(line), 0));
  taxAmount = computed(() => Number((((this.subtotal() - this.form().invoiceDiscount) * this.form().taxRate) / 100).toFixed(2)));
  total = computed(() => Number((this.subtotal() - this.form().invoiceDiscount + this.taxAmount() + this.form().deliveryCharge + this.form().otherCharge).toFixed(2)));
  depositAmount = computed(() => Number(this.form().depositAmount || 0));
  actualPaidAmount = computed(() => Number(this.currentOrder()?.paidAmount || 0));
  balanceDue = computed(() => Math.max(0, Number((this.total() - this.depositAmount()).toFixed(2))));
  currentCustomerOutstanding = computed(() => Number(this.currentCustomer()?.creditBalance || 0));

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const customerId = Number(params.get('customerId') || 0);
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
    });
    this.currency.load();
    this.loadData();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  hasUnsavedChanges() {
    if (this.saving() || this.isReadOnly()) return false;
    return JSON.stringify(this.form()) !== this.initialSnapshot();
  }

  canDeactivate(): boolean | Observable<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    this.showLeaveConfirm.set(true);
    this.leaveSubject = new Subject<boolean>();
    return this.leaveSubject.asObservable();
  }

  confirmLeave() {
    this.showLeaveConfirm.set(false);
    this.leaveSubject?.next(true);
    this.leaveSubject?.complete();
    this.leaveSubject = null;
  }

  cancelLeave() {
    this.showLeaveConfirm.set(false);
    this.leaveSubject?.next(false);
    this.leaveSubject?.complete();
    this.leaveSubject = null;
  }

  hasCustomerFilter() {
    return this.customerFilterId() !== null;
  }

  resetForm() {
    if (this.isEditMode()) {
      this.loadOrder();
      return;
    }
    this.form.set(emptySalesOrderForm());
    if (this.customerFilterId()) this.onCustomerChange(this.customerFilterId());
    this.captureSnapshot();
  }

  updateField(field: keyof SalesOrderForm, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateNumberField(field: 'invoiceDiscount' | 'taxRate' | 'deliveryCharge' | 'otherCharge' | 'depositAmount', value: any) {
    const numeric = Number(value);
    this.form.set({ ...this.form(), [field]: Number.isFinite(numeric) ? numeric : 0 });
  }

  addLine() {
    this.form.set({ ...this.form(), lines: [...this.form().lines, { productId: null, quantity: 1, unitId: null, unitPrice: 0 }] });
  }

  removeLine(index: number) {
    if (this.form().lines.length === 1) return;
    this.form.set({ ...this.form(), lines: this.form().lines.filter((_, i) => i !== index) });
  }

  updateLine(index: number, field: keyof SalesOrderLineForm, value: any) {
    const lines = [...this.form().lines];
    const line = lines[index];
    if (!line) return;
    const numeric = Number(value);
    if (field === 'quantity') {
      line.quantity = Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
    } else if (field === 'unitId') {
      line.unitId = value ? Number(value) : null;
    } else if (field === 'unitPrice') {
      line.unitPrice = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
    } else {
      line.productId = value ? Number(value) : null;
    }
    this.form.set({ ...this.form(), lines });
  }

  selectProduct(index: number, productId: number | null) {
    const lines = [...this.form().lines];
    const line = lines[index];
    if (!line) return;
    line.productId = productId ? Number(productId) : null;
    const product = this.products().find((item) => Number(item.id) === Number(productId));
    if (product) {
      line.unitId = product.saleUnitId ?? null;
      line.unitPrice = Number(product.price || 0);
    } else {
      line.unitId = null;
    }
    this.form.set({ ...this.form(), lines });
  }

  unitOptionsForLine(index: number) {
    const line = this.form().lines[index];
    if (!line?.productId) return [];
    const product = this.products().find((item) => Number(item.id) === Number(line.productId));
    if (!product) return [];
    const unitId = Number(product.saleUnitId || product.stockUnitId || product.purchaseUnitId || 0);
    return unitId > 0 ? this.units().filter((unit) => Number(unit.id) === unitId) : [];
  }

  unitDisplay(unit: Unit) {
    const primary = this.i18n.lang() === 'km'
      ? (unit.nameKm || unit.nameEn || unit.name || unit.code)
      : (unit.nameEn || unit.name || unit.nameKm || unit.code);
    return `${unit.code} • ${primary}`;
  }

  populatedLineCount() {
    return this.form().lines.filter((line) => Number(line.productId) > 0 && Number(line.quantity) > 0).length;
  }

  hasSelectedCustomer() {
    return Number(this.form().customerId || 0) > 0;
  }

  hasPopulatedLines() {
    return this.form().lines.some((line) => Number(line.productId) > 0 && Number(line.quantity) > 0 && Number(line.unitPrice) >= 0);
  }

  onCustomerChange(customerId: number | null) {
    const customer = this.customers().find((item) => Number(item.id) === Number(customerId));
    this.form.set({
      ...this.form(),
      customerId: customerId ? Number(customerId) : null,
      paymentTerms: customer?.paymentTerms || this.form().paymentTerms || 'CASH'
    });
  }

  lineAmountValue(line: SalesOrderLineForm) {
    return lineAmount(line);
  }

  saveDraft() {
    if (this.saving() || this.isReadOnly()) return;
    const payload = buildSalesOrderPayload(this.form(), (key) => this.toast.error(this.t(key)));
    if (!payload) return;
    this.saving.set(true);
    const request = this.form().id
      ? this.api.put<any>(`/api/pos/sales/${this.form().id}`, payload)
      : this.api.post<any>('/api/pos/sales', payload);
    request.subscribe({
      next: (order) => {
        this.currentOrder.set(order);
        this.form.set(toSalesOrderForm(order));
        this.captureSnapshot();
        this.toast.success(this.isEditMode() ? this.t('sales_orders.updated_success') : this.t('sales_orders.created_success'));
        // Navigate to the order's edit page so quick-actions are available
        if (!this.isEditMode()) {
          this.router.navigate(['/sales-orders', order.id, 'edit']);
        }
      },
      error: (err) => this.toast.error(err?.error?.message || this.t('sales_orders.error_save')),
      complete: () => this.saving.set(false)
    });
  }

  confirmOrder() {
    if (this.saving() || this.isReadOnly()) return;
    const payload = buildSalesOrderPayload(this.form(), (key) => this.toast.error(this.t(key)));
    if (!payload) return;
    this.saving.set(true);
    const request = this.form().id
      ? this.api.put<any>(`/api/pos/sales/${this.form().id}`, payload)
      : this.api.post<any>('/api/pos/sales', payload);
    request.subscribe({
      next: (order) => {
        const currentPaid = Number(order.paidAmount || 0);
        const depositTarget = Math.max(0, Number(this.form().depositAmount || 0));
        if (depositTarget < currentPaid) {
          this.toast.error('Deposit cannot be lower than the amount already paid on this order');
          this.saving.set(false);
          return;
        }
        const depositToPost = Number((depositTarget - currentPaid).toFixed(2));
        const continueAfterDeposit = (latestOrder: any) => {
          const latestPaid = Number(latestOrder?.paidAmount || 0);
          const latestTotal = Number(latestOrder?.grandTotal || 0);
          if (latestPaid >= latestTotal && latestTotal > 0) {
            this.currentOrder.set(latestOrder);
            this.form.set(toSalesOrderForm(latestOrder));
            this.captureSnapshot();
            this.toast.success(this.t('sales_orders.confirmed_success'));
            this.saving.set(false);
            this.router.navigate(['/sales-orders']);
            return;
          }
          this.api.put<any>(`/api/pos/sales/${latestOrder.id}/hold`, {}).subscribe({
            next: (confirmed) => {
              this.currentOrder.set(confirmed);
              this.form.set(toSalesOrderForm(confirmed));
              this.captureSnapshot();
              this.toast.success(this.t('sales_orders.confirmed_success'));
              this.router.navigate(['/sales-orders']);
            },
            error: (err) => this.toast.error(err?.error?.message || 'Failed to confirm sales order'),
            complete: () => this.saving.set(false)
          });
        };

        if (depositToPost > 0) {
          this.api.post<any>(`/api/pos/sales/${order.id}/pay`, {
            payments: [{ method: this.form().depositMethod || 'CASH', amount: depositToPost }]
          }).subscribe({
            next: (paidOrder) => continueAfterDeposit(paidOrder),
            error: (err) => {
              this.toast.error(err?.error?.message || this.t('sales_orders.error_post_deposit'));
              this.saving.set(false);
            }
          });
          return;
        }

        continueAfterDeposit(order);
      },
      error: (err) => {
        this.toast.error(err?.error?.message || this.t('sales_orders.error_save'));
        this.saving.set(false);
      }
    });
  }

  currentStatusLabel() {
    return this.t(statusLabelKey(this.formStatus()));
  }

  statusClass(status: string) {
    return statusPillClass(status);
  }

  private loadData() {
    this.loading.set(true);
    forkJoin({
      customers: this.api.get<any>('/api/customers?size=200'),
      products: this.api.get<any>('/api/products?size=200&active=true&sellable=true'),
      units: this.api.get<any>('/api/units?size=500&active=true')
    }).subscribe({
      next: (res) => {
        this.customers.set(res.customers?.content || res.customers || []);
        this.products.set(res.products?.content || res.products || []);
        this.units.set(Array.isArray(res.units) ? res.units : (res.units?.content || []));
        if (this.isEditMode()) {
          this.loadOrder();
          return;
        }
        this.form.set(this.applyProductDefaults(emptySalesOrderForm()));
        const customerId = this.customerFilterId();
        if (customerId) this.onCustomerChange(customerId);
        this.captureSnapshot();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to load sales order data'),
      complete: () => this.loading.set(false)
    });
  }

  private loadOrder() {
    const id = Number(this.route.snapshot.paramMap.get('id') || 0);
    if (!id) return;
    this.api.get<any>(`/api/pos/sales/${id}`).subscribe({
      next: (order) => {
        this.currentOrder.set(order);
        this.form.set(this.applyProductDefaults(toSalesOrderForm(order)));
        this.captureSnapshot();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to load sales order');
        this.router.navigate(['/sales-orders']);
      }
    });
  }

  private captureSnapshot() {
    this.initialSnapshot.set(JSON.stringify(this.form()));
  }

  private applyProductDefaults(form: SalesOrderForm): SalesOrderForm {
    return {
      ...form,
      lines: form.lines.map((line) => {
        const product = this.products().find((item) => Number(item.id) === Number(line.productId));
        return {
          ...line,
          unitId: line.unitId ?? product?.saleUnitId ?? null
        };
      })
    };
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
