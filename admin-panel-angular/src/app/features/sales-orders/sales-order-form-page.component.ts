import { CommonModule, DecimalPipe, NgClass } from '@angular/common';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subject, forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyService } from '../../core/services/currency.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  SearchSelectComponent,
  SearchSelectOption,
} from '../../shared/components/search-select/search-select.component';
import { Category, Product, Unit } from '../../pos/models/product.model';
import {
  SalesOrderForm,
  SalesOrderLineForm,
  buildSalesOrderPayload,
  emptySalesOrderForm,
  isSalesOrderFinalized,
  lineAmount,
  newSalesOrderLine,
  statusLabelKey,
  statusPillClass,
  toSalesOrderForm,
} from './sales-orders.shared';

type InlineFooterField =
  | 'invoiceDiscount'
  | 'taxRate'
  | 'deliveryCharge'
  | 'otherCharge'
  | 'depositAmount'
  | 'depositMethod';
type SaveMenuAction = 'default' | 'print' | 'close' | 'new';
type SalesDocumentType = 'INVOICE' | 'RECEIPT';
type SalesOrderCustomization = {
  showShipping: boolean;
  showTotalDiscount: boolean;
  showTaxRate: boolean;
  showExtraCharge: boolean;
  showDeposit: boolean;
  showTransactionNumbers: boolean;
  showTags: boolean;
  showDateColumn: boolean;
  showProductServiceColumn: boolean;
  showSkuColumn: boolean;
  showDescriptionColumn: boolean;
  showTaxColumn: boolean;
};

@Component({
  selector: 'app-sales-order-form-page',
  imports: [
    CommonModule,
    FormsModule,
    NgClass,
    RouterLink,
    IconComponent,
    SearchSelectComponent,
    DecimalPipe,
  ],
  template: `
    <div class="so-page animate-slideUp">
      <!-- ── Leave-page confirm modal ── -->
      @if (showLeaveConfirm()) {
        <div
          class="fixed inset-0 z-[999] flex items-center justify-center bg-black/40 backdrop-blur-sm"
        >
          <div class="mx-4 w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div class="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100">
              <app-icon
                name="warning"
                size="1.5rem"
                class="text-amber-600"
                ariaHidden="true"
              ></app-icon>
            </div>
            <div class="mb-1 text-base font-semibold text-slate-800">
              {{ t('sales_orders.unsaved_title') }}
            </div>
            <p class="mb-5 text-sm text-slate-500">{{ t('sales_orders.unsaved_confirm') }}</p>
            <div class="flex justify-end gap-3">
              <button class="pos-secondary-button" (click)="cancelLeave()">
                {{ t('common.cancel') }}
              </button>
              <button class="pos-button bg-amber-600 hover:bg-amber-700" (click)="confirmLeave()">
                {{ t('sales_orders.leave_anyway') }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ── Page header ── -->
      <div class="so-topbar">
        <div class="so-topbar-left">
          <a
            class="so-back-link"
            [routerLink]="
              isReceiptMode()
                ? '/sales-receipts'
                : isEstimateMode()
                  ? '/estimates'
                  : isSalesOrderForm()
                    ? '/sales-orders'
                    : '/sales-invoices'
            "
          >
            <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
            {{ t('sales_orders.back_to_list') }}
          </a>
          <div class="so-title-row">
            <div class="so-page-title">
              {{ formPageTitle() }}
              @if (form().id) {
                <span class="so-order-num">&nbsp;#{{ form().id }}</span>
              }
            </div>
            <span class="so-status-badge" [ngClass]="statusClass(formStatus())">{{
              currentStatusLabel()
            }}</span>
          </div>
        </div>
        <div class="so-topbar-right">
          <div class="so-balance-due" aria-live="polite">
            <span>{{ topAmountLabel() }}</span>
            <strong>{{ currencySymbol() }} {{ totalDueAmount() | number: '1.2-2' }}</strong>
          </div>
          <button class="so-btn-ghost" (click)="resetForm()" [disabled]="saving() || isReadOnly()">
            <app-icon name="restart_alt" size="1rem" ariaHidden="true"></app-icon>
            {{ t('common.reset') }}
          </button>
        </div>
      </div>

      @if (hasCustomerFilter()) {
        <div class="so-alert-green">
          {{ t('sales_orders.filtered_for_customer') }}
          <strong>{{ customerFilterLabel() || '#' + customerFilterId() }}</strong
          >.
        </div>
      }
      @if (isReadOnly()) {
        <div class="so-alert-gray">
          {{ t('sales_orders.read_only') }}
        </div>
      }

      <div class="so-body">
        <div class="so-main">
          <!-- Customer card -->
          <div class="so-card" data-testid="sales-order-customer-card">
            <div class="so-card-header-row">
              <div class="so-card-header">
                {{ isEstimateMode() ? 'Quotation Details' : t('sales_orders.order_details') }}
              </div>
              <button type="button" class="so-link-action" (click)="openCustomizePanel()">
                <app-icon name="tune" size="0.95rem" ariaHidden="true"></app-icon>
                {{ t('sales_orders.customize') }}
              </button>
            </div>
            <div class="so-grid-2">
              <div>
                <label class="so-field-label">{{ t('sales_orders.select_customer') }}</label>
                <app-search-select
                  [(ngModel)]="form().customerId"
                  [options]="customerOptions()"
                  [placeholder]="t('sales_orders.select_customer')"
                  [emptyMessage]="t('sales_orders.no_customers')"
                  [searchPlaceholder]="t('sales_orders.search_customer')"
                  density="compact"
                  [panelMinWidth]="560"
                  [addNewLabel]="t('sales_orders.add_new_customer')"
                  [disabled]="isReadOnly() || saving()"
                  (ngModelChange)="onCustomerChange($event)"
                  (addNew)="createCustomer($event)"
                >
                </app-search-select>
                @if (currentCustomer()?.customerCode || currentCustomer()?.code) {
                  <div class="so-customer-code">
                    {{ t('sales_orders.customer_code') }}:
                    {{ currentCustomer()?.customerCode || currentCustomer()?.code }}
                  </div>
                }
              </div>
              <div>
                <label class="so-field-label">{{
                  isEstimateMode() ? 'Quotation Date' : t('sales_orders.order_date')
                }}</label>
                <div class="so-date-input-wrap">
                  <input
                    class="pos-input so-date-input"
                    type="text"
                    inputmode="numeric"
                    placeholder="dd-mm-yyyy"
                    [disabled]="isReadOnly() || saving()"
                    [value]="displayDateValue(form().orderDate)"
                    (click)="openDatePicker(orderDatePicker)"
                    (focus)="openDatePicker(orderDatePicker)"
                    (change)="updateDateField('orderDate', $any($event.target).value)"
                  />
                  <button
                    type="button"
                    class="so-date-picker-btn"
                    tabindex="-1"
                    aria-hidden="true"
                    [disabled]="isReadOnly() || saving()"
                  >
                    <app-icon name="calendar_month" size="1.15rem" ariaHidden="true"></app-icon>
                  </button>
                  <input
                    #orderDatePicker
                    class="so-native-date-input"
                    type="date"
                    [disabled]="isReadOnly() || saving()"
                    [value]="form().orderDate"
                    (change)="updateField('orderDate', $any($event.target).value)"
                    aria-label="Invoice date picker"
                  />
                </div>
                @if (localizedDateLabel(form().orderDate)) {
                  <div class="so-date-display">{{ localizedDateLabel(form().orderDate) }}</div>
                }
              </div>
              @if (!isReceiptMode() && !isEstimateMode()) {
                <div>
                  <label class="so-field-label">{{ t('sales_orders.table.due_date') }}</label>
                  <div class="so-date-input-wrap">
                    <input
                      class="pos-input so-date-input"
                      type="text"
                      inputmode="numeric"
                      placeholder="dd-mm-yyyy"
                      [disabled]="isReadOnly() || saving()"
                      [value]="displayDateValue(form().deliveryDate)"
                      (click)="openDatePicker(dueDatePicker)"
                      (focus)="openDatePicker(dueDatePicker)"
                      (change)="updateDateField('deliveryDate', $any($event.target).value)"
                    />
                    <button
                      type="button"
                      class="so-date-picker-btn"
                      tabindex="-1"
                      aria-hidden="true"
                      [disabled]="isReadOnly() || saving()"
                    >
                      <app-icon name="calendar_month" size="1.15rem" ariaHidden="true"></app-icon>
                    </button>
                    <input
                      #dueDatePicker
                      class="so-native-date-input"
                      type="date"
                      [disabled]="isReadOnly() || saving()"
                      [value]="form().deliveryDate"
                      (change)="updateField('deliveryDate', $any($event.target).value)"
                      aria-label="Due date picker"
                    />
                  </div>
                  @if (localizedDateLabel(form().deliveryDate)) {
                    <div class="so-date-display">{{ localizedDateLabel(form().deliveryDate) }}</div>
                  }
                </div>
              }
              @if (isEstimateMode()) {
                <div>
                  <label class="so-field-label">Expiry Date</label>
                  <div class="so-date-input-wrap">
                    <input
                      class="pos-input so-date-input"
                      type="text"
                      inputmode="numeric"
                      placeholder="dd-mm-yyyy"
                      [disabled]="isReadOnly() || saving()"
                      [value]="displayDateValue(form().estimateExpiryDate)"
                      (click)="openDatePicker(expiryDatePicker)"
                      (focus)="openDatePicker(expiryDatePicker)"
                      (change)="updateField('estimateExpiryDate', $any($event.target).value)"
                    />
                    <button
                      type="button"
                      class="so-date-picker-btn"
                      tabindex="-1"
                      aria-hidden="true"
                      [disabled]="isReadOnly() || saving()"
                    >
                      <app-icon name="calendar_month" size="1.15rem" ariaHidden="true"></app-icon>
                    </button>
                    <input
                      #expiryDatePicker
                      class="so-native-date-input"
                      type="date"
                      [disabled]="isReadOnly() || saving()"
                      [value]="form().estimateExpiryDate"
                      (change)="updateField('estimateExpiryDate', $any($event.target).value)"
                      aria-label="Quotation expiry date picker"
                    />
                  </div>
                  @if (localizedDateLabel(form().estimateExpiryDate)) {
                    <div class="so-date-display">
                      {{ localizedDateLabel(form().estimateExpiryDate) }}
                    </div>
                  }
                </div>
              }
            </div>
            @if (salesCustomization().showTransactionNumbers || salesCustomization().showTags) {
              <div class="so-advanced-section">
                <div class="so-grid-2">
                  @if (salesCustomization().showTransactionNumbers) {
                    <div>
                      <label class="so-field-label">{{ t('sales_orders.payment_terms') }}</label>
                      <select
                        class="pos-input"
                        [disabled]="isReadOnly() || saving() || isReceiptMode()"
                        [ngModel]="form().paymentTerms"
                        (ngModelChange)="updateField('paymentTerms', $event)"
                      >
                        <option value="CASH">{{ t('sales_orders.terms_cash') }}</option>
                        <option value="CREDIT">{{ t('sales_orders.terms_credit') }}</option>
                        <option value="NET 7">Net 7</option>
                        <option value="NET 30">Net 30</option>
                      </select>
                    </div>
                  }
                  @if (salesCustomization().showTags) {
                    <div>
                      <label class="so-field-label">{{ t('sales_orders.order_name') }}</label>
                      <input
                        class="pos-input"
                        [disabled]="isReadOnly() || saving()"
                        [placeholder]="t('sales_orders.order_name_placeholder')"
                        [ngModel]="form().displayName"
                        (ngModelChange)="updateField('displayName', $event)"
                      />
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Products card -->
          <div class="so-card" data-testid="sales-order-products-card">
            <div class="so-card-header-row">
              <div>
                <div class="so-card-header">{{ t('sales_orders.line_items') }}</div>
              </div>
              <button class="so-btn-add" (click)="addLine()" [disabled]="isReadOnly() || saving()">
                <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
                {{ t('sales_orders.add_line') }}
              </button>
            </div>
            <div class="so-line-table-wrap">
              <table class="so-line-items-table">
                <thead>
                  <tr>
                    <th class="so-line-index-head">#</th>
                    @if (salesCustomization().showDateColumn) {
                      <th>{{ t('sales_orders.date') }}</th>
                    }
                    @if (salesCustomization().showProductServiceColumn) {
                      <th>{{ t('sales_orders.product_service') }}</th>
                    }
                    @if (salesCustomization().showSkuColumn) {
                      <th>{{ t('sales_orders.sku') }}</th>
                    }
                    @if (salesCustomization().showDescriptionColumn) {
                      <th>{{ t('sales_orders.description') }}</th>
                    }
                    <th class="so-line-qty-head">{{ t('sales_orders.qty') }}</th>
                    <th class="so-line-unit-head">{{ t('sales_orders.unit') }}</th>
                    <th class="so-line-rate-head">{{ t('sales_orders.rate') }}</th>
                    <th class="so-line-items-table-number so-line-amount-head">
                      {{ t('sales_orders.amount') }}
                    </th>
                    @if (salesCustomization().showTaxColumn) {
                      <th class="so-line-tax-head">{{ t('sales_orders.tax_short') }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (line of form().lines; track trackByLineIndex(i, line); let i = $index) {
                    <tr
                      [class.so-line-editing]="isLineEditing(i, line)"
                      (click)="startLineEdit(i)"
                      (focusin)="handleLineFocusIn(i, $event)"
                      (focusout)="finishLineEditOnBlur(i, line, $event)"
                    >
                      <td class="so-line-index">
                        <div class="so-line-index-inner">
                          <button
                            type="button"
                            class="so-row-insert-btn"
                            [attr.aria-label]="t('sales_orders.add_line')"
                            [disabled]="isReadOnly() || saving()"
                            (click)="$event.stopPropagation(); insertLineAfter(i)"
                          >
                            <app-icon name="add_circle" size="1.15rem" ariaHidden="true"></app-icon>
                          </button>
                          <span class="so-row-drag-handle" aria-hidden="true">
                            <span></span><span></span><span></span><span></span><span></span
                            ><span></span>
                          </span>
                          <span class="so-line-index-number">{{ i + 1 }}</span>
                        </div>
                      </td>
                      @if (salesCustomization().showDateColumn) {
                        <td class="so-line-date-cell">
                          <button
                            type="button"
                            class="so-cell-display"
                            (click)="startLineEdit(i, true)"
                          >
                            {{ form().orderDate }}
                          </button>
                        </td>
                      }
                      @if (salesCustomization().showProductServiceColumn) {
                        <td class="so-line-items-table-product">
                          @if (isLineEditing(i, line)) {
                            <app-search-select
                              (pointerdown)="$event.stopPropagation()"
                              (mousedown)="$event.stopPropagation()"
                              (focusin)="$event.stopPropagation()"
                              (click)="$event.stopPropagation()"
                              [ngModel]="line.productId"
                              (ngModelChange)="selectProduct(i, $event)"
                              [options]="productOptions()"
                              [placeholder]="t('sales_orders.search_item')"
                              [emptyMessage]="t('sales_orders.no_items')"
                              [searchPlaceholder]="t('sales_orders.search_item')"
                              density="compact"
                              [panelMinWidth]="680"
                              [addNewLabel]="t('sales_orders.add_new_product')"
                              (addNew)="createProduct($event)"
                              [disabled]="isReadOnly() || saving()"
                            >
                            </app-search-select>
                          } @else {
                            <button
                              type="button"
                              class="so-cell-display so-cell-display-product"
                              (click)="startLineEdit(i, true)"
                            >
                              {{ productLabel(line) }}
                            </button>
                          }
                        </td>
                      }
                      @if (salesCustomization().showSkuColumn) {
                        <td class="so-line-sku-cell">
                          {{ productSku(line) || '—' }}
                        </td>
                      }
                      @if (salesCustomization().showDescriptionColumn) {
                        <td class="so-line-items-table-description">
                          @if (isLineEditing(i, line)) {
                            <input
                              class="pos-input"
                              [disabled]="isReadOnly() || saving()"
                              [placeholder]="t('sales_orders.description_placeholder')"
                              [ngModel]="line.note"
                              (ngModelChange)="updateLine(i, 'note', $event)"
                            />
                          } @else {
                            <button
                              type="button"
                              class="so-cell-display"
                              (click)="startLineEdit(i, true)"
                            >
                              {{ line.note || productLabel(line) }}
                            </button>
                          }
                        </td>
                      }
                      <td class="so-line-qty-cell">
                        @if (isLineEditing(i, line)) {
                          <input
                            class="pos-input"
                            type="number"
                            min="1"
                            step="1"
                            [disabled]="isReadOnly() || saving()"
                            [ngModel]="line.quantity"
                            (ngModelChange)="updateLine(i, 'quantity', $event)"
                          />
                        } @else {
                          <button
                            type="button"
                            class="so-cell-display so-cell-display-number"
                            (click)="startLineEdit(i, true)"
                          >
                            {{ line.quantity | number: '1.0-2' }}
                          </button>
                        }
                      </td>
                      <td class="so-line-unit-cell">
                        @if (isLineEditing(i, line)) {
                          <select
                            class="pos-input"
                            [disabled]="isReadOnly() || saving() || !unitOptionsForLine(i).length"
                            [ngModel]="line.unitId"
                            (ngModelChange)="updateLine(i, 'unitId', $event)"
                          >
                            <option [ngValue]="null">{{ t('sales_orders.select_unit') }}</option>
                            @for (unit of unitOptionsForLine(i); track unit) {
                              <option [ngValue]="unit.id">{{ unitDisplay(unit) }}</option>
                            }
                          </select>
                        } @else {
                          <button
                            type="button"
                            class="so-cell-display"
                            (click)="startLineEdit(i, true)"
                          >
                            {{ unitLabel(line) }}
                          </button>
                        }
                      </td>
                      <td class="so-line-rate-cell">
                        @if (isLineEditing(i, line)) {
                          <input
                            class="pos-input"
                            type="number"
                            min="0"
                            step="0.01"
                            [disabled]="isReadOnly() || saving()"
                            [ngModel]="line.unitPrice"
                            (ngModelChange)="updateLine(i, 'unitPrice', $event)"
                          />
                        } @else {
                          <button
                            type="button"
                            class="so-cell-display so-cell-display-number"
                            (click)="startLineEdit(i, true)"
                          >
                            {{ line.unitPrice | number: '1.2-2' }}
                          </button>
                        }
                      </td>
                      <td class="so-line-items-table-number so-line-amount">
                        <div class="so-line-amount-inner">
                          <span
                            >{{ currencySymbol() }}
                            {{ lineAmountValue(line) | number: '1.2-2' }}</span
                          >
                          <button
                            class="so-btn-remove"
                            (click)="$event.stopPropagation(); removeLine(i)"
                            [disabled]="isReadOnly() || saving() || form().lines.length === 1"
                            title="Remove"
                          >
                            <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                          </button>
                        </div>
                      </td>
                      @if (salesCustomization().showTaxColumn) {
                        <td class="so-line-tax-cell">
                          <input
                            class="so-line-tax-checkbox"
                            type="checkbox"
                            [checked]="form().taxRate > 0"
                            [disabled]="isReadOnly() || saving()"
                            (change)="setLineTaxEnabled($any($event.target).checked)"
                          />
                        </td>
                      }
                    </tr>
                  }
                </tbody>
                <tfoot>
                  <tr class="so-line-controls-row">
                    <td [attr.colspan]="lineTableColspan()">
                      <div class="so-line-controls">
                        <button
                          type="button"
                          class="so-line-control-btn"
                          (click)="addLine()"
                          [disabled]="isReadOnly() || saving()"
                        >
                          <app-icon name="add" size="0.9rem" ariaHidden="true"></app-icon>
                          {{ t('sales_orders.add_lines') }}
                        </button>
                        <button
                          type="button"
                          class="so-line-control-btn"
                          (click)="clearAllLines()"
                          [disabled]="isReadOnly() || saving()"
                        >
                          {{ t('sales_orders.clear_all_lines') }}
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td [attr.colspan]="lineTableColspan()" class="so-summary-footer-cell">
                      <div class="so-summary-footer">
                        <div class="so-summary-footer-row">
                          <span class="so-summary-footer-label">{{
                            t('sales_orders.subtotal')
                          }}</span>
                          <strong class="so-summary-footer-value"
                            >{{ currencySymbol() }} {{ subtotal() | number: '1.2-2' }}</strong
                          >
                        </div>
                        @if (salesCustomization().showTotalDiscount) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.discount')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('invoiceDiscount')) {
                                <button
                                  type="button"
                                  class="so-inline-display"
                                  [disabled]="isReadOnly() || saving()"
                                  (click)="startInlineFooterEdit('invoiceDiscount')"
                                >
                                  <span class="so-inline-display-prefix">{{
                                    currencySymbol()
                                  }}</span>
                                  <span>{{ form().invoiceDiscount | number: '1.2-2' }}</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('invoiceDiscount')) {
                                <div class="so-inline-edit so-inline-edit-table">
                                  <span class="so-inline-prefix">{{ currencySymbol() }}</span>
                                  <input
                                    id="so-inline-invoiceDiscount"
                                    class="so-inline-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    [disabled]="isReadOnly() || saving()"
                                    [ngModel]="form().invoiceDiscount"
                                    (ngModelChange)="updateNumberField('invoiceDiscount', $event)"
                                    (blur)="finishInlineFooterEdit('invoiceDiscount')"
                                    (keydown.enter)="finishInlineFooterEdit('invoiceDiscount')"
                                  />
                                </div>
                              }
                            </div>
                          </div>
                        }
                        @if (salesCustomization().showShipping) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.delivery_charge')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('deliveryCharge')) {
                                <button
                                  type="button"
                                  class="so-inline-display"
                                  [disabled]="isReadOnly() || saving()"
                                  (click)="startInlineFooterEdit('deliveryCharge')"
                                >
                                  <span class="so-inline-display-prefix">{{
                                    currencySymbol()
                                  }}</span>
                                  <span>{{ form().deliveryCharge | number: '1.2-2' }}</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('deliveryCharge')) {
                                <div class="so-inline-edit so-inline-edit-table">
                                  <span class="so-inline-prefix">{{ currencySymbol() }}</span>
                                  <input
                                    id="so-inline-deliveryCharge"
                                    class="so-inline-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    [disabled]="isReadOnly() || saving()"
                                    [ngModel]="form().deliveryCharge"
                                    (ngModelChange)="updateNumberField('deliveryCharge', $event)"
                                    (blur)="finishInlineFooterEdit('deliveryCharge')"
                                    (keydown.enter)="finishInlineFooterEdit('deliveryCharge')"
                                  />
                                </div>
                              }
                            </div>
                          </div>
                        }
                        @if (showTaxSummary()) {
                          <div class="so-summary-footer-row">
                            <span class="so-summary-footer-label">{{ t('sales_orders.tax') }}</span>
                            <strong class="so-summary-footer-value"
                              >{{ currencySymbol() }} {{ taxAmount() | number: '1.2-2' }}</strong
                            >
                          </div>
                        }
                        @if (salesCustomization().showTaxRate) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.tax_rate')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('taxRate')) {
                                <button
                                  type="button"
                                  class="so-inline-display"
                                  [disabled]="isReadOnly() || saving()"
                                  (click)="startInlineFooterEdit('taxRate')"
                                >
                                  <span>{{ form().taxRate | number: '1.0-2' }}</span>
                                  <span class="so-inline-display-suffix">%</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('taxRate')) {
                                <div class="so-inline-edit so-inline-edit-table">
                                  <input
                                    id="so-inline-taxRate"
                                    class="so-inline-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    [disabled]="isReadOnly() || saving()"
                                    [ngModel]="form().taxRate"
                                    (ngModelChange)="updateNumberField('taxRate', $event)"
                                    (blur)="finishInlineFooterEdit('taxRate')"
                                    (keydown.enter)="finishInlineFooterEdit('taxRate')"
                                  />
                                  <span class="so-inline-suffix">%</span>
                                </div>
                              }
                            </div>
                          </div>
                        }
                        @if (salesCustomization().showExtraCharge) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.other_charge')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('otherCharge')) {
                                <button
                                  type="button"
                                  class="so-inline-display"
                                  [disabled]="isReadOnly() || saving()"
                                  (click)="startInlineFooterEdit('otherCharge')"
                                >
                                  <span class="so-inline-display-prefix">{{
                                    currencySymbol()
                                  }}</span>
                                  <span>{{ form().otherCharge | number: '1.2-2' }}</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('otherCharge')) {
                                <div class="so-inline-edit so-inline-edit-table">
                                  <span class="so-inline-prefix">{{ currencySymbol() }}</span>
                                  <input
                                    id="so-inline-otherCharge"
                                    class="so-inline-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    [disabled]="isReadOnly() || saving()"
                                    [ngModel]="form().otherCharge"
                                    (ngModelChange)="updateNumberField('otherCharge', $event)"
                                    (blur)="finishInlineFooterEdit('otherCharge')"
                                    (keydown.enter)="finishInlineFooterEdit('otherCharge')"
                                  />
                                </div>
                              }
                            </div>
                          </div>
                        }
                        <div class="so-summary-footer-row so-summary-footer-row-divider"></div>
                        <div class="so-summary-footer-row">
                          <span class="so-summary-footer-label">{{
                            t('sales_orders.order_total')
                          }}</span>
                          <strong class="so-summary-footer-value"
                            >{{ currencySymbol() }} {{ total() | number: '1.2-2' }}</strong
                          >
                        </div>
                        @if (currentCustomerOutstanding() > 0) {
                          <div class="so-summary-footer-row">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.customer_old_balance')
                            }}</span>
                            <strong class="so-summary-footer-value"
                              >{{ currencySymbol() }}
                              {{ currentCustomerOutstanding() | number: '1.2-2' }}</strong
                            >
                          </div>
                        }
                        @if (salesCustomization().showDeposit) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              isReceiptMode() ? 'Payment received' : t('sales_orders.deposit_paid')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('depositAmount')) {
                                <button
                                  type="button"
                                  class="so-inline-display"
                                  [disabled]="isReadOnly() || saving() || isReceiptMode()"
                                  (click)="startInlineFooterEdit('depositAmount')"
                                >
                                  <span class="so-inline-display-prefix">{{
                                    currencySymbol()
                                  }}</span>
                                  <span>{{ depositDisplayAmount() | number: '1.2-2' }}</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('depositAmount')) {
                                <div class="so-inline-edit so-inline-edit-table">
                                  <span class="so-inline-prefix">{{ currencySymbol() }}</span>
                                  <input
                                    id="so-inline-depositAmount"
                                    class="so-inline-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    [disabled]="isReadOnly() || saving() || isReceiptMode()"
                                    [ngModel]="depositDisplayAmount()"
                                    (ngModelChange)="updateNumberField('depositAmount', $event)"
                                    (blur)="finishInlineFooterEdit('depositAmount')"
                                    (keydown.enter)="finishInlineFooterEdit('depositAmount')"
                                  />
                                </div>
                              }
                            </div>
                          </div>
                        }
                        @if (salesCustomization().showDeposit && showPaymentMethod()) {
                          <div class="so-summary-footer-row so-summary-footer-row-editable">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.deposit_method')
                            }}</span>
                            <div class="so-summary-footer-control">
                              @if (!isInlineFooterEditing('depositMethod')) {
                                <button
                                  type="button"
                                  class="so-inline-display so-inline-display-select"
                                  [disabled]="isReadOnly() || saving()"
                                  (click)="startInlineFooterEdit('depositMethod')"
                                >
                                  <span>{{
                                    form().depositMethod || t('sales_orders.terms_cash')
                                  }}</span>
                                </button>
                              }
                              @if (isInlineFooterEditing('depositMethod')) {
                                <select
                                  id="so-inline-depositMethod"
                                  class="so-inline-select so-inline-select-table"
                                  [disabled]="isReadOnly() || saving()"
                                  [ngModel]="form().depositMethod"
                                  (ngModelChange)="
                                    updateField('depositMethod', $event);
                                    finishInlineFooterEdit('depositMethod')
                                  "
                                  (blur)="finishInlineFooterEdit('depositMethod')"
                                >
                                  <option value="CASH">{{ t('sales_orders.terms_cash') }}</option>
                                  <option value="KHQR">KHQR</option>
                                  <option value="ABA">ABA</option>
                                  <option value="WING">Wing</option>
                                  <option value="CARD">{{ t('sales_orders.method_card') }}</option>
                                  <option value="BANK_TRANSFER">
                                    {{ t('sales_orders.method_bank_transfer') }}
                                  </option>
                                </select>
                              }
                            </div>
                          </div>
                        }
                        @if (showPaidSummary()) {
                          <div class="so-summary-footer-row">
                            <span class="so-summary-footer-label">{{
                              t('sales_orders.actual_paid')
                            }}</span>
                            <strong class="so-summary-footer-value"
                              >{{ currencySymbol() }}
                              {{ actualPaidAmount() | number: '1.2-2' }}</strong
                            >
                          </div>
                        }
                        <div class="so-summary-footer-row so-summary-footer-row-total">
                          <span class="so-summary-footer-label">{{ totalDueLabel() }}</span>
                          <strong class="so-summary-footer-value"
                            >{{ currencySymbol() }} {{ totalDueAmount() | number: '1.2-2' }}</strong
                          >
                        </div>
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          @if (salesCustomization().showShipping) {
            <div class="so-card" data-testid="sales-order-delivery-card">
              <div class="so-card-header">{{ t('sales_orders.delivery_info') }}</div>
              <div class="so-stack">
                <div>
                  <label class="so-field-label">{{ t('sales_orders.recipient_name') }}</label>
                  <input
                    class="pos-input"
                    [disabled]="isReadOnly() || saving()"
                    [placeholder]="t('sales_orders.recipient_placeholder')"
                    [ngModel]="form().deliveryRecipientName"
                    (ngModelChange)="updateField('deliveryRecipientName', $event)"
                  />
                </div>
                <div>
                  <label class="so-field-label">{{ t('sales_orders.phone') }}</label>
                  <input
                    class="pos-input"
                    [disabled]="isReadOnly() || saving()"
                    [placeholder]="t('sales_orders.phone_placeholder')"
                    [ngModel]="form().deliveryPhone"
                    (ngModelChange)="updateField('deliveryPhone', $event)"
                  />
                </div>
                <div>
                  <label class="so-field-label">{{ t('sales_orders.address') }}</label>
                  <input
                    class="pos-input"
                    [disabled]="isReadOnly() || saving()"
                    [placeholder]="t('sales_orders.address_placeholder')"
                    [ngModel]="form().deliveryAddress"
                    (ngModelChange)="updateField('deliveryAddress', $event)"
                  />
                </div>
              </div>
            </div>
          }

          <div class="so-card" data-testid="sales-order-notes-card">
            <div class="so-card-header">{{ t('sales_orders.notes') }}</div>
            <textarea
              class="pos-input so-notes"
              [disabled]="isReadOnly() || saving()"
              [placeholder]="t('sales_orders.notes_placeholder')"
              [ngModel]="form().note"
              (ngModelChange)="updateField('note', $event)"
            ></textarea>
          </div>

          <div class="so-footer-actions so-qbo-footer" data-testid="sales-order-actions">
            <div class="so-qbo-footer-left">
              <button type="button" class="so-qbo-btn so-qbo-btn-outline" (click)="cancelInvoice()">
                {{ t('common.cancel') }}
              </button>
              <button
                type="button"
                class="so-qbo-btn so-qbo-btn-muted"
                [disabled]="saving() || isReadOnly()"
                (click)="resetForm()"
              >
                {{ t('common.clear') }}
              </button>
            </div>

            <div class="so-qbo-footer-center">
              <button
                type="button"
                class="so-qbo-tool-btn"
                [disabled]="!form().id"
                (click)="printOrPreview()"
              >
                {{ t('sales_orders.print_or_preview') }}
              </button>
              <span class="so-qbo-divider" aria-hidden="true"></span>
              @if (!isEstimateMode()) {
                <button
                  type="button"
                  class="so-qbo-tool-btn"
                  [disabled]="saving() || isReadOnly()"
                  (click)="makeRecurring()"
                >
                  {{ t('sales_orders.make_recurring') }}
                </button>
              }
              <span class="so-qbo-divider" aria-hidden="true"></span>
              <button type="button" class="so-qbo-tool-btn" (click)="openCustomizePanel()">
                {{ t('sales_orders.customize') }}
              </button>
            </div>

            <div class="so-qbo-footer-right">
              @if (!isReceiptMode() && !isEstimateMode()) {
                <button
                  type="button"
                  class="so-qbo-btn so-qbo-btn-outline"
                  [disabled]="saving() || isReadOnly()"
                  (click)="confirmOrder()"
                >
                  {{ saving() ? t('sales_orders.saving') : t('sales_orders.save') }}
                </button>
              }
              <div class="so-qbo-save-menu-wrap">
                <div class="so-qbo-primary-split">
                  <button
                    type="button"
                    class="so-qbo-btn so-qbo-btn-primary so-qbo-primary-main"
                    [disabled]="saving() || isReadOnly()"
                    (click)="isEstimateMode() ? saveDraft() : confirmOrder()"
                  >
                    <span>{{ saving() ? t('sales_orders.saving') : primarySaveLabel() }}</span>
                  </button>
                  @if (!isReceiptMode() && !isEstimateMode()) {
                    <button
                      type="button"
                      class="so-qbo-btn so-qbo-btn-primary so-qbo-primary-toggle"
                      [disabled]="saving() || isReadOnly()"
                      [attr.aria-expanded]="showSaveActionMenu()"
                      (click)="toggleSaveActionMenu($event)"
                    >
                      <app-icon name="expand_more" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                  }
                </div>
                @if (showSaveActionMenu() && !isReceiptMode()) {
                  <div class="so-qbo-save-menu">
                    <button type="button" (click)="confirmOrder('print')">
                      {{ t('sales_orders.save_and_print') }}
                    </button>
                    <button type="button" (click)="confirmOrder('close')">
                      {{ t('sales_orders.save_and_close') }}
                    </button>
                    <button type="button" (click)="confirmOrder('new')">
                      {{ t('sales_orders.save_and_new') }}
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    @if (showQuickCreateDrawer()) {
      <div class="so-quick-create-overlay" (click)="closeQuickCreateDrawer()">
        <aside
          class="so-quick-create-panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="quickCreateTitle()"
          (click)="$event.stopPropagation()"
        >
          <div class="so-quick-create-head">
            <div>
              <div class="so-quick-create-kicker">Quick create</div>
              <h2>{{ quickCreateTitle() }}</h2>
            </div>
            <button
              type="button"
              class="so-quick-create-close"
              aria-label="Close"
              (click)="closeQuickCreateDrawer()"
            >
              <app-icon name="close" size="1.35rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          @if (quickCreateType() === 'customer') {
            <form class="so-quick-create-form" (ngSubmit)="submitQuickCustomer()">
              <div>
                <label class="so-field-label">Customer name</label>
                <input
                  class="pos-input"
                  name="quickCustomerName"
                  [ngModel]="quickCustomerForm().displayName"
                  (ngModelChange)="updateQuickCustomer('displayName', $event)"
                  placeholder="Customer name"
                  autofocus
                />
              </div>
              <div class="so-grid-2">
                <div>
                  <label class="so-field-label">Phone</label>
                  <input
                    class="pos-input"
                    name="quickCustomerPhone"
                    [ngModel]="quickCustomerForm().phone"
                    (ngModelChange)="updateQuickCustomer('phone', $event)"
                    placeholder="+855..."
                  />
                </div>
                <div>
                  <label class="so-field-label">Type</label>
                  <select
                    class="pos-input"
                    name="quickCustomerType"
                    [ngModel]="quickCustomerForm().type"
                    (ngModelChange)="updateQuickCustomer('type', $event)"
                  >
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="RETAIL">Retail</option>
                    <option value="BUSINESS">Business</option>
                    <option value="WHOLESALE">Wholesale</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="so-field-label">Email</label>
                <input
                  class="pos-input"
                  name="quickCustomerEmail"
                  type="email"
                  [ngModel]="quickCustomerForm().email"
                  (ngModelChange)="updateQuickCustomer('email', $event)"
                  placeholder="customer@email.com"
                />
              </div>
              <div>
                <label class="so-field-label">Address</label>
                <textarea
                  class="pos-input so-quick-create-textarea"
                  name="quickCustomerAddress"
                  [ngModel]="quickCustomerForm().address"
                  (ngModelChange)="updateQuickCustomer('address', $event)"
                  placeholder="Customer address"
                ></textarea>
              </div>
              <div class="so-quick-create-actions">
                <button
                  type="button"
                  class="so-qbo-btn so-qbo-btn-outline"
                  (click)="closeQuickCreateDrawer()"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="so-qbo-btn so-qbo-btn-primary"
                  [disabled]="quickCreateSaving()"
                >
                  {{ quickCreateSaving() ? 'Saving...' : 'Save customer' }}
                </button>
              </div>
            </form>
          } @else {
            <form class="so-quick-create-form" (ngSubmit)="submitQuickProduct()">
              <div>
                <label class="so-field-label">Product/Service name</label>
                <input
                  class="pos-input"
                  name="quickProductName"
                  [ngModel]="quickProductForm().name"
                  (ngModelChange)="updateQuickProduct('name', $event)"
                  placeholder="Product or service name"
                  autofocus
                />
              </div>
              <div class="so-grid-2">
                <div>
                  <label class="so-field-label">Category</label>
                  <select
                    class="pos-input"
                    name="quickProductCategory"
                    [ngModel]="quickProductForm().categoryId"
                    (ngModelChange)="updateQuickProduct('categoryId', $event)"
                  >
                    <option [ngValue]="null">Select category</option>
                    @for (category of categories(); track category) {
                      <option [ngValue]="category.id">{{ categoryLabel(category) }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="so-field-label">Unit</label>
                  <select
                    class="pos-input"
                    name="quickProductUnit"
                    [ngModel]="quickProductForm().unitId"
                    (ngModelChange)="updateQuickProduct('unitId', $event)"
                  >
                    <option [ngValue]="null">Select unit</option>
                    @for (unit of units(); track unit) {
                      <option [ngValue]="unit.id">
                        {{ unit.code || unit.symbol || unit.nameEn }}
                      </option>
                    }
                  </select>
                </div>
              </div>
              <div class="so-grid-2">
                <div>
                  <label class="so-field-label">Rate</label>
                  <input
                    class="pos-input"
                    name="quickProductPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    [ngModel]="quickProductForm().price"
                    (ngModelChange)="updateQuickProduct('price', $event)"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label class="so-field-label">Cost</label>
                  <input
                    class="pos-input"
                    name="quickProductCost"
                    type="number"
                    min="0"
                    step="0.01"
                    [ngModel]="quickProductForm().cost"
                    (ngModelChange)="updateQuickProduct('cost', $event)"
                    placeholder="0"
                  />
                </div>
              </div>
              <div>
                <label class="so-field-label">Opening quantity</label>
                <input
                  class="pos-input"
                  name="quickProductOpeningQuantity"
                  type="number"
                  min="0"
                  step="0.01"
                  [ngModel]="quickProductForm().openingQuantity"
                  (ngModelChange)="updateQuickProduct('openingQuantity', $event)"
                  placeholder="0"
                />
              </div>
              <label class="so-quick-create-check">
                <input
                  type="checkbox"
                  [checked]="quickProductForm().trackInventory"
                  (change)="updateQuickProduct('trackInventory', $any($event.target).checked)"
                />
                <span>Track inventory for this item</span>
              </label>
              <div class="so-quick-create-actions">
                <button
                  type="button"
                  class="so-qbo-btn so-qbo-btn-outline"
                  (click)="closeQuickCreateDrawer()"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="so-qbo-btn so-qbo-btn-primary"
                  [disabled]="quickCreateSaving()"
                >
                  {{ quickCreateSaving() ? 'Saving...' : 'Save product' }}
                </button>
              </div>
            </form>
          }
        </aside>
      </div>
    }

    @if (showCustomizePanel()) {
      <div class="so-customize-overlay" (click)="closeCustomizePanel()">
        <aside
          class="so-customize-panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="t('sales_orders.customize_title')"
          (click)="$event.stopPropagation()"
        >
          <div class="so-customize-head">
            <h2>{{ t('sales_orders.customize_title') }}</h2>
            <button
              type="button"
              class="so-customize-close"
              [attr.aria-label]="t('common.close')"
              (click)="closeCustomizePanel()"
            >
              <app-icon name="close" size="1.45rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          <p class="so-customize-copy">{{ t('sales_orders.customize_copy') }}</p>
          <section class="so-customize-section">
            <h3>{{ t('sales_orders.customize_fields') }}</h3>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showShipping"
                (change)="setCustomization('showShipping', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.customize_shipping') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showTotalDiscount"
                (change)="setCustomization('showTotalDiscount', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.customize_total_discount') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showTaxRate"
                (change)="setCustomization('showTaxRate', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.tax_rate') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showExtraCharge"
                (change)="setCustomization('showExtraCharge', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.other_charge') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showDeposit"
                (change)="setCustomization('showDeposit', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.customize_deposit') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showTransactionNumbers"
                (change)="setCustomization('showTransactionNumbers', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.customize_transaction_numbers') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showTags"
                (change)="setCustomization('showTags', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.customize_tags') }}</span>
            </label>
          </section>
          <section class="so-customize-section so-customize-custom-fields">
            <div class="so-customize-section-row">
              <h3>{{ t('sales_orders.customize_custom_fields') }}</h3>
              <button type="button">{{ t('sales_orders.customize_manage_custom_fields') }}</button>
            </div>
            <p>{{ t('sales_orders.customize_custom_fields_copy') }}</p>
            <button type="button" class="so-customize-add-field">
              + {{ t('sales_orders.customize_add_custom_field') }}
            </button>
          </section>
          <section class="so-customize-section">
            <h3>{{ t('sales_orders.customize_optional_columns') }}</h3>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showDateColumn"
                (change)="setCustomization('showDateColumn', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.date') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showProductServiceColumn"
                (change)="setCustomization('showProductServiceColumn', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.product_service') }}</span>
            </label>
            <label class="so-customize-check so-customize-check-child">
              <input
                type="checkbox"
                [checked]="salesCustomization().showSkuColumn"
                (change)="setCustomization('showSkuColumn', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.sku') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showDescriptionColumn"
                (change)="setCustomization('showDescriptionColumn', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.description') }}</span>
            </label>
            <label class="so-customize-check">
              <input
                type="checkbox"
                [checked]="salesCustomization().showTaxColumn"
                (change)="setCustomization('showTaxColumn', $any($event.target).checked)"
              />
              <span>{{ t('sales_orders.tax_short') }}</span>
            </label>
          </section>
        </aside>
      </div>
    }
  `,
  styles: [
    `
      /* ── Page ── */
      .so-page {
        padding: 1.25rem clamp(1rem, 2vw, 2rem) 6.5rem;
        width: 100%;
        max-width: 1600px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }

      /* ── Topbar ── */
      .so-topbar {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }
      .so-topbar-left {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      .so-topbar-right {
        display: flex;
        align-items: flex-start;
        gap: 0.85rem;
      }
      .so-back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: #2563eb;
        font-size: 16px;
        font-weight: 500;
        text-decoration: none;
      }
      .so-back-link:hover {
        text-decoration: underline;
      }
      .so-title-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .so-page-title {
        font-size: 1.55rem;
        font-weight: 750;
        color: #0f172a;
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        letter-spacing: 0;
      }
      .so-order-num {
        font-size: 1rem;
        font-weight: 500;
        color: #64748b;
      }
      .so-balance-due {
        min-width: 11rem;
        text-align: right;
        padding: 0.1rem 0.25rem 0 0;
      }
      .so-balance-due span {
        display: block;
        margin-bottom: 0.15rem;
        color: #64748b;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .so-balance-due strong {
        color: #0f172a;
        font-size: 1.75rem;
        line-height: 1.1;
        font-weight: 800;
        white-space: nowrap;
      }

      /* ── Alerts ── */
      .so-alert-green {
        border: 1px solid #a7f3d0;
        background: #ecfdf5;
        border-radius: 0.75rem;
        padding: 0.7rem 1rem;
        font-size: 16px;
        color: #065f46;
      }
      .so-alert-gray {
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        border-radius: 0.75rem;
        padding: 0.7rem 1rem;
        font-size: 16px;
        color: #475569;
      }
      .so-alert-amber {
        border: 1px solid #fcd34d;
        background: #fffbeb;
        border-radius: 0.65rem;
        padding: 0.75rem 1rem;
        margin-top: 1rem;
      }
      .so-alert-amber-label {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #92400e;
        margin-bottom: 0.2rem;
      }
      .so-alert-amber-value {
        font-size: 1.1rem;
        font-weight: 700;
        color: #78350f;
      }
      .so-alert-amber-hint {
        font-size: 0.72rem;
        color: #92400e;
        margin-top: 0.15rem;
      }

      .so-body {
        display: block;
      }
      .so-main {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-width: 0;
      }

      /* ── Cards ── */
      .so-card {
        background: #ffffff;
        border: 1px solid #dbe3ef;
        border-radius: 0.5rem;
        padding: 1.15rem 1.2rem;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      }
      .so-card-header {
        font-size: 0.68rem;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 0.9rem;
      }
      .so-card-header-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0.9rem;
      }
      .so-card-header-row .so-card-header {
        margin-bottom: 0;
      }

      /* ── Form field labels ── */
      .so-field-label {
        font-size: 0.92rem;
        font-weight: 700;
        color: #64748b;
        margin-bottom: 0.32rem;
      }
      .so-date-display {
        margin-top: 0.35rem;
        padding-left: 0.1rem;
        font-size: 0.82rem;
        color: #64748b;
      }
      .so-date-input-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      .so-date-input {
        padding-right: 3rem !important;
      }
      .so-date-picker-btn {
        position: absolute;
        right: 0.55rem;
        top: 50%;
        transform: translateY(-50%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: 0;
        border-radius: 0.25rem;
        background: transparent;
        color: #0f172a;
        pointer-events: none;
      }
      .so-native-date-input {
        position: absolute;
        right: 0.55rem;
        top: 50%;
        transform: translateY(-50%);
        width: 2rem;
        height: 2rem;
        opacity: 0.01;
        cursor: pointer;
        color: transparent;
        background: transparent;
        border: 0;
        padding: 0;
      }
      .so-native-date-input:disabled {
        cursor: default;
      }
      .so-card-hint {
        font-size: 0.72rem;
        color: #94a3b8;
        margin-top: 0.15rem;
      }
      .so-card,
      .so-card .pos-input,
      .so-card select.pos-input,
      .so-card input.pos-input,
      .so-card textarea.pos-input {
        font-size: 16px;
      }
      .so-card .pos-input,
      .so-card select.pos-input,
      .so-card input.pos-input,
      .so-card textarea.pos-input {
        min-height: 42px;
        padding: 0.68rem 0.85rem;
        font-weight: 500;
        border-radius: 0.25rem;
      }
      .so-card textarea.pos-input {
        min-height: 96px;
      }
      .so-card app-search-select {
        display: block;
      }
      :host ::ng-deep .so-card .search-select-trigger {
        min-height: 42px;
        padding: 0.68rem 0.85rem !important;
        border-radius: 0.25rem;
      }
      :host ::ng-deep .so-card .search-select-trigger-label {
        font-size: 16px;
        font-weight: 500;
        color: #0f172a;
      }
      :host ::ng-deep .so-card .search-select-trigger-meta {
        font-size: 0.68rem;
        padding: 0.12rem 0.42rem;
      }

      /* ── Grid ── */
      .so-stack {
        display: grid;
        grid-template-columns: 1fr;
        gap: 0.85rem;
      }
      .so-grid-2 {
        display: grid;
        grid-template-columns: minmax(20rem, 1.45fr) minmax(12rem, 0.9fr) minmax(12rem, 0.9fr);
        gap: 0.9rem 1rem;
        align-items: start;
      }
      .so-customer-code {
        font-size: 16px;
        color: #64748b;
        margin-top: 0.3rem;
        padding-left: 0.2rem;
      }

      /* ── Status badge ── */
      .so-status-badge {
        display: inline-flex;
        align-items: center;
        padding: 0.18rem 0.6rem;
        border-radius: 999px;
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .so-advanced-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        color: #475569;
        font-size: 0.92rem;
        font-weight: 600;
        cursor: pointer;
        user-select: none;
      }
      .so-advanced-toggle input {
        width: 1rem;
        height: 1rem;
        accent-color: #2563eb;
        cursor: pointer;
      }
      .so-advanced-toggle input:disabled {
        cursor: default;
      }

      /* ── Buttons ── */
      .so-btn-ghost {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.5rem 0.9rem;
        border: 1px solid #dbe3ef;
        border-radius: 0.35rem;
        background: #ffffff;
        color: #475569;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.12s;
        white-space: nowrap;
      }
      .so-btn-ghost:hover:not(:disabled) {
        background: #f1f5f9;
      }
      .so-btn-ghost:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .so-btn-add {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.42rem 0.85rem;
        border: 1px solid #2563eb;
        border-radius: 0.35rem;
        background: #ffffff;
        color: #2563eb;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.12s;
        white-space: nowrap;
      }
      .so-btn-add:hover:not(:disabled) {
        background: #dbeafe;
      }
      .so-btn-add:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .so-btn-remove {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: none;
        border-radius: 0.4rem;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        transition:
          background 0.12s,
          color 0.12s;
      }
      .so-btn-remove:hover:not(:disabled) {
        background: #fee2e2;
        color: #dc2626;
      }
      .so-btn-remove:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .so-link-action {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        border: 0;
        background: transparent;
        color: #2563eb;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        padding: 0.25rem 0;
      }
      .so-link-action:hover {
        color: #1d4ed8;
        text-decoration: underline;
      }

      /* ── Product lines ── */
      .so-line-table-wrap {
        border: 1px solid #d7dee8;
        border-radius: 0;
        overflow-x: auto;
        background: #ffffff;
      }
      .so-line-items-table {
        width: 100%;
        min-width: 980px;
        border-collapse: collapse;
        table-layout: fixed;
      }
      .so-line-items-table th,
      .so-line-items-table td {
        padding: 0.45rem 0.5rem;
        vertical-align: middle;
        border-right: 1px solid #d7dee8;
      }
      .so-line-items-table th:last-child,
      .so-line-items-table td:last-child {
        border-right: 0;
      }
      .so-line-items-table thead th {
        height: 2.55rem;
        background: #fbfcfd;
        border-right: 1px solid #d7dee8;
        border-bottom: 1px solid #d7dee8;
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #334155;
        text-align: left;
      }
      .so-line-items-table tbody td {
        height: 3.1rem;
        border-bottom: 1px solid #d7dee8;
      }
      .so-line-items-table tbody tr {
        cursor: pointer;
      }
      .so-line-items-table tbody tr.so-line-editing {
        background: #ffffff;
        box-shadow:
          inset 0 2px 0 #2ca01c,
          inset 0 -2px 0 #2ca01c;
      }
      .so-line-items-table tbody tr:last-child td {
        border-bottom: 0;
      }
      .so-line-items-table-product {
        width: 36%;
        min-width: 18rem;
      }
      .so-line-items-table-description {
        width: 31%;
        min-width: 18rem;
      }
      .so-line-date-cell {
        min-width: 8.5rem;
        color: #475569;
      }
      .so-line-sku-cell {
        min-width: 8rem;
        color: #64748b;
        font-weight: 600;
      }
      .so-line-qty-head,
      .so-line-qty-cell {
        width: 8.5rem;
      }
      .so-line-unit-head,
      .so-line-unit-cell {
        width: 8.5rem;
      }
      .so-line-rate-head,
      .so-line-rate-cell {
        width: 9rem;
      }
      .so-line-amount-head,
      .so-line-amount {
        width: 9.5rem;
      }
      .so-line-items-table-number {
        text-align: right;
        white-space: nowrap;
      }
      .so-line-tax-head,
      .so-line-tax-cell {
        width: 4.75rem;
        text-align: center !important;
      }
      .so-line-tax-checkbox {
        width: 1rem;
        height: 1rem;
        accent-color: #2ca01c;
      }
      .so-row-insert-btn {
        display: none;
        align-items: center;
        justify-content: center;
        width: 1.65rem;
        height: 1.65rem;
        margin: 0 auto;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: #2ca01c;
        cursor: pointer;
      }
      .so-line-items-table tbody tr:hover .so-row-insert-btn,
      .so-row-insert-btn:focus-visible {
        display: inline-flex;
      }
      .so-line-items-table tbody tr:hover .so-row-drag-handle,
      .so-row-insert-btn:focus-visible + .so-row-drag-handle {
        display: none;
      }
      .so-row-insert-btn:disabled {
        color: #cbd5e1;
        cursor: default;
      }
      .so-row-drag-handle {
        display: grid;
        grid-template-columns: repeat(2, 3px);
        justify-content: center;
        gap: 3px 4px;
      }
      .so-row-drag-handle span {
        width: 3px;
        height: 3px;
        border-radius: 999px;
        background: #cbd5e1;
      }
      .so-line-index-head,
      .so-line-index {
        width: 4.6rem;
        text-align: right !important;
        color: #64748b;
      }
      .so-line-index {
        font-weight: 700;
      }
      .so-line-index-inner {
        display: grid;
        grid-template-columns: 1.7rem 1fr;
        align-items: center;
        gap: 0.35rem;
        min-height: 2.15rem;
      }
      .so-line-index-inner .so-row-insert-btn,
      .so-line-index-inner .so-row-drag-handle {
        grid-column: 1;
        grid-row: 1;
      }
      .so-line-index-number {
        grid-column: 2;
        text-align: right;
      }
      .so-cell-display {
        display: flex;
        align-items: center;
        width: 100%;
        min-height: 2.15rem;
        border: 1px solid transparent;
        border-radius: 0;
        background: transparent;
        color: #334155;
        padding: 0.25rem 0.4rem;
        font: inherit;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
      }
      .so-cell-display:hover,
      .so-line-items-table tbody tr:hover .so-cell-display {
        border-color: #dbe3ef;
        background: #ffffff;
      }
      .so-cell-display-product {
        color: #1e3a5f;
      }
      .so-cell-display-number {
        justify-content: flex-end;
        font-variant-numeric: tabular-nums;
      }
      .so-line-amount {
        font-weight: 700;
        color: #0f172a;
        font-size: 0.95rem;
      }
      .so-line-amount-inner {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .so-line-amount-inner .so-btn-remove {
        opacity: 0;
        flex: 0 0 auto;
      }
      .so-line-items-table tbody tr:hover .so-line-amount-inner .so-btn-remove,
      .so-line-amount-inner .so-btn-remove:focus-visible {
        opacity: 1;
      }
      .so-line-items-table tfoot td {
        border-top: 2px solid #8b8f94;
        background: #ffffff;
      }
      .so-line-controls-row td {
        padding: 0.55rem 0.85rem !important;
      }
      .so-line-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 0.55rem;
      }
      .so-line-control-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        min-height: 32px;
        padding: 0.35rem 0.75rem;
        border: 1px solid #cbd5e1;
        border-radius: 0.25rem;
        background: #ffffff;
        color: #334155;
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
      }
      .so-line-control-btn:hover:not(:disabled) {
        background: #f8fafc;
      }
      .so-line-control-btn:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .so-summary-footer-cell {
        padding: 1rem 1.1rem 1.2rem !important;
      }
      .so-summary-footer {
        margin-left: auto;
        width: min(100%, 31rem);
        display: grid;
        gap: 0.2rem;
      }
      .so-summary-footer-row {
        display: grid;
        grid-template-columns: minmax(9rem, 1fr) minmax(9rem, auto);
        align-items: center;
        gap: 1rem;
        padding: 0.55rem 0;
      }
      .so-summary-footer-label {
        color: #475569;
        font-size: 0.95rem;
        font-weight: 700;
        text-align: right;
      }
      .so-summary-footer-value {
        color: #0f172a;
        font-size: 1rem;
        font-weight: 800;
        text-align: right;
        white-space: nowrap;
      }
      .so-summary-footer-control {
        width: 100%;
        display: flex;
        justify-content: flex-end;
      }
      .so-summary-footer-row-editable {
        padding: 0.2rem 0;
      }
      .so-summary-footer-row-divider {
        min-height: 1px;
        padding: 0;
        margin: 0.1rem 0 0.2rem;
        border-top: 1px solid #e2e8f0;
      }
      .so-summary-footer-row-balance {
        margin-top: 0.2rem;
        padding: 0.8rem 0.9rem;
        border: 1px solid #fcd34d;
        border-radius: 0.85rem;
        background: #fffbeb;
      }
      .so-summary-footer-row-balance .so-summary-footer-label {
        color: #92400e;
      }
      .so-summary-footer-row-balance .so-summary-footer-value {
        color: #78350f;
      }
      .so-summary-footer-row-total {
        margin-top: 0.35rem;
        padding: 0.9rem 1rem;
        border-radius: 0.35rem;
        background: #f6f8fa;
        border: 1px solid #dbe3ef;
      }
      .so-summary-footer-row-total .so-summary-footer-label {
        color: #334155;
      }
      .so-summary-footer-row-total .so-summary-footer-value {
        font-size: 1.3rem;
      }
      .so-inline-edit-table,
      .so-inline-select-table {
        width: 100%;
        max-width: none;
      }

      /* ── Notes ── */
      .so-notes {
        min-height: 100px;
        width: 100%;
        resize: vertical;
      }

      /* ── Summary card ── */
      .so-summary-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 0.875rem;
        padding: 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.28rem;
      }
      .so-summary-card-flat,
      .so-payment-totals {
        margin-top: 0;
      }
      .so-summary-card-flat {
        margin-top: 0.9rem;
        background: #ffffff;
        border-color: #e2e8f0;
      }
      .so-payment-totals {
        background: #ffffff;
        border-color: #e2e8f0;
      }
      .so-sum-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 16px;
        line-height: 1.35;
      }
      .so-sum-editable {
        align-items: center;
        padding: 0.08rem 0;
      }
      .so-sum-label {
        color: #475569;
        font-weight: 600;
        font-size: 16px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        flex: 1;
      }
      .so-advanced-section {
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid #e2e8f0;
      }
      .so-inline-edit {
        min-width: 148px;
        max-width: 196px;
        width: 100%;
        min-height: 42px;
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.35rem;
        border: 1px solid #dbe3ef;
        background: #fff;
        border-radius: 0.75rem;
        padding: 0.68rem 0.85rem;
      }
      .so-inline-display {
        min-width: 148px;
        max-width: 196px;
        width: 100%;
        min-height: 42px;
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.35rem;
        border: 1px solid transparent;
        background: transparent;
        border-radius: 0.75rem;
        padding: 0.68rem 0.85rem;
        color: #0f172a;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition:
          border-color 0.12s,
          background 0.12s;
      }
      .so-inline-display:hover:not(:disabled) {
        border-color: #dbe3ef;
        background: #f8fafc;
      }
      .so-inline-display:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .so-inline-display-select {
        justify-content: flex-start;
      }
      .so-inline-display-prefix,
      .so-inline-display-suffix {
        color: #64748b;
        font-size: 0.74rem;
        font-weight: 600;
      }
      .so-inline-prefix,
      .so-inline-suffix {
        color: #64748b;
        font-size: 0.74rem;
        font-weight: 600;
      }
      .so-inline-input {
        width: 100%;
        min-width: 0;
        border: none;
        background: transparent;
        text-align: right;
        color: #0f172a;
        font-weight: 500;
        font-size: 16px;
        padding: 0;
        outline: none;
      }
      .so-inline-input:disabled {
        color: #94a3b8;
      }
      .so-inline-input::-webkit-outer-spin-button,
      .so-inline-input::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
      .so-inline-input[type='number'] {
        -moz-appearance: textfield;
      }
      .so-inline-select {
        min-width: 148px;
        max-width: 196px;
        width: 100%;
        min-height: 42px;
        border: 1px solid #dbe3ef;
        background: #fff;
        border-radius: 0.75rem;
        padding: 0.68rem 0.85rem;
        text-align: left;
        color: #0f172a;
        font-weight: 500;
        font-size: 16px;
      }
      .so-sum-method {
        padding-top: 0.08rem;
      }
      .so-sum-row span {
        color: #6b7280;
        font-size: 16px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .so-sum-row strong {
        font-weight: 600;
        color: #0f172a;
        font-size: 0.9rem;
      }
      .so-sum-divider {
        height: 1px;
        background: #e2e8f0;
        margin: 0.3rem 0;
      }
      .so-sum-total {
        font-size: 1rem;
        font-weight: 700;
        padding-top: 0.15rem;
      }
      .so-sum-total span {
        color: #0f172a;
        font-weight: 700;
        font-size: 16px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .so-sum-total strong {
        color: #0f172a;
        font-weight: 800;
        font-size: 1.08rem;
      }
      .so-sum-deposit,
      .so-sum-paid,
      .so-sum-old-balance {
        background: transparent;
        border: none;
        border-radius: 0;
        padding: 0.08rem 0;
      }
      .so-sum-deposit span,
      .so-sum-paid span {
        font-weight: 500;
      }
      .so-sum-deposit strong,
      .so-sum-paid strong {
        color: #0f172a;
      }
      .so-sum-balance {
        border: 1px solid #fcd34d;
        border-radius: 0.5rem;
        padding: 0.45rem 0.6rem;
        background: #fffbeb;
        margin-top: 0.12rem;
      }
      .so-sum-balance span {
        color: #92400e;
        font-weight: 700;
        font-size: 16px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .so-sum-balance strong {
        color: #78350f;
        font-size: 1rem;
        font-weight: 800;
      }
      .so-sum-old-balance span {
        color: #64748b;
      }
      .so-sum-old-balance strong {
        color: #334155;
      }
      /* ── Action buttons ── */
      .so-footer-actions {
        position: sticky;
        bottom: 0;
        z-index: 30;
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;
        gap: 0.85rem;
        margin-top: 0.25rem;
        margin-inline: -0.25rem;
        padding: 0.8rem 0.95rem;
        border-radius: 0.45rem 0.45rem 0 0;
        background: #263238;
        box-shadow: 0 -10px 30px rgba(15, 23, 42, 0.16);
      }
      .so-qbo-footer {
        min-height: 3.6rem;
        background: #242628;
        color: #ffffff;
      }
      .so-qbo-footer-left,
      .so-qbo-footer-center,
      .so-qbo-footer-right {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-width: 0;
      }
      .so-qbo-footer-center {
        flex: 1;
        justify-content: center;
        gap: 1.2rem;
      }
      .so-qbo-footer-right {
        justify-content: flex-end;
      }
      .so-qbo-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;
        min-height: 2.35rem;
        padding: 0.45rem 1.05rem;
        border-radius: 999px;
        font-size: 0.95rem;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
        transition:
          background 0.12s,
          border-color 0.12s,
          color 0.12s;
      }
      .so-qbo-btn-outline {
        border: 2px solid rgba(255, 255, 255, 0.74);
        background: transparent;
        color: #ffffff;
      }
      .so-qbo-btn-outline:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.1);
        border-color: #ffffff;
      }
      .so-qbo-btn-muted {
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: transparent;
        color: #d1d5db;
      }
      .so-qbo-btn-muted:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
      }
      .so-qbo-btn-primary {
        border: 0;
        background: #2ca01c;
        color: #ffffff;
        min-width: 10.8rem;
        box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.18);
      }
      .so-qbo-btn-primary:hover:not(:disabled) {
        background: #238315;
      }
      .so-qbo-save-menu-wrap {
        position: relative;
      }
      .so-qbo-primary-split {
        display: inline-flex;
        align-items: stretch;
        border-radius: 999px;
        background: #2ca01c;
        box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.18);
        overflow: hidden;
      }
      .so-qbo-primary-split .so-qbo-btn-primary {
        border-radius: 0;
        box-shadow: none;
      }
      .so-qbo-primary-main {
        min-width: 9.2rem;
        padding-right: 0.75rem;
      }
      .so-qbo-primary-toggle {
        min-width: 2.7rem;
        padding-inline: 0.7rem;
        border-left: 1px solid rgba(255, 255, 255, 0.25);
      }
      .so-qbo-save-menu {
        position: absolute;
        right: 0;
        bottom: calc(100% + 0.55rem);
        min-width: 13.5rem;
        padding: 0.35rem;
        border: 1px solid #d1d5db;
        border-radius: 0.35rem;
        background: #ffffff;
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.24);
        z-index: 45;
      }
      .so-qbo-save-menu button {
        display: block;
        width: 100%;
        min-height: 2.35rem;
        border: 0;
        border-radius: 0.25rem;
        background: transparent;
        color: #1f2937;
        padding: 0.5rem 0.7rem;
        text-align: left;
        font-size: 0.92rem;
        font-weight: 700;
        cursor: pointer;
      }
      .so-qbo-save-menu button:hover {
        background: #eef6f2;
        color: #14532d;
      }
      .so-qbo-btn:disabled,
      .so-qbo-tool-btn:disabled {
        opacity: 0.48;
        cursor: default;
      }
      .so-qbo-tool-btn {
        min-height: 2.35rem;
        border: 0;
        background: transparent;
        color: #e5e7eb;
        padding: 0.4rem 0.25rem;
        font-size: 0.95rem;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
      }
      .so-qbo-tool-btn:hover:not(:disabled) {
        color: #ffffff;
        text-decoration: underline;
      }
      .so-qbo-divider {
        width: 1px;
        height: 2.35rem;
        background: rgba(255, 255, 255, 0.35);
      }
      .so-actions {
        display: flex;
        gap: 0.75rem;
        margin-left: auto;
      }
      .so-btn-draft {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-width: 8.5rem;
        padding: 0.65rem 1rem;
        border: 1px solid rgba(255, 255, 255, 0.22);
        border-radius: 0.35rem;
        background: transparent;
        color: #ffffff;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.12s;
      }
      .so-btn-draft:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.08);
      }
      .so-btn-draft:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .so-btn-confirm {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-width: 10.5rem;
        padding: 0.7rem 1rem;
        border: none;
        border-radius: 0.35rem;
        background: #2ca01c;
        color: #ffffff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.12s;
      }
      .so-btn-confirm:hover:not(:disabled) {
        background: #15803d;
      }
      .so-btn-confirm:disabled {
        opacity: 0.5;
        cursor: default;
      }

      /* ── Grid 3 cols ── */
      .so-grid-3 {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 0.85rem;
      }

      /* ── Quick actions ── */
      .so-quick-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .so-quick-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        padding: 0.5rem 0.75rem;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 0.35rem;
        background: rgba(255, 255, 255, 0.06);
        color: #e2e8f0;
        font-size: 16px;
        font-weight: 500;
        text-decoration: none;
        transition: background 0.12s;
        cursor: pointer;
      }
      .so-quick-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
      }

      /* ── Customize drawer ── */
      .so-quick-create-overlay {
        position: fixed;
        inset: var(--qb-topbar-height, 56px) 0 0 0;
        z-index: 1200;
        display: flex;
        justify-content: flex-end;
        overflow: hidden;
        background: rgba(15, 23, 42, 0.36);
      }
      .so-quick-create-panel {
        width: min(100%, 440px);
        max-width: calc(100vw - 1rem);
        height: calc(100dvh - var(--qb-topbar-height, 56px));
        overflow-x: hidden;
        overflow-y: auto;
        border-left: 1px solid #d9e2ea;
        background: #fff;
        box-shadow: -16px 0 36px rgba(15, 23, 42, 0.18);
      }
      .so-quick-create-head {
        position: sticky;
        top: 0;
        z-index: 1;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px solid #d9e2ea;
        background: #fff;
        padding: 1rem 1.15rem;
      }
      .so-quick-create-kicker {
        color: #6b7280;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .so-quick-create-head h2 {
        margin: 0.1rem 0 0;
        color: #111827;
        font-size: 1.2rem;
        font-weight: 800;
      }
      .so-quick-create-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        border: 0;
        border-radius: 0.25rem;
        background: transparent;
        color: #64748b;
      }
      .so-quick-create-close:hover {
        background: #f1f5f9;
        color: #0f172a;
      }
      .so-quick-create-form {
        display: grid;
        gap: 0.9rem;
        padding: 1.1rem 1.15rem 1.25rem;
      }
      .so-quick-create-form .so-grid-2 {
        grid-template-columns: 1fr;
      }
      .so-quick-create-form .pos-input {
        min-height: 40px;
        border-radius: 0.25rem;
        border-color: #b8c4ce;
        box-shadow: none;
      }
      .so-quick-create-textarea {
        min-height: 5.5rem;
      }
      .so-quick-create-check {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        min-height: 2.6rem;
        color: #334155;
        font-size: 0.9rem;
        font-weight: 650;
      }
      .so-quick-create-check input {
        width: 1.05rem;
        height: 1.05rem;
        accent-color: #2ca01c;
      }
      .so-quick-create-actions {
        position: sticky;
        bottom: 0;
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
        margin: 0 -1.15rem -1.25rem;
        border-top: 1px solid #d9e2ea;
        background: #fff;
        padding: 0.9rem 1.15rem;
      }

      .so-customize-overlay {
        position: fixed;
        inset: 0;
        z-index: 80;
        display: flex;
        justify-content: flex-end;
        background: rgba(15, 23, 42, 0.36);
      }
      .so-customize-panel {
        width: min(100vw, 28rem);
        height: 100%;
        overflow-y: auto;
        background: #ffffff;
        border-left: 1px solid #dbe3ef;
        box-shadow: -18px 0 36px rgba(15, 23, 42, 0.22);
        padding: 1.45rem 1.5rem 2rem;
        color: #334155;
      }
      .so-customize-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .so-customize-head h2 {
        margin: 0;
        color: #1f2937;
        font-size: 1.2rem;
        font-weight: 800;
        letter-spacing: 0;
      }
      .so-customize-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border: 0;
        border-radius: 0.25rem;
        background: transparent;
        color: #64748b;
        cursor: pointer;
      }
      .so-customize-close:hover {
        background: #f1f5f9;
        color: #0f172a;
      }
      .so-customize-copy {
        margin: 1.25rem 0 1.35rem;
        color: #64748b;
        font-size: 0.95rem;
        line-height: 1.45;
      }
      .so-customize-section {
        padding: 1.15rem 0;
        border-top: 1px solid #e2e8f0;
      }
      .so-customize-section h3 {
        margin: 0 0 0.75rem;
        color: #334155;
        font-size: 1.05rem;
        font-weight: 750;
        letter-spacing: 0;
      }
      .so-customize-check {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-height: 2.1rem;
        color: #475569;
        font-size: 1rem;
        font-weight: 500;
        cursor: pointer;
      }
      .so-customize-check input {
        width: 1.25rem;
        height: 1.25rem;
        accent-color: #2ca01c;
        cursor: pointer;
      }
      .so-customize-check-child {
        padding-left: 2.25rem;
      }
      .so-customize-section-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .so-customize-section-row button,
      .so-customize-add-field {
        border: 0;
        background: transparent;
        color: #2563eb;
        font-size: 0.92rem;
        font-weight: 700;
        cursor: pointer;
        padding: 0;
      }
      .so-customize-section-row button:hover,
      .so-customize-add-field:hover {
        color: #1d4ed8;
        text-decoration: underline;
      }
      .so-customize-custom-fields p {
        margin: 0.35rem 0 1rem;
        color: #64748b;
        font-size: 0.94rem;
        line-height: 1.45;
      }

      /* ── Responsive ── */

      @media (max-width: 1024px) {
        .so-page {
          padding: 1rem 1.25rem 5rem;
        }
        .so-line-items-table {
          min-width: 760px;
        }
        .so-summary-footer {
          width: min(100%, 28rem);
        }
        .so-card {
          padding: 0.95rem;
        }
        .so-card .pos-input,
        .so-card select.pos-input,
        .so-card input.pos-input,
        .so-card textarea.pos-input {
          min-height: 40px;
          font-size: 0.88rem;
        }
        :host ::ng-deep .so-card .search-select-trigger {
          min-height: 40px;
          padding: 0.62rem 0.78rem !important;
        }
        :host ::ng-deep .so-card .search-select-trigger-label {
          font-size: 0.88rem;
        }
        .so-inline-edit,
        .so-inline-select {
          min-height: 40px;
          padding: 0.62rem 0.78rem;
          border-radius: 0.7rem;
        }
        .so-grid-2,
        .so-grid-3 {
          grid-template-columns: 1fr 1fr;
        }
        .so-topbar-right {
          flex-direction: column;
          align-items: flex-end;
        }
      }

      /* Small tablet / large phone (≤768px): single column */
      @media (max-width: 768px) {
        .so-page {
          padding: 0.75rem 1rem 5rem;
        }
        .so-footer-actions {
          position: static;
          flex-direction: column;
          align-items: stretch;
          margin-inline: 0;
          border-radius: 0.45rem;
        }
        .so-qbo-footer-left,
        .so-qbo-footer-center,
        .so-qbo-footer-right {
          width: 100%;
          justify-content: space-between;
          flex-wrap: wrap;
        }
        .so-qbo-footer-center {
          order: 2;
          justify-content: center;
          gap: 0.75rem;
        }
        .so-qbo-footer-right {
          order: 1;
        }
        .so-qbo-footer-left {
          order: 3;
        }
        .so-qbo-btn {
          flex: 1;
        }
        .so-qbo-divider {
          display: none;
        }
        .so-actions {
          flex-direction: column;
          margin-left: 0;
        }
        .so-btn-draft,
        .so-btn-confirm {
          flex: 1;
        }
        .so-quick-actions {
          flex-direction: row;
          flex-wrap: wrap;
        }
        .so-quick-btn {
          flex: 1;
          min-width: 120px;
        }
        .so-grid-2,
        .so-grid-3 {
          grid-template-columns: 1fr 1fr;
        }
        .so-inline-edit,
        .so-inline-select {
          max-width: 100%;
        }
        .so-card {
          padding: 0.85rem;
        }
        .so-card .pos-input,
        .so-card select.pos-input,
        .so-card input.pos-input,
        .so-card textarea.pos-input {
          min-height: 38px;
          padding: 0.62rem 0.78rem;
          font-size: 0.86rem;
        }
        :host ::ng-deep .so-card .search-select-trigger {
          min-height: 38px;
          padding: 0.58rem 0.74rem !important;
        }
        :host ::ng-deep .so-card .search-select-trigger-label {
          font-size: 0.86rem;
        }
        .so-inline-edit,
        .so-inline-select {
          min-height: 38px;
          padding: 0.58rem 0.74rem;
          border-radius: 0.68rem;
        }
        .so-line-items-table {
          min-width: 680px;
        }
        .so-summary-footer-row {
          grid-template-columns: 1fr;
          gap: 0.45rem;
        }
        .so-summary-footer-label {
          text-align: left;
        }
        .so-summary-footer-value {
          text-align: left;
        }
        .so-summary-footer-control {
          justify-content: flex-start;
        }
      }

      /* Phone (≤480px): full single column */
      @media (max-width: 480px) {
        .so-grid-2,
        .so-grid-3 {
          grid-template-columns: 1fr;
        }
        .so-sum-row {
          align-items: flex-start;
          flex-direction: column;
        }
        .so-inline-edit,
        .so-inline-select {
          width: 100%;
          max-width: 100%;
        }
        .so-line-items-table {
          min-width: 620px;
        }
        .so-page {
          padding: 0.65rem 0.75rem 5rem;
        }
        .so-title-row {
          align-items: flex-start;
        }
        .so-topbar {
          flex-direction: column;
        }
      }
    `,
  ],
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
  categories = signal<Category[]>([]);
  currentOrder = signal<any | null>(null);
  saving = signal(false);
  loading = signal(false);
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  initialSnapshot = signal('');
  showLeaveConfirm = signal(false);
  documentType = signal<SalesDocumentType>('INVOICE');
  private leaveSubject: Subject<boolean> | null = null;
  private preserveLineEditUntil = 0;

  form = signal<SalesOrderForm>(emptySalesOrderForm());
  showAdvanced = signal(false);
  showCustomizePanel = signal(false);
  showQuickCreateDrawer = signal(false);
  quickCreateType = signal<'customer' | 'product'>('customer');
  quickCreateSaving = signal(false);
  quickCreateLineIndex = signal<number | null>(null);
  quickCustomerForm = signal({
    displayName: '',
    phone: '',
    email: '',
    address: '',
    type: 'INDIVIDUAL',
  });
  quickProductForm = signal({
    name: '',
    categoryId: null as number | null,
    unitId: null as number | null,
    price: 0,
    cost: 0,
    openingQuantity: 0,
    trackInventory: false,
  });
  showSaveActionMenu = signal(false);
  salesCustomization = signal<SalesOrderCustomization>({
    showShipping: false,
    showTotalDiscount: true,
    showTaxRate: false,
    showExtraCharge: false,
    showDeposit: true,
    showTransactionNumbers: true,
    showTags: false,
    showDateColumn: false,
    showProductServiceColumn: true,
    showSkuColumn: false,
    showDescriptionColumn: false,
    showTaxColumn: false,
  });
  inlineFooterField = signal<InlineFooterField | null>(null);
  activeLineIndex = signal<number | null>(0);

  isEditMode = computed(() => !!this.route.snapshot.paramMap.get('id'));
  isReceiptMode = computed(() => this.documentType() === 'RECEIPT' && !this.isEditMode());
  isEstimateMode = computed(() => this.router.url.startsWith('/estimates'));
  isSalesOrderForm = computed(
    () =>
      !this.isReceiptMode() && !this.isEstimateMode() && this.router.url.startsWith('/sales-orders')
  );
  formStatus = computed(() => this.currentOrder()?.status || 'DRAFT');
  isReadOnly = computed(() => isSalesOrderFinalized(this.formStatus()));

  customerOptions = computed<SearchSelectOption[]>(() =>
    this.customers().map(customer => ({
      value: customer.id,
      label:
        customer.displayName || customer.nameEn || customer.nameKm || `Customer #${customer.id}`,
      meta: this.customerBalanceMeta(customer),
      searchText: [
        customer.displayName || '',
        customer.nameEn || '',
        customer.nameKm || '',
        customer.customerCode || '',
        customer.code || '',
        customer.phone || '',
        customer.email || '',
        customer.address || '',
      ].join(' '),
    }))
  );

  productOptions = computed<SearchSelectOption[]>(() =>
    this.products().map(product => ({
      value: product.id,
      label: product.nameKm || product.nameEn || `Product #${product.id}`,
      meta: this.productStockMeta(product),
      searchText: [
        product.nameEn || '',
        product.nameKm || '',
        product.sku || '',
        product.barcode || '',
        this.productStockMeta(product),
      ].join(' '),
    }))
  );

  currentCustomer = computed(
    () =>
      this.customers().find(
        customer => Number(customer.id) === Number(this.form().customerId || 0)
      ) || null
  );

  subtotal = computed(() => this.form().lines.reduce((sum, line) => sum + lineAmount(line), 0));
  taxAmount = computed(() =>
    Number(
      (((this.subtotal() - this.form().invoiceDiscount) * this.form().taxRate) / 100).toFixed(2)
    )
  );
  total = computed(() =>
    Number(
      (
        this.subtotal() -
        this.form().invoiceDiscount +
        this.taxAmount() +
        this.form().deliveryCharge +
        this.form().otherCharge
      ).toFixed(2)
    )
  );
  depositAmount = computed(() =>
    this.isReceiptMode() ? this.total() : Number(this.form().depositAmount || 0)
  );
  actualPaidAmount = computed(() => Number(this.currentOrder()?.paidAmount || 0));
  balanceDue = computed(() =>
    Math.max(0, Number((this.total() - this.depositAmount()).toFixed(2)))
  );
  currentCustomerOutstanding = computed(() => Number(this.currentCustomer()?.creditBalance || 0));
  totalDue = computed(() =>
    Number((this.balanceDue() + this.currentCustomerOutstanding()).toFixed(2))
  );
  showTaxSummary = computed(() => this.taxAmount() > 0);
  showPaidSummary = computed(() => this.actualPaidAmount() > 0);
  showAmountDueSummary = computed(
    () => this.balanceDue() > 0 && this.balanceDue() !== this.total()
  );
  showPaymentMethod = computed(
    () => this.depositAmount() > 0 || this.inlineFooterField() === 'depositMethod'
  );
  lineTableColspan = computed(() => {
    const customization = this.salesCustomization();
    return (
      5 +
      (customization.showDateColumn ? 1 : 0) +
      (customization.showProductServiceColumn ? 1 : 0) +
      (customization.showSkuColumn ? 1 : 0) +
      (customization.showDescriptionColumn ? 1 : 0) +
      (customization.showTaxColumn ? 1 : 0)
    );
  });

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const customerId = Number(params.get('customerId') || 0);
      const type = String(params.get('type') || params.get('document') || '').toLowerCase();
      if (!this.isEditMode() && (type === 'receipt' || type === 'sale-receipt')) {
        this.captureSnapshot();
        this.router.navigate(['/sales-receipts/new'], {
          queryParams: {
            customerId: customerId > 0 ? customerId : undefined,
            customer: params.get('customer') || undefined,
          },
          replaceUrl: true,
        });
        return;
      }
      this.documentType.set(type === 'receipt' || type === 'sale-receipt' ? 'RECEIPT' : 'INVOICE');
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
      if (this.isReceiptMode()) {
        this.form.update(form => this.applyReceiptDefaults(form));
      }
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
    this.form.set(this.prepareNewForm());
    if (this.customerFilterId()) this.onCustomerChange(this.customerFilterId());
    this.captureSnapshot();
  }

  cancelInvoice() {
    if (this.isEstimateMode()) {
      this.router.navigate(['/estimates']);
      return;
    }
    this.router.navigate(this.isReceiptMode() ? ['/sales-receipts'] : ['/sales-invoices']);
  }

  printOrPreview() {
    const id = this.form().id;
    if (!id || typeof window === 'undefined') return;
    if (this.isEstimateMode()) {
      window.open(`/estimates/${id}/preview`, '_blank');
      return;
    }
    window.open(`/invoice/${id}`, '_blank');
  }

  makeRecurring() {
    const f = this.form();
    if (!f.id) {
      this.toast.warning('Save the invoice first before making it recurring');
      return;
    }
    // Encode form data as query params for the recurring invoices page
    const params = new URLSearchParams();
    const data = {
      sourceOrderId: f.id,
      customerId: f.customerId,
      displayName: f.displayName || '',
      paymentTerms: f.paymentTerms,
      deliveryCharge: f.deliveryCharge,
      otherCharge: f.otherCharge,
      depositAmount: f.depositAmount,
      note: f.note || '',
      invoiceDiscount: f.invoiceDiscount,
      taxRate: f.taxRate,
      deliveryRecipientName: f.deliveryRecipientName || '',
      deliveryPhone: f.deliveryPhone || '',
      deliveryAddress: f.deliveryAddress || '',
      lines: JSON.stringify(
        f.lines.map(l => ({
          productId: l.productId,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          lineDiscount: 0,
          note: l.note || '',
        }))
      ),
    };
    params.set('prefill', JSON.stringify(data));
    this.router.navigate(['/recurring-invoices'], {
      queryParams: { prefill: JSON.stringify(data) },
    });
  }

  toggleSaveActionMenu(event?: Event) {
    event?.stopPropagation();
    this.showSaveActionMenu.update(open => !open);
  }

  toggleAdvanced() {
    this.showAdvanced.update(value => !value);
  }

  openCustomizePanel() {
    this.showCustomizePanel.set(true);
  }

  closeCustomizePanel() {
    this.showCustomizePanel.set(false);
  }

  setCustomization(field: keyof SalesOrderCustomization, enabled: boolean) {
    this.salesCustomization.update(settings => ({ ...settings, [field]: enabled }));
  }

  updateField(field: keyof SalesOrderForm, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  updateDateField(field: 'orderDate' | 'deliveryDate', value: string) {
    const normalized = this.parseDisplayDateValue(value);
    if (normalized) {
      this.updateField(field, normalized);
      return;
    }
    this.form.set({ ...this.form() });
  }

  openDatePicker(input: HTMLInputElement) {
    if (!input || input.disabled) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
    } catch {
      // Fall through to focus/click for browsers that reject showPicker.
    }
    input.focus();
    input.click();
  }

  updateNumberField(
    field: 'invoiceDiscount' | 'taxRate' | 'deliveryCharge' | 'otherCharge' | 'depositAmount',
    value: any
  ) {
    const numeric = Number(value);
    this.form.set({ ...this.form(), [field]: Number.isFinite(numeric) ? numeric : 0 });
  }

  setLineTaxEnabled(enabled: boolean) {
    this.updateNumberField('taxRate', enabled ? this.form().taxRate || 10 : 0);
  }

  startInlineFooterEdit(field: InlineFooterField) {
    if (this.isReadOnly() || this.saving()) return;
    this.inlineFooterField.set(field);
    setTimeout(() => {
      const element =
        typeof document !== 'undefined'
          ? (document.getElementById(`so-inline-${field}`) as
              | HTMLInputElement
              | HTMLSelectElement
              | null)
          : null;
      element?.focus();
      if (element instanceof HTMLInputElement) element.select();
    });
  }

  finishInlineFooterEdit(field?: InlineFooterField) {
    if (!field || this.inlineFooterField() === field) {
      this.inlineFooterField.set(null);
    }
  }

  isInlineFooterEditing(field: InlineFooterField) {
    return this.inlineFooterField() === field;
  }

  addLine() {
    const nextIndex = this.form().lines.length;
    this.form.set({ ...this.form(), lines: [...this.form().lines, newSalesOrderLine()] });
    this.activeLineIndex.set(nextIndex);
  }

  insertLineAfter(index: number) {
    const lines = [...this.form().lines];
    lines.splice(index + 1, 0, newSalesOrderLine());
    this.form.set({ ...this.form(), lines });
    this.activeLineIndex.set(index + 1);
  }

  clearAllLines() {
    this.form.set({ ...this.form(), lines: [newSalesOrderLine()] });
    this.activeLineIndex.set(0);
  }

  createProduct(query = '') {
    const defaultUnit = this.defaultUnitId();
    const defaultCategory = this.categories()[0]?.id ?? null;
    this.quickCreateType.set('product');
    this.quickCreateLineIndex.set(this.activeLineIndex());
    this.quickProductForm.set({
      name: query || '',
      categoryId: defaultCategory,
      unitId: defaultUnit,
      price: 0,
      cost: 0,
      openingQuantity: 0,
      trackInventory: false,
    });
    this.showQuickCreateDrawer.set(true);
  }

  createCustomer(query = '') {
    this.quickCreateType.set('customer');
    this.quickCustomerForm.set({
      displayName: query || '',
      phone: '',
      email: '',
      address: '',
      type: 'INDIVIDUAL',
    });
    this.showQuickCreateDrawer.set(true);
  }

  quickCreateTitle() {
    return this.quickCreateType() === 'customer' ? 'New customer' : 'New product/service';
  }

  closeQuickCreateDrawer() {
    if (this.quickCreateSaving()) return;
    this.showQuickCreateDrawer.set(false);
  }

  updateQuickCustomer(field: string, value: any) {
    this.quickCustomerForm.set({ ...this.quickCustomerForm(), [field]: value });
  }

  updateQuickProduct(field: string, value: any) {
    const optionalNumericFields = new Set(['categoryId', 'unitId']);
    const amountFields = new Set(['price', 'cost', 'openingQuantity']);
    this.quickProductForm.set({
      ...this.quickProductForm(),
      [field]: optionalNumericFields.has(field)
        ? value === null || value === ''
          ? null
          : Number(value)
        : amountFields.has(field)
          ? value === null || value === ''
            ? 0
            : Number(value)
          : value,
    });
  }

  submitQuickCustomer() {
    const payload = this.quickCustomerForm();
    const displayName = String(payload.displayName || '').trim();
    if (!displayName) {
      this.toast.error('Customer name is required');
      return;
    }
    this.quickCreateSaving.set(true);
    this.api
      .post<any>('/api/customers', {
        displayName,
        nameEn: displayName,
        nameKm: displayName,
        phone: payload.phone?.trim() || null,
        email: payload.email?.trim() || null,
        address: payload.address?.trim() || null,
        type: payload.type || 'INDIVIDUAL',
        status: 'ACTIVE',
        creditLimit: 0,
        creditHold: false,
      })
      .subscribe({
        next: customer => {
          this.customers.set([
            customer,
            ...this.customers().filter(item => Number(item.id) !== Number(customer.id)),
          ]);
          this.onCustomerChange(customer.id);
          this.toast.success('Customer created');
          this.showQuickCreateDrawer.set(false);
        },
        error: err => this.toast.error(err?.error?.message || 'Failed to create customer'),
        complete: () => this.quickCreateSaving.set(false),
      });
  }

  submitQuickProduct() {
    const payload = this.quickProductForm();
    const name = String(payload.name || '').trim();
    if (!name) {
      this.toast.error('Product name is required');
      return;
    }
    if (!payload.categoryId) {
      this.toast.error('Category is required');
      return;
    }
    if (!payload.unitId) {
      this.toast.error('Unit is required');
      return;
    }
    const openingQuantity = Math.max(0, Number(payload.openingQuantity || 0));
    const generated = this.quickProductCode(name);
    this.quickCreateSaving.set(true);
    this.api
      .post<any>('/api/products', {
        sku: generated,
        barcode: generated,
        nameEn: name,
        nameKm: name,
        cost: Number(payload.cost || 0),
        price: Number(payload.price || 0),
        active: true,
        sellable: true,
        purchasable: false,
        trackInventory: payload.trackInventory === true || openingQuantity > 0,
        productType: 'SALE_ITEM',
        lowStockThreshold: 5,
        categoryId: Number(payload.categoryId),
        saleUnitId: Number(payload.unitId),
        purchaseUnitId: Number(payload.unitId),
        stockUnitId: Number(payload.unitId),
        initialStock: openingQuantity,
        imageUrl: null,
        images: [],
        bundleComponents: [],
      })
      .subscribe({
        next: product => {
          const hydratedProduct = {
            ...product,
            stock: openingQuantity > 0 ? Number(product.stock ?? openingQuantity) : product.stock,
            availableSaleQty:
              openingQuantity > 0
                ? Number(product.availableSaleQty ?? openingQuantity)
                : product.availableSaleQty,
          };
          this.products.set([
            hydratedProduct,
            ...this.products().filter(item => Number(item.id) !== Number(hydratedProduct.id)),
          ]);
          const targetIndex = this.quickCreateLineIndex() ?? this.activeLineIndex() ?? 0;
          this.selectProduct(targetIndex, hydratedProduct.id);
          this.toast.success(
            openingQuantity > 0 ? 'Product created with opening quantity' : 'Product created'
          );
          this.showQuickCreateDrawer.set(false);
          this.quickCreateSaving.set(false);
        },
        error: err => {
          this.toast.error(err?.error?.message || 'Failed to create product');
          this.quickCreateSaving.set(false);
        },
      });
  }

  categoryLabel(category: Category) {
    if (category.nameKm && category.nameEn) return `${category.nameKm} • ${category.nameEn}`;
    return category.nameKm || category.nameEn || `Category #${category.id}`;
  }

  private defaultUnitId() {
    return (this.units().find(unit => unit.code === 'EACH') || this.units()[0])?.id ?? null;
  }

  private quickProductCode(name: string) {
    const base =
      name
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .toUpperCase()
        .slice(0, 14) || 'ITEM';
    return `${base}-${Date.now().toString().slice(-6)}`;
  }

  removeLine(index: number) {
    if (this.form().lines.length === 1) return;
    this.form.set({ ...this.form(), lines: this.form().lines.filter((_, i) => i !== index) });
    const activeIndex = this.activeLineIndex();
    this.activeLineIndex.set(
      activeIndex === null ? null : Math.max(0, Math.min(activeIndex, this.form().lines.length - 1))
    );
  }

  startLineEdit(index: number, focusFirstControl = false) {
    if (this.isReadOnly() || this.saving()) return;
    this.activeLineIndex.set(index);
    if (!focusFirstControl) return;
    this.preserveLineEditUntil = Date.now() + 250;
    setTimeout(() => {
      const row =
        typeof document !== 'undefined'
          ? (document
              .querySelectorAll('.so-line-items-table tbody tr')
              .item(index) as HTMLElement | null)
          : null;
      const focusTarget = row?.querySelector<HTMLElement>(
        '.search-select-trigger, input:not([type="checkbox"])'
      );
      focusTarget?.focus();
    });
  }

  handleLineFocusIn(index: number, event: FocusEvent) {
    const target = event.target as HTMLElement | null;
    this.startLineEdit(index, !!target?.closest('.so-cell-display'));
  }

  finishLineEditOnBlur(index: number, line: SalesOrderLineForm, event: FocusEvent) {
    const nextTarget = event.relatedTarget as Node | null;
    const currentRow = event.currentTarget as HTMLElement | null;
    if (currentRow?.contains(nextTarget)) return;
    setTimeout(() => {
      if (!line.productId || this.activeLineIndex() !== index) return;
      if (Date.now() < this.preserveLineEditUntil) return;
      if (currentRow?.contains(document.activeElement)) return;
      this.activeLineIndex.set(null);
    });
  }

  isLineEditing(index: number, line: SalesOrderLineForm) {
    return this.activeLineIndex() === index || !line.productId;
  }

  updateLine(index: number, field: keyof SalesOrderLineForm, value: any) {
    const lines = [...this.form().lines];
    const current = lines[index];
    const line = current ? { ...current } : null;
    if (!line) return;
    this.preserveLineEditUntil = Date.now() + 300;
    const numeric = Number(value);
    if (field === 'note') {
      line.note = String(value || '');
    } else if (field === 'quantity') {
      line.quantity = Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
    } else if (field === 'unitId') {
      line.unitId = value ? Number(value) : null;
    } else if (field === 'unitPrice') {
      line.unitPrice = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
    } else {
      line.productId = value ? Number(value) : null;
    }
    lines[index] = line;
    this.form.set({ ...this.form(), lines });
  }

  selectProduct(index: number, productId: number | null) {
    const lines = [...this.form().lines];
    const current = lines[index];
    const line = current ? { ...current } : null;
    if (!line) return;
    line.productId = productId ? Number(productId) : null;
    const product = this.products().find(item => Number(item.id) === Number(productId));
    if (product) {
      line.unitId = product.saleUnitId ?? null;
      line.unitPrice = Number(product.price || 0);
    } else {
      line.unitId = null;
    }
    lines[index] = line;
    this.form.set({ ...this.form(), lines });
    this.activeLineIndex.set(index);
    this.preserveLineEditUntil = Date.now() + 500;
    setTimeout(() => {
      const row =
        typeof document !== 'undefined'
          ? (document
              .querySelectorAll('.so-line-items-table tbody tr')
              .item(index) as HTMLElement | null)
          : null;
      row?.querySelector<HTMLInputElement>('.so-line-items-table-description input')?.focus();
    });
  }

  productLabel(line: SalesOrderLineForm) {
    if (!line.productId) return this.t('sales_orders.search_item');
    const product = this.products().find(item => Number(item.id) === Number(line.productId));
    return product?.nameKm || product?.nameEn || `Product #${line.productId}`;
  }

  productSku(line: SalesOrderLineForm) {
    if (!line.productId) return '';
    const product = this.products().find(
      (item: Product) => Number(item.id) === Number(line.productId)
    );
    return product?.sku || product?.barcode || '';
  }

  unitOptionsForLine(index: number) {
    const line = this.form().lines[index];
    if (!line?.productId) return [];
    const product = this.products().find(item => Number(item.id) === Number(line.productId));
    if (!product) return [];
    const unitId = Number(product.saleUnitId || product.stockUnitId || product.purchaseUnitId || 0);
    return unitId > 0 ? this.units().filter(unit => Number(unit.id) === unitId) : [];
  }

  unitDisplay(unit: Unit) {
    const primary =
      this.i18n.lang() === 'km'
        ? unit.nameKm || unit.nameEn || unit.name || unit.code
        : unit.nameEn || unit.name || unit.nameKm || unit.code;
    return `${unit.code} • ${primary}`;
  }

  unitLabel(line: SalesOrderLineForm) {
    if (!line.unitId) return this.t('sales_orders.select_unit');
    const unit = this.units().find(item => Number(item.id) === Number(line.unitId));
    return unit ? this.unitDisplay(unit) : `Unit #${line.unitId}`;
  }

  localizedDateLabel(value: string | null | undefined) {
    if (!value) return '';
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return '';
    const locale = this.i18n.lang() === 'km' ? 'km-KH' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  displayDateValue(value: string | null | undefined) {
    if (!value) return '';
    const [year, month, day] = value.split('-');
    if (!year || !month || !day) return value;
    return `${day}-${month}-${year}`;
  }

  private parseDisplayDateValue(value: string) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) return this.validIsoDate(isoMatch[1], isoMatch[2], isoMatch[3]);
    const match = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!match) return null;
    const day = match[1].padStart(2, '0');
    const month = match[2].padStart(2, '0');
    const year = match[3];
    return this.validIsoDate(year, month, day);
  }

  private validIsoDate(year: string, month: string, day: string) {
    const iso = `${year}-${month}-${day}`;
    const date = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(date.getTime())) return null;
    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() + 1 !== Number(month) ||
      date.getDate() !== Number(day)
    )
      return null;
    return iso;
  }

  totalDueAmount() {
    return this.isReceiptMode() ? this.total() : this.totalDue();
  }

  totalDueLabel() {
    if (this.isReceiptMode()) {
      return 'Receipt total';
    }
    if (this.currentCustomerOutstanding() > 0) {
      return this.t('sales_orders.total_due');
    }
    if (this.showAmountDueSummary()) {
      return this.t('sales_orders.balance_due');
    }
    return this.t('sales_orders.total');
  }

  depositDisplayAmount() {
    return this.depositAmount();
  }

  formPageTitle() {
    if (this.isEstimateMode()) {
      return this.isEditMode() ? 'Edit Quotation' : 'New Quotation';
    }
    if (this.isEditMode()) {
      if (this.isSalesOrderForm()) return 'Edit Sales Order';
      return this.t('sales_orders.edit_title');
    }
    if (this.isSalesOrderForm()) return 'New Sales Order';
    return this.isReceiptMode() ? 'Create Sale Receipt' : this.t('sales_orders.title');
  }

  topAmountLabel() {
    if (this.isEstimateMode()) return 'Estimate total';
    if (this.isSalesOrderForm()) return 'Order total';
    return this.isReceiptMode() ? 'Receipt total' : this.t('sales_orders.balance_due');
  }

  primarySaveLabel() {
    if (this.isEstimateMode()) return 'Save Estimate';
    return this.isReceiptMode() ? 'Save Receipt' : this.t('sales_orders.save_and_send');
  }

  productStockMeta(product: Product) {
    if (!product.trackInventory) {
      return null;
    }

    const qty = Number(product.availableSaleQty ?? product.stock);
    if (!Number.isFinite(qty)) {
      return this.t('stock');
    }

    const unit = product.saleUnitCode || product.stockUnitCode || '';
    const formattedQty =
      qty % 1 === 0 ? String(qty) : qty.toFixed(qty < 10 ? 2 : 1).replace(/\.?0+$/, '');

    if (product.outOfStock || qty <= 0) {
      return `${this.t('stock')}: 0${unit ? ` ${unit}` : ''}`;
    }

    return `${this.t('stock')}: ${formattedQty}${unit ? ` ${unit}` : ''}`;
  }

  customerBalanceMeta(customer: any) {
    const balance = Number(customer?.creditBalance || 0);
    const safeBalance = Number.isFinite(balance) ? balance : 0;
    return `${this.currencySymbol()} ${safeBalance.toFixed(2)}`;
  }

  populatedLineCount() {
    return this.form().lines.filter(line => Number(line.productId) > 0 && Number(line.quantity) > 0)
      .length;
  }

  hasSelectedCustomer() {
    return Number(this.form().customerId || 0) > 0;
  }

  canCollectPayment() {
    const customerId = Number(this.form().customerId || this.currentOrder()?.customerId || 0);
    const order = this.currentOrder();
    const status = String(order?.status || '').toUpperCase();
    const grandTotal = Number(order?.grandTotal ?? this.total() ?? 0);
    const paidAmount = Number(order?.paidAmount ?? 0);
    const balance = Math.max(0, grandTotal - paidAmount);
    return (
      customerId > 0 &&
      balance > 0 &&
      !['HOLD', 'VOID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(status)
    );
  }

  collectPayment() {
    if (!this.form().id || !this.canCollectPayment()) return;
    const customerId = Number(this.form().customerId || this.currentOrder()?.customerId || 0);
    if (!customerId) return;
    this.router.navigate(['/customers', customerId], {
      queryParams: {
        collect: 1,
        saleId: this.form().id,
      },
    });
  }

  hasPopulatedLines() {
    return this.form().lines.some(
      line => Number(line.productId) > 0 && Number(line.quantity) > 0 && Number(line.unitPrice) >= 0
    );
  }

  onCustomerChange(customerId: number | null) {
    const customer = this.customers().find(item => Number(item.id) === Number(customerId));
    this.form.set({
      ...this.form(),
      customerId: customerId ? Number(customerId) : null,
      paymentTerms: this.isReceiptMode()
        ? 'CASH'
        : customer?.paymentTerms || this.form().paymentTerms || 'CASH',
    });
  }

  lineAmountValue(line: SalesOrderLineForm) {
    return lineAmount(line);
  }

  trackByLineIndex(index: number, line: SalesOrderLineForm) {
    return line.clientId ?? index;
  }

  saveDraft(action: SaveMenuAction = 'default') {
    if (this.saving() || this.isReadOnly()) return;
    if (this.isReceiptMode()) {
      this.confirmOrder();
      return;
    }
    this.showSaveActionMenu.set(false);
    const payload = buildSalesOrderPayload(this.form(), key => this.toast.error(this.t(key)));
    if (!payload) return;
    this.saving.set(true);
    const request = this.form().id
      ? this.api.put<any>(`/api/pos/sales/${this.form().id}`, payload)
      : this.isEstimateMode()
        ? this.api.post<any>('/api/pos/sales/sales/estimates', payload)
        : this.api.post<any>('/api/pos/sales', payload);
    request.subscribe({
      next: order => {
        this.currentOrder.set(order);
        this.form.set(toSalesOrderForm(order));
        this.captureSnapshot();
        this.toast.success(
          this.isEditMode()
            ? this.t('sales_orders.updated_success')
            : this.t('sales_orders.created_success')
        );
        this.afterDraftSave(order, action);
        if (action !== 'default') return;
        // Navigate to the order's edit page so quick-actions are available
        if (!this.isEditMode()) {
          if (this.isEstimateMode()) {
            this.router.navigate(['/estimates', order.id, 'edit']);
          } else {
            const editPath = this.isSalesOrderForm() ? '/sales-orders' : '/sales-invoices';
            this.router.navigate([editPath, order.id, 'edit']);
          }
        }
      },
      error: err => this.toast.error(err?.error?.message || this.t('sales_orders.error_save')),
      complete: () => this.saving.set(false),
    });
  }

  private afterDraftSave(order: any, action: SaveMenuAction) {
    if (this.isEstimateMode()) {
      if (action === 'close') {
        this.router.navigate(['/estimates']);
        return;
      }
      if (action === 'print' && typeof window !== 'undefined') {
        window.open(`/api/pos/sales/${order.id}/estimate.pdf`, '_blank');
        if (!this.isEditMode()) this.router.navigate(['/estimates', order.id, 'edit']);
        return;
      }
      if (action === 'new') {
        this.currentOrder.set(null);
        this.form.set(this.applyProductDefaults(emptySalesOrderForm()));
        this.captureSnapshot();
        if (this.isEditMode()) this.router.navigate(['/estimates/new']);
        return;
      }
      return;
    }
    const listPath = this.isSalesOrderForm() ? '/sales-orders' : '/sales-invoices';
    const newPath = this.isSalesOrderForm() ? '/sales-orders/new' : '/sales-invoices/new';
    if (action === 'print' && typeof window !== 'undefined') {
      window.open(`/invoice/${order.id}`, '_blank');
      if (!this.isEditMode())
        this.router.navigate([
          this.isSalesOrderForm() ? '/sales-orders' : '/sales-invoices',
          order.id,
          'edit',
        ]);
      return;
    }
    if (action === 'close') {
      this.router.navigate([listPath]);
      return;
    }
    if (action === 'new') {
      this.currentOrder.set(null);
      this.form.set(this.applyProductDefaults(emptySalesOrderForm()));
      this.captureSnapshot();
      if (this.isEditMode()) this.router.navigate([newPath]);
    }
  }

  confirmOrder(action: SaveMenuAction = 'close') {
    if (this.saving() || this.isReadOnly()) return;
    this.showSaveActionMenu.set(false);
    const submitForm = this.formForSubmit();
    const payload = buildSalesOrderPayload(submitForm, key => this.toast.error(this.t(key)));
    if (!payload) return;
    this.saving.set(true);
    const request = this.form().id
      ? this.api.put<any>(`/api/pos/sales/${this.form().id}`, payload)
      : this.isEstimateMode()
        ? this.api.post<any>('/api/pos/sales/sales/estimates', payload)
        : this.api.post<any>('/api/pos/sales', payload);
    request.subscribe({
      next: order => {
        const currentPaid = Number(order.paidAmount || 0);
        const depositTarget = this.isReceiptMode()
          ? Math.max(0, Number(order.grandTotal || submitForm.depositAmount || this.total() || 0))
          : Math.max(0, Number(submitForm.depositAmount || 0));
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
            this.navigateAfterSubmit(action, latestOrder.id);
            return;
          }
          this.api.post<any>(`/api/pos/sales/${latestOrder.id}/confirm`, {}).subscribe({
            next: confirmed => {
              this.currentOrder.set(confirmed);
              this.form.set(toSalesOrderForm(confirmed));
              this.captureSnapshot();
              this.toast.success(this.t('sales_orders.confirmed_success'));
              this.navigateAfterSubmit(action, confirmed.id);
            },
            error: err => this.toast.error(err?.error?.message || 'Failed to confirm sales order'),
            complete: () => this.saving.set(false),
          });
        };

        if (depositToPost > 0) {
          this.api
            .post<any>(`/api/pos/sales/${order.id}/pay`, {
              payments: [{ method: submitForm.depositMethod || 'CASH', amount: depositToPost }],
            })
            .subscribe({
              next: paidOrder => continueAfterDeposit(paidOrder),
              error: err => {
                this.toast.error(err?.error?.message || this.t('sales_orders.error_post_deposit'));
                this.saving.set(false);
              },
            });
          return;
        }

        continueAfterDeposit(order);
      },
      error: err => {
        this.toast.error(err?.error?.message || this.t('sales_orders.error_save'));
        this.saving.set(false);
      },
    });
  }

  currentStatusLabel() {
    return this.t(statusLabelKey(this.formStatus()));
  }

  statusClass(status: string) {
    return statusPillClass(status);
  }

  private formForSubmit(): SalesOrderForm {
    const form = this.form();
    if (!this.isReceiptMode()) return form;
    return {
      ...form,
      paymentTerms: 'CASH',
      deliveryDate: form.orderDate || form.deliveryDate,
      depositAmount: this.total(),
      depositMethod: form.depositMethod || 'CASH',
    };
  }

  private navigateAfterSubmit(action: SaveMenuAction = 'close', orderId?: number) {
    if (this.isEstimateMode()) {
      this.router.navigate(['/estimates']);
      return;
    }
    const listPath = this.isSalesOrderForm() ? '/sales-orders' : '/sales-invoices';
    const newPath = this.isSalesOrderForm() ? '/sales-orders/new' : '/sales-invoices/new';
    if (this.isReceiptMode()) {
      this.router.navigate(['/sales-receipts']);
      return;
    }
    if (action === 'print' && typeof window !== 'undefined' && orderId) {
      window.open(`/invoice/${orderId}`, '_blank');
      this.router.navigate([listPath]);
      return;
    }
    if (action === 'new') {
      this.currentOrder.set(null);
      this.form.set(this.applyProductDefaults(emptySalesOrderForm()));
      this.captureSnapshot();
      if (this.isEditMode()) this.router.navigate([newPath]);
      return;
    }
    this.router.navigate([listPath]);
  }

  private loadData() {
    this.loading.set(true);
    forkJoin({
      customers: this.api.get<any>('/api/customers?size=200'),
      products: this.api.get<any>('/api/products?size=200&active=true&sellable=true'),
      units: this.api.get<any>('/api/units?size=500&active=true'),
      categories: this.api.get<Category[]>('/api/categories'),
    }).subscribe({
      next: res => {
        this.customers.set(res.customers?.content || res.customers || []);
        this.products.set(res.products?.content || res.products || []);
        this.units.set(Array.isArray(res.units) ? res.units : res.units?.content || []);
        this.categories.set(res.categories || []);
        if (this.isEditMode()) {
          this.loadOrder();
          return;
        }
        this.form.set(this.prepareNewForm());
        const customerId = this.customerFilterId();
        if (customerId) this.onCustomerChange(customerId);
        this.captureSnapshot();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to load sales order data'),
      complete: () => this.loading.set(false),
    });
  }

  private loadOrder() {
    const id = Number(this.route.snapshot.paramMap.get('id') || 0);
    if (!id) return;
    this.api.get<any>(`/api/pos/sales/${id}`).subscribe({
      next: order => {
        this.currentOrder.set(order);
        this.form.set(this.applyProductDefaults(toSalesOrderForm(order)));
        this.captureSnapshot();
      },
      error: err => {
        this.toast.error(err?.error?.message || 'Failed to load sales order');
        this.router.navigate(['/sales-invoices']);
      },
    });
  }

  private captureSnapshot() {
    this.initialSnapshot.set(JSON.stringify(this.form()));
  }

  private prepareNewForm(): SalesOrderForm {
    return this.applyReceiptDefaults(this.applyProductDefaults(emptySalesOrderForm()));
  }

  private applyReceiptDefaults(form: SalesOrderForm): SalesOrderForm {
    if (!this.isReceiptMode()) return form;
    return {
      ...form,
      paymentTerms: 'CASH',
      deliveryDate: form.orderDate || form.deliveryDate,
      depositAmount: 0,
      depositMethod: form.depositMethod || 'CASH',
    };
  }

  private applyProductDefaults(form: SalesOrderForm): SalesOrderForm {
    return {
      ...form,
      lines: form.lines.map(line => {
        const product = this.products().find(item => Number(item.id) === Number(line.productId));
        return {
          ...line,
          unitId: line.unitId ?? product?.saleUnitId ?? null,
        };
      }),
    };
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
