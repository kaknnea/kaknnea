import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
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
  lineAmount,
} from './sales-orders.shared';

@Component({
  selector: 'app-sales-receipt-form-page',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IconComponent,
    SearchSelectComponent,
    DecimalPipe,
  ],
  template: `
    <div class="receipt-page">
      <header class="receipt-topbar">
        <div>
          <a routerLink="/sales-receipts" class="receipt-back">
            <app-icon name="arrow_back" size="1rem" ariaHidden="true"></app-icon>
            Back to Sale Receipts
          </a>
          <div class="receipt-title-row">
            <h1>New Sale Receipt</h1>
            <span class="receipt-badge">Paid now</span>
          </div>
        </div>
        <div class="receipt-total-due">
          <span>Receipt total</span>
          <strong>{{ currencySymbol() }} {{ total() | number: '1.2-2' }}</strong>
        </div>
      </header>

      <section class="receipt-card receipt-details">
        <div class="receipt-card-title">Receipt details</div>
        <div class="receipt-details-grid">
          <div>
            <label class="receipt-label">Customer</label>
            <app-search-select
              [(ngModel)]="form().customerId"
              [options]="customerOptions()"
              placeholder="Select Customer"
              searchPlaceholder="Search customer"
              emptyMessage="No customers found"
              density="compact"
              [panelMinWidth]="520"
              addNewLabel="Add new"
              [disabled]="saving()"
              (ngModelChange)="updateField('customerId', $event)"
              (addNew)="createCustomer($event)"
            >
            </app-search-select>
          </div>
          <div>
            <label class="receipt-label">Receipt date</label>
            <div class="receipt-date-wrap">
              <input
                class="receipt-input"
                type="text"
                inputmode="numeric"
                placeholder="dd-mm-yyyy"
                [value]="displayDateValue(form().orderDate)"
                (change)="updateDate($any($event.target).value)"
                [disabled]="saving()"
              />
              <button
                type="button"
                class="receipt-date-btn"
                [disabled]="saving()"
                (click)="openDatePicker(receiptDatePicker)"
              >
                <app-icon name="calendar_month" size="1rem" ariaHidden="true"></app-icon>
              </button>
              <input
                #receiptDatePicker
                class="receipt-native-date"
                type="date"
                [value]="form().orderDate"
                (change)="updateField('orderDate', $any($event.target).value)"
              />
            </div>
            <div class="receipt-date-label">{{ localizedDateLabel(form().orderDate) }}</div>
          </div>
          <div>
            <label class="receipt-label">Payment method</label>
            <select
              class="receipt-input"
              [ngModel]="form().depositMethod"
              (ngModelChange)="updateField('depositMethod', $event)"
              [disabled]="saving()"
            >
              <option value="CASH">Cash</option>
              <option value="KHQR">KHQR</option>
              <option value="ABA">ABA</option>
              <option value="WING">Wing</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
            </select>
          </div>
        </div>
      </section>

      <section class="receipt-card">
        <div class="receipt-card-title">Line items</div>
        <div class="receipt-table-wrap">
          <table class="receipt-table">
            <thead>
              <tr>
                <th class="receipt-num-col">#</th>
                <th>Product/Service</th>
                <th class="receipt-qty-col">Qty</th>
                <th class="receipt-unit-col">Unit</th>
                <th class="receipt-money-col">Rate</th>
                <th class="receipt-money-col">Amount</th>
                <th class="receipt-action-col"></th>
              </tr>
            </thead>
            <tbody>
              @for (line of form().lines; track trackByLineIndex(i, line); let i = $index) {
                <tr
                  [class.receipt-line-editing]="isLineEditing(i, line)"
                  (click)="startLineEdit(i)"
                  (focusin)="handleLineFocusIn(i, $event)"
                  (focusout)="finishLineEditOnBlur(i, line, $event)"
                >
                  <td class="receipt-num-col">
                    <div class="receipt-line-index-inner">
                      <button
                        type="button"
                        class="receipt-row-insert-btn"
                        (click)="$event.stopPropagation(); insertLineAfter(i)"
                        [disabled]="saving()"
                        aria-label="Add line"
                      >
                        <app-icon name="add_circle" size="1.1rem" ariaHidden="true"></app-icon>
                      </button>
                      <span class="receipt-row-drag-handle" aria-hidden="true"
                        ><span></span><span></span><span></span><span></span><span></span
                        ><span></span
                      ></span>
                      <span class="receipt-line-index-number">{{ i + 1 }}</span>
                    </div>
                  </td>
                  <td>
                    @if (isLineEditing(i, line)) {
                      <app-search-select
                        [ngModel]="line.productId"
                        [options]="productOptions()"
                        placeholder="Select a product/service"
                        searchPlaceholder="Search item"
                        emptyMessage="No products found"
                        density="compact"
                        [panelMinWidth]="560"
                        addNewLabel="Add new"
                        [disabled]="saving()"
                        (ngModelChange)="selectProduct(i, $event)"
                        (addNew)="createProduct($event)"
                      >
                      </app-search-select>
                    } @else {
                      <button
                        type="button"
                        class="receipt-cell-display receipt-cell-display-product"
                        (click)="startLineEdit(i, true)"
                      >
                        {{ productLabel(line) }}
                      </button>
                    }
                  </td>
                  <td>
                    @if (isLineEditing(i, line)) {
                      <input
                        class="receipt-input receipt-input-right"
                        type="number"
                        min="0"
                        step="0.01"
                        [ngModel]="line.quantity"
                        (ngModelChange)="updateLine(i, 'quantity', $event)"
                        [disabled]="saving()"
                      />
                    } @else {
                      <button
                        type="button"
                        class="receipt-cell-display receipt-cell-display-number"
                        (click)="startLineEdit(i, true)"
                      >
                        {{ line.quantity | number: '1.0-2' }}
                      </button>
                    }
                  </td>
                  <td>
                    @if (isLineEditing(i, line)) {
                      <select
                        class="receipt-input"
                        [ngModel]="line.unitId"
                        (ngModelChange)="updateLine(i, 'unitId', $event)"
                        [disabled]="saving() || !unitOptionsForLine(i).length"
                      >
                        <option [ngValue]="null">Unit</option>
                        @for (unit of unitOptionsForLine(i); track unit) {
                          <option [ngValue]="unit.id">{{ unit.code }}</option>
                        }
                      </select>
                    } @else {
                      <button
                        type="button"
                        class="receipt-cell-display"
                        (click)="startLineEdit(i, true)"
                      >
                        {{ unitLabel(line) }}
                      </button>
                    }
                  </td>
                  <td>
                    @if (isLineEditing(i, line)) {
                      <input
                        class="receipt-input receipt-input-right"
                        type="number"
                        min="0"
                        step="0.01"
                        [ngModel]="line.unitPrice"
                        (ngModelChange)="updateLine(i, 'unitPrice', $event)"
                        [disabled]="saving()"
                      />
                    } @else {
                      <button
                        type="button"
                        class="receipt-cell-display receipt-cell-display-number"
                        (click)="startLineEdit(i, true)"
                      >
                        {{ line.unitPrice | number: '1.2-2' }}
                      </button>
                    }
                  </td>
                  <td class="receipt-amount">
                    {{ currencySymbol() }} {{ lineAmountValue(line) | number: '1.2-2' }}
                  </td>
                  <td class="receipt-action-col">
                    <button
                      type="button"
                      class="receipt-icon-btn"
                      (click)="removeLine(i)"
                      [disabled]="saving() || form().lines.length === 1"
                    >
                      <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="receipt-line-actions">
          <button type="button" class="receipt-secondary" (click)="addLine()" [disabled]="saving()">
            <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            Add lines
          </button>
          <button
            type="button"
            class="receipt-secondary"
            (click)="clearLines()"
            [disabled]="saving()"
          >
            Clear all lines
          </button>
        </div>
      </section>

      <section class="receipt-bottom-grid">
        <div class="receipt-card">
          <label class="receipt-label">Message / note</label>
          <textarea
            class="receipt-input receipt-note"
            [ngModel]="form().note"
            (ngModelChange)="updateField('note', $event)"
            placeholder="Thank you for your business."
            [disabled]="saving()"
          ></textarea>
        </div>
        <div class="receipt-card receipt-summary">
          <div class="receipt-summary-row">
            <span>Subtotal</span
            ><strong>{{ currencySymbol() }} {{ subtotal() | number: '1.2-2' }}</strong>
          </div>
          <div class="receipt-summary-row receipt-summary-editable">
            <span>Discount</span>
            @if (!isSummaryEditing('discount')) {
              <button
                type="button"
                class="receipt-summary-display"
                (click)="startSummaryEdit('discount')"
                [disabled]="saving()"
              >
                <span>-{{ currencySymbol() }}</span>
                <strong>{{ form().invoiceDiscount | number: '1.2-2' }}</strong>
              </button>
            }
            @if (isSummaryEditing('discount')) {
              <div class="receipt-summary-input-wrap">
                <span>-{{ currencySymbol() }}</span>
                <input
                  id="receipt-discount-input"
                  class="receipt-summary-input"
                  type="number"
                  min="0"
                  step="0.01"
                  [ngModel]="form().invoiceDiscount"
                  (ngModelChange)="updateField('invoiceDiscount', normalizeAmount($event))"
                  (blur)="finishSummaryEdit('discount')"
                  (keydown.enter)="finishSummaryEdit('discount')"
                  [disabled]="saving()"
                />
              </div>
            }
          </div>
          <div class="receipt-summary-row receipt-summary-total">
            <span>Receipt Total</span
            ><strong>{{ currencySymbol() }} {{ total() | number: '1.2-2' }}</strong>
          </div>
          <div class="receipt-summary-row">
            <span>Payment received</span
            ><strong>{{ currencySymbol() }} {{ total() | number: '1.2-2' }}</strong>
          </div>
          <div class="receipt-summary-row receipt-summary-balance">
            <span>Balance due</span><strong>{{ currencySymbol() }} 0.00</strong>
          </div>
        </div>
      </section>

      <footer class="receipt-footer">
        <button
          type="button"
          class="receipt-footer-btn receipt-footer-outline"
          routerLink="/sales-receipts"
        >
          Cancel
        </button>
        <button
          type="button"
          class="receipt-footer-btn receipt-footer-muted"
          (click)="resetForm()"
          [disabled]="saving()"
        >
          Clear
        </button>
        <span class="receipt-footer-spacer"></span>
        <button
          type="button"
          class="receipt-footer-btn receipt-footer-outline"
          (click)="saveReceipt(true)"
          [disabled]="saving()"
        >
          Save and print
        </button>
        <button
          type="button"
          class="receipt-footer-btn receipt-footer-primary"
          (click)="saveReceipt(false)"
          [disabled]="saving()"
        >
          {{ saving() ? 'Saving...' : 'Save Receipt' }}
        </button>
      </footer>

      @if (showQuickCreateDrawer()) {
        <div class="receipt-quick-create-overlay" (click)="closeQuickCreateDrawer()">
          <aside
            class="receipt-quick-create-panel"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="quickCreateTitle()"
            (click)="$event.stopPropagation()"
          >
            <header class="receipt-quick-create-head">
              <div>
                <span class="receipt-quick-create-kicker">Quick create</span>
                <h2>{{ quickCreateTitle() }}</h2>
              </div>
              <button
                type="button"
                class="receipt-quick-create-close"
                (click)="closeQuickCreateDrawer()"
                [disabled]="quickCreateSaving()"
                aria-label="Close"
              >
                <app-icon name="close" size="1.25rem" ariaHidden="true"></app-icon>
              </button>
            </header>
            @if (quickCreateType() === 'customer') {
              <form class="receipt-quick-create-form" (ngSubmit)="submitQuickCustomer()">
                <label class="receipt-label">
                  Customer name
                  <input
                    class="receipt-input"
                    name="quickCustomerName"
                    [ngModel]="quickCustomerForm().displayName"
                    (ngModelChange)="updateQuickCustomer('displayName', $event)"
                    placeholder="Customer name"
                    required
                  />
                </label>
                <div class="receipt-quick-create-grid">
                  <label class="receipt-label">
                    Phone
                    <input
                      class="receipt-input"
                      name="quickCustomerPhone"
                      [ngModel]="quickCustomerForm().phone"
                      (ngModelChange)="updateQuickCustomer('phone', $event)"
                      placeholder="+855..."
                    />
                  </label>
                  <label class="receipt-label">
                    Type
                    <select
                      class="receipt-input"
                      name="quickCustomerType"
                      [ngModel]="quickCustomerForm().type"
                      (ngModelChange)="updateQuickCustomer('type', $event)"
                    >
                      <option value="INDIVIDUAL">Individual</option>
                      <option value="SHOP">Shop</option>
                      <option value="RETAIL">Retail</option>
                      <option value="WHOLESALE">Wholesale</option>
                      <option value="RESTAURANT">Restaurant</option>
                      <option value="SUPERMARKET">Supermarket</option>
                    </select>
                  </label>
                </div>
                <label class="receipt-label">
                  Email
                  <input
                    class="receipt-input"
                    name="quickCustomerEmail"
                    [ngModel]="quickCustomerForm().email"
                    (ngModelChange)="updateQuickCustomer('email', $event)"
                    placeholder="customer@email.com"
                  />
                </label>
                <label class="receipt-label">
                  Address
                  <textarea
                    class="receipt-input receipt-quick-create-textarea"
                    name="quickCustomerAddress"
                    [ngModel]="quickCustomerForm().address"
                    (ngModelChange)="updateQuickCustomer('address', $event)"
                    placeholder="Customer address"
                  ></textarea>
                </label>
                <div class="receipt-quick-create-actions">
                  <button
                    type="button"
                    class="receipt-drawer-btn receipt-drawer-btn-outline"
                    (click)="closeQuickCreateDrawer()"
                    [disabled]="quickCreateSaving()"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    class="receipt-drawer-btn receipt-drawer-btn-primary"
                    [disabled]="quickCreateSaving()"
                  >
                    {{ quickCreateSaving() ? 'Saving...' : 'Save customer' }}
                  </button>
                </div>
              </form>
            } @else {
              <form class="receipt-quick-create-form" (ngSubmit)="submitQuickProduct()">
                <label class="receipt-label">
                  Product or service name
                  <input
                    class="receipt-input"
                    name="quickProductName"
                    [ngModel]="quickProductForm().name"
                    (ngModelChange)="updateQuickProduct('name', $event)"
                    placeholder="Product name"
                    required
                  />
                </label>
                <div class="receipt-quick-create-grid">
                  <label class="receipt-label">
                    Category
                    <select
                      class="receipt-input"
                      name="quickProductCategory"
                      [ngModel]="quickProductForm().categoryId"
                      (ngModelChange)="updateQuickProduct('categoryId', $event)"
                    >
                      <option [ngValue]="null">Select category</option>
                      @for (category of categories(); track category) {
                        <option [ngValue]="category.id">{{ categoryLabel(category) }}</option>
                      }
                    </select>
                  </label>
                  <label class="receipt-label">
                    Sale unit
                    <select
                      class="receipt-input"
                      name="quickProductUnit"
                      [ngModel]="quickProductForm().unitId"
                      (ngModelChange)="updateQuickProduct('unitId', $event)"
                    >
                      <option [ngValue]="null">Select unit</option>
                      @for (unit of units(); track unit) {
                        <option [ngValue]="unit.id">
                          {{ unit.code || unit.nameEn || unit.nameKm }}
                        </option>
                      }
                    </select>
                  </label>
                </div>
                <div class="receipt-quick-create-grid">
                  <label class="receipt-label">
                    Sale price
                    <input
                      class="receipt-input"
                      type="number"
                      min="0"
                      step="0.01"
                      name="quickProductPrice"
                      [ngModel]="quickProductForm().price"
                      (ngModelChange)="updateQuickProduct('price', $event)"
                    />
                  </label>
                  <label class="receipt-label">
                    Cost
                    <input
                      class="receipt-input"
                      type="number"
                      min="0"
                      step="0.01"
                      name="quickProductCost"
                      [ngModel]="quickProductForm().cost"
                      (ngModelChange)="updateQuickProduct('cost', $event)"
                    />
                  </label>
                </div>
                <div class="receipt-quick-create-grid">
                  <label class="receipt-label">
                    Opening quantity
                    <input
                      class="receipt-input"
                      type="number"
                      min="0"
                      step="0.01"
                      name="quickProductOpeningQuantity"
                      [ngModel]="quickProductForm().openingQuantity"
                      (ngModelChange)="updateQuickProduct('openingQuantity', $event)"
                    />
                  </label>
                  <label class="receipt-quick-create-check">
                    <input
                      type="checkbox"
                      name="quickProductTrackInventory"
                      [ngModel]="quickProductForm().trackInventory"
                      (ngModelChange)="updateQuickProduct('trackInventory', $event)"
                    />
                    Track inventory
                  </label>
                </div>
                <div class="receipt-quick-create-actions">
                  <button
                    type="button"
                    class="receipt-drawer-btn receipt-drawer-btn-outline"
                    (click)="closeQuickCreateDrawer()"
                    [disabled]="quickCreateSaving()"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    class="receipt-drawer-btn receipt-drawer-btn-primary"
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
    </div>
  `,
  styles: [
    `
      :host ::ng-deep .pos-page {
        max-width: none;
      }
      .receipt-page {
        display: grid;
        gap: 1rem;
        color: #111827;
        padding-bottom: 5.5rem;
      }
      .receipt-topbar {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
        margin: -0.75rem -1rem 0;
        padding: 1.35rem 1.5rem;
        background: #eef3f4;
        border-bottom: 1px solid #d9e2ea;
      }
      .receipt-back {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        color: #2563eb;
        font-weight: 700;
        text-decoration: none;
        margin-bottom: 0.6rem;
      }
      .receipt-title-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      h1 {
        margin: 0;
        font-size: clamp(1.55rem, 2.2vw, 2rem);
        font-weight: 850;
      }
      .receipt-badge {
        border-radius: 999px;
        background: #e7f3ec;
        color: #27695c;
        padding: 0.35rem 0.75rem;
        font-weight: 850;
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .receipt-total-due {
        display: grid;
        gap: 0.2rem;
        text-align: right;
      }
      .receipt-total-due span {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .receipt-total-due strong {
        font-size: 1.8rem;
        font-weight: 900;
      }
      .receipt-card {
        border: 1px solid #d9e2ea;
        background: #fff;
        border-radius: 0.35rem;
        padding: 1.15rem;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      }
      .receipt-card-title {
        color: #4b5563;
        font-size: 0.78rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        margin-bottom: 1rem;
      }
      .receipt-details-grid {
        display: grid;
        grid-template-columns: minmax(18rem, 1.35fr) minmax(13rem, 0.65fr) minmax(12rem, 0.55fr);
        gap: 1rem;
        align-items: start;
      }
      .receipt-label {
        display: block;
        color: #5f6f86;
        font-size: 0.86rem;
        font-weight: 800;
        margin-bottom: 0.42rem;
      }
      .receipt-input {
        width: 100%;
        min-height: 42px;
        border: 1px solid #cfd8e3;
        border-radius: 0.25rem;
        padding: 0.68rem 0.85rem;
        color: #111827;
        background: #fff;
        font-size: 0.95rem;
        font-weight: 500;
        line-height: 1.2;
        outline: none;
      }
      .receipt-input:focus {
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .receipt-input-right {
        text-align: right;
      }
      .receipt-card app-search-select {
        display: block;
      }
      :host ::ng-deep .receipt-card .search-select-trigger {
        min-height: 42px;
        padding: 0.68rem 0.85rem !important;
        border-radius: 0.25rem;
      }
      :host ::ng-deep .receipt-card .search-select-trigger-label {
        color: #0f172a;
        font-size: 16px;
        font-weight: 500;
      }
      :host ::ng-deep .receipt-card .search-select-trigger-meta {
        font-size: 0.68rem;
        padding: 0.12rem 0.42rem;
      }
      .receipt-date-wrap {
        position: relative;
        display: flex;
      }
      .receipt-date-btn {
        position: absolute;
        right: 0.35rem;
        top: 0.35rem;
        height: 2.05rem;
        width: 2.05rem;
        border: none;
        background: transparent;
        cursor: pointer;
      }
      .receipt-native-date {
        position: absolute;
        inset: 0;
        opacity: 0;
        pointer-events: none;
      }
      .receipt-date-label {
        margin-top: 0.35rem;
        color: #64748b;
        font-weight: 650;
      }
      .receipt-table-wrap {
        overflow-x: auto;
        border: 1px solid #d9e2ea;
      }
      .receipt-table {
        width: 100%;
        min-width: 980px;
        border-collapse: collapse;
        table-layout: fixed;
      }
      .receipt-table th {
        background: #eef5f8;
        color: #334155;
        text-align: left;
        padding: 0.8rem;
        font-size: 0.82rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        border-bottom: 2px solid #2ca01c;
      }
      .receipt-table td {
        height: 3.15rem;
        padding: 0.45rem 0.5rem;
        border-right: 1px solid #d7dee8;
        border-bottom: 1px solid #d7dee8;
        vertical-align: middle;
      }
      .receipt-table td:last-child,
      .receipt-table th:last-child {
        border-right: 0;
      }
      .receipt-table tbody tr {
        cursor: pointer;
      }
      .receipt-table tbody tr.receipt-line-editing {
        background: #fff;
        box-shadow:
          inset 0 2px 0 #2ca01c,
          inset 0 -2px 0 #2ca01c;
      }
      .receipt-table tbody tr:hover .receipt-cell-display {
        border-color: #dbe3ef;
        background: #fff;
      }
      .receipt-num-col {
        width: 5.5rem;
        text-align: right;
        color: #64748b;
        font-weight: 850;
      }
      .receipt-line-index-inner {
        display: grid;
        grid-template-columns: 1.25rem 1.1rem 1fr;
        align-items: center;
        gap: 0.35rem;
      }
      .receipt-row-insert-btn {
        opacity: 0;
        width: 1.25rem;
        height: 1.25rem;
        border: 0;
        background: transparent;
        color: #2ca01c;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .receipt-table tbody tr:hover .receipt-row-insert-btn,
      .receipt-line-editing .receipt-row-insert-btn {
        opacity: 1;
      }
      .receipt-row-drag-handle {
        display: grid;
        grid-template-columns: repeat(2, 0.18rem);
        gap: 0.16rem;
        opacity: 0.45;
      }
      .receipt-row-drag-handle span {
        width: 0.18rem;
        height: 0.18rem;
        border-radius: 50%;
        background: #94a3b8;
      }
      .receipt-line-index-number {
        color: #64748b;
        font-weight: 850;
      }
      .receipt-qty-col {
        width: 8rem;
      }
      .receipt-unit-col {
        width: 8.5rem;
      }
      .receipt-money-col {
        width: 10rem;
        text-align: right !important;
      }
      .receipt-action-col {
        width: 3.5rem;
        text-align: center;
      }
      .receipt-amount {
        text-align: right;
        font-weight: 850;
      }
      .receipt-cell-display {
        width: 100%;
        min-height: 2.35rem;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        background: transparent;
        color: #111827;
        font: inherit;
        font-weight: 750;
        text-align: left;
        padding: 0 0.65rem;
        cursor: text;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .receipt-cell-display-product {
        font-size: 0.98rem;
      }
      .receipt-cell-display-number {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .receipt-icon-btn {
        width: 2.3rem;
        height: 2.3rem;
        border: 1px solid #d9e2ea;
        background: #fff;
        border-radius: 0.25rem;
        color: #64748b;
        cursor: pointer;
      }
      .receipt-line-actions {
        display: flex;
        gap: 0.6rem;
        padding-top: 0.85rem;
      }
      .receipt-secondary {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        min-height: 2.35rem;
        border: 1px solid #b9c4cc;
        background: #fff;
        border-radius: 0.25rem;
        padding: 0 0.85rem;
        color: #334155;
        font-weight: 800;
        cursor: pointer;
      }
      .receipt-bottom-grid {
        display: grid;
        grid-template-columns: minmax(20rem, 1fr) minmax(22rem, 0.45fr);
        gap: 1rem;
        align-items: start;
      }
      .receipt-note {
        min-height: 7.5rem;
        padding-top: 0.75rem;
        resize: vertical;
      }
      .receipt-summary {
        display: grid;
        gap: 0.75rem;
      }
      .receipt-summary-row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        font-weight: 800;
        color: #475569;
      }
      .receipt-summary-row strong {
        color: #111827;
      }
      .receipt-summary-editable {
        align-items: center;
      }
      .receipt-summary-display {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.35rem;
        min-width: 8rem;
        min-height: 2rem;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        background: transparent;
        color: #111827;
        font: inherit;
        cursor: text;
        padding: 0 0.45rem;
      }
      .receipt-summary-display:hover,
      .receipt-summary-display:focus {
        border-color: #d9e2ea;
        background: #f8fafc;
        outline: none;
      }
      .receipt-summary-input-wrap {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        min-width: 8rem;
        min-height: 2.25rem;
        border: 1px solid #2ca01c;
        border-radius: 0.25rem;
        padding: 0 0.45rem;
        background: #fff;
        color: #111827;
      }
      .receipt-summary-input {
        width: 6rem;
        border: 0;
        outline: 0;
        text-align: right;
        font: inherit;
        font-weight: 850;
        color: #111827;
        background: transparent;
      }
      .receipt-summary-total {
        border-top: 1px solid #d9e2ea;
        padding-top: 0.8rem;
        font-size: 1.05rem;
        color: #111827;
      }
      .receipt-summary-balance {
        background: #f8fafc;
        border: 1px solid #d9e2ea;
        padding: 0.9rem;
        border-radius: 0.25rem;
      }
      .receipt-footer {
        position: fixed;
        left: var(--app-sidebar-offset, 0);
        right: 0;
        bottom: 0;
        z-index: 40;
        min-height: 4.5rem;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.85rem 1.25rem;
        background: #252628;
        box-shadow: 0 -6px 22px rgba(15, 23, 42, 0.18);
      }
      .receipt-footer-spacer {
        flex: 1;
      }
      .receipt-footer-btn {
        min-height: 2.55rem;
        border-radius: 999px;
        padding: 0 1.25rem;
        font-weight: 900;
        cursor: pointer;
      }
      .receipt-footer-outline {
        background: transparent;
        color: #fff;
        border: 1px solid #d1d5db;
      }
      .receipt-footer-muted {
        background: transparent;
        color: #cbd5e1;
        border: 1px solid #4b5563;
      }
      .receipt-footer-primary {
        background: #2ca01c;
        border: 1px solid #2ca01c;
        color: #fff;
        min-width: 10rem;
      }
      .receipt-quick-create-overlay {
        position: fixed;
        inset: 0;
        z-index: 1200;
        display: flex;
        justify-content: flex-end;
        background: rgba(15, 23, 42, 0.48);
      }
      .receipt-quick-create-panel {
        width: min(100vw, 30rem);
        height: 100vh;
        overflow-y: auto;
        background: #fff;
        box-shadow: -1.5rem 0 3rem rgba(15, 23, 42, 0.22);
      }
      .receipt-quick-create-head {
        position: sticky;
        top: 0;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.1rem 1.25rem;
        border-bottom: 1px solid #d9e2ea;
        background: #fff;
      }
      .receipt-quick-create-kicker {
        color: #4f6f65;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .receipt-quick-create-head h2 {
        margin: 0.15rem 0 0;
        color: #111827;
        font-size: 1.35rem;
        font-weight: 900;
      }
      .receipt-quick-create-close {
        width: 2.45rem;
        height: 2.45rem;
        border: 1px solid #d9e2ea;
        border-radius: 999px;
        background: #fff;
        color: #334155;
        cursor: pointer;
      }
      .receipt-quick-create-form {
        display: grid;
        gap: 1rem;
        padding: 1.25rem;
      }
      .receipt-quick-create-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 0.85rem;
        align-items: end;
      }
      .receipt-quick-create-textarea {
        min-height: 4.5rem;
        resize: vertical;
      }
      .receipt-quick-create-check {
        min-height: 42px;
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        color: #334155;
        font-weight: 850;
      }
      .receipt-quick-create-check input {
        width: 1.1rem;
        height: 1.1rem;
        accent-color: #2ca01c;
      }
      .receipt-quick-create-actions {
        position: sticky;
        bottom: 0;
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
        margin: 0 -1.25rem -1.25rem;
        padding: 1rem 1.25rem;
        border-top: 1px solid #d9e2ea;
        background: #fff;
      }
      .receipt-drawer-btn {
        min-height: 2.45rem;
        border-radius: 999px;
        padding: 0 1.1rem;
        font-weight: 900;
        cursor: pointer;
      }
      .receipt-drawer-btn-outline {
        border: 1px solid #b9c4cc;
        background: #fff;
        color: #334155;
      }
      .receipt-drawer-btn-primary {
        border: 1px solid #2ca01c;
        background: #2ca01c;
        color: #fff;
      }
      @media (max-width: 900px) {
        .receipt-topbar,
        .receipt-details-grid,
        .receipt-bottom-grid {
          grid-template-columns: 1fr;
          flex-direction: column;
        }
        .receipt-total-due {
          text-align: left;
        }
        .receipt-footer {
          left: 0;
          flex-wrap: wrap;
        }
        .receipt-input {
          min-height: 40px;
          font-size: 0.88rem;
          padding: 0.62rem 0.78rem;
        }
        :host ::ng-deep .receipt-card .search-select-trigger {
          min-height: 40px;
          padding: 0.62rem 0.78rem !important;
        }
        :host ::ng-deep .receipt-card .search-select-trigger-label {
          font-size: 0.88rem;
        }
        .receipt-quick-create-panel {
          width: min(100vw, 26rem);
        }
        .receipt-quick-create-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class SalesReceiptFormPageComponent {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly currencySymbol = this.currency.symbol;

  customers = signal<any[]>([]);
  products = signal<Product[]>([]);
  units = signal<Unit[]>([]);
  categories = signal<Category[]>([]);
  saving = signal(false);
  form = signal<SalesOrderForm>({ ...emptySalesOrderForm(), paymentTerms: 'CASH' });
  initialSnapshot = signal('');
  activeLineIndex = signal<number | null>(0);
  summaryEditField = signal<'discount' | null>(null);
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
  private preserveLineEditUntil = 0;

  customerOptions = computed<SearchSelectOption[]>(() =>
    this.customers().map(customer => ({
      value: customer.id,
      label:
        customer.displayName || customer.nameEn || customer.nameKm || `Customer #${customer.id}`,
      meta: customer.phone || customer.customerCode || customer.code || '',
      searchText: [
        customer.displayName,
        customer.nameEn,
        customer.nameKm,
        customer.phone,
        customer.customerCode,
        customer.code,
      ]
        .filter(Boolean)
        .join(' '),
    }))
  );

  productOptions = computed<SearchSelectOption[]>(() =>
    this.products().map(product => ({
      value: product.id,
      label: product.nameKm || product.nameEn || `Product #${product.id}`,
      meta: this.productStockMeta(product),
      searchText: [product.nameEn, product.nameKm, product.sku, product.barcode]
        .filter(Boolean)
        .join(' '),
    }))
  );

  subtotal = computed(() => this.form().lines.reduce((sum, line) => sum + lineAmount(line), 0));
  total = computed(() =>
    Number((this.subtotal() - Number(this.form().invoiceDiscount || 0)).toFixed(2))
  );

  constructor() {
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
    return !this.saving() && JSON.stringify(this.form()) !== this.initialSnapshot();
  }

  loadData() {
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
        const customerId = Number(this.route.snapshot.queryParamMap.get('customerId') || 0);
        if (customerId > 0) this.updateField('customerId', customerId);
        this.captureSnapshot();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to load sale receipt data'),
    });
  }

  updateField(field: keyof SalesOrderForm, value: any) {
    this.form.set({ ...this.form(), [field]: value });
  }

  normalizeAmount(value: any) {
    const amount = Number(value);
    return Number.isFinite(amount) ? Math.max(0, amount) : 0;
  }

  isSummaryEditing(field: 'discount') {
    return this.summaryEditField() === field;
  }

  startSummaryEdit(field: 'discount') {
    if (this.saving()) return;
    this.summaryEditField.set(field);
    setTimeout(() => {
      const input =
        typeof document !== 'undefined'
          ? (document.getElementById('receipt-discount-input') as HTMLInputElement | null)
          : null;
      input?.focus();
      input?.select();
    });
  }

  finishSummaryEdit(field: 'discount') {
    if (this.summaryEditField() === field) this.summaryEditField.set(null);
  }

  updateDate(value: string) {
    const normalized = this.parseDisplayDateValue(value);
    if (normalized) this.updateField('orderDate', normalized);
  }

  selectProduct(index: number, productId: number | null) {
    const product = this.products().find(item => Number(item.id) === Number(productId));
    const lines = this.form().lines.map((line, i) =>
      i === index
        ? {
            ...line,
            productId: productId ? Number(productId) : null,
            unitId: product?.saleUnitId ?? product?.stockUnitId ?? line.unitId ?? null,
            unitPrice: product ? Number(product.price || line.unitPrice || 0) : line.unitPrice,
            note: line.note || product?.nameKm || product?.nameEn || '',
          }
        : line
    );
    this.form.set({ ...this.form(), lines });
    this.activeLineIndex.set(index);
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

  createProduct(query = '') {
    this.quickCreateType.set('product');
    this.quickCreateLineIndex.set(this.activeLineIndex());
    this.quickProductForm.set({
      name: query || '',
      categoryId: this.categories()[0]?.id ?? null,
      unitId: this.defaultUnitId(),
      price: 0,
      cost: 0,
      openingQuantity: 0,
      trackInventory: false,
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
          ? this.normalizeAmount(value)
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
          this.updateField('customerId', customer.id);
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
    return (
      category.nameKm || category.nameEn || (category as any).name || `Category #${category.id}`
    );
  }

  updateLine(index: number, field: keyof SalesOrderLineForm, value: any) {
    const numberFields = new Set(['productId', 'quantity', 'unitId', 'unitPrice']);
    const lines = this.form().lines.map((line, i) =>
      i === index
        ? {
            ...line,
            [field]: numberFields.has(field)
              ? value === null || value === ''
                ? null
                : Number(value)
              : value,
          }
        : line
    );
    this.form.set({ ...this.form(), lines });
  }

  addLine() {
    const nextIndex = this.form().lines.length;
    this.form.set({
      ...this.form(),
      lines: [
        ...this.form().lines,
        { productId: null, note: '', quantity: 1, unitId: null, unitPrice: 0 },
      ],
    });
    this.activeLineIndex.set(nextIndex);
  }

  insertLineAfter(index: number) {
    const lines = [...this.form().lines];
    lines.splice(index + 1, 0, {
      productId: null,
      note: '',
      quantity: 1,
      unitId: null,
      unitPrice: 0,
    });
    this.form.set({ ...this.form(), lines });
    this.activeLineIndex.set(index + 1);
  }

  removeLine(index: number) {
    const lines = this.form().lines.filter((_, i) => i !== index);
    this.form.set({
      ...this.form(),
      lines: lines.length
        ? lines
        : [{ productId: null, note: '', quantity: 1, unitId: null, unitPrice: 0 }],
    });
    const activeIndex = this.activeLineIndex();
    this.activeLineIndex.set(
      activeIndex === null ? null : Math.max(0, Math.min(activeIndex, this.form().lines.length - 1))
    );
  }

  clearLines() {
    this.form.set({
      ...this.form(),
      lines: [{ productId: null, note: '', quantity: 1, unitId: null, unitPrice: 0 }],
    });
    this.activeLineIndex.set(0);
  }

  resetForm() {
    this.form.set({ ...emptySalesOrderForm(), paymentTerms: 'CASH' });
    this.captureSnapshot();
  }

  saveReceipt(printAfterSave: boolean) {
    if (this.saving()) return;
    const submitForm = {
      ...this.form(),
      paymentTerms: 'CASH',
      deliveryDate: this.form().orderDate,
      depositAmount: this.total(),
    };
    const payload = buildSalesOrderPayload(submitForm, key => this.toast.error(this.i18n.t(key)));
    if (!payload) return;
    this.saving.set(true);
    this.api.post<any>('/api/pos/sales', payload).subscribe({
      next: order => {
        const grandTotal = Number(order.grandTotal || this.total() || 0);
        this.api
          .post<any>(`/api/pos/sales/${order.id}/pay`, {
            payments: [{ method: submitForm.depositMethod || 'CASH', amount: grandTotal }],
          })
          .subscribe({
            next: paidOrder => {
              this.captureSnapshot();
              this.toast.success('Sale receipt saved');
              if (printAfterSave && typeof window !== 'undefined')
                window.open(`/invoice/${paidOrder.id || order.id}`, '_blank');
              this.router.navigate(['/sales-receipts']);
            },
            error: err => {
              this.toast.error(err?.error?.message || 'Failed to post receipt payment');
              this.saving.set(false);
            },
          });
      },
      error: err => {
        this.toast.error(err?.error?.message || 'Failed to save sale receipt');
        this.saving.set(false);
      },
    });
  }

  lineAmountValue(line: SalesOrderLineForm) {
    return lineAmount(line);
  }

  trackByLineIndex(index: number, _line?: unknown) {
    return index;
  }

  startLineEdit(index: number, focusFirstControl = false) {
    if (this.saving()) return;
    this.activeLineIndex.set(index);
    if (!focusFirstControl) return;
    this.preserveLineEditUntil = Date.now() + 250;
    setTimeout(() => {
      const row =
        typeof document !== 'undefined'
          ? (document.querySelectorAll('.receipt-table tbody tr').item(index) as HTMLElement | null)
          : null;
      const focusTarget = row?.querySelector<HTMLElement>(
        '.search-select-trigger, input:not([type="checkbox"]), select'
      );
      focusTarget?.focus();
    });
  }

  handleLineFocusIn(index: number, event: FocusEvent) {
    const target = event.target as HTMLElement | null;
    this.startLineEdit(index, !!target?.closest('.receipt-cell-display'));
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

  productLabel(line: SalesOrderLineForm) {
    if (!line.productId) return 'Select a product/service';
    const product = this.products().find(item => Number(item.id) === Number(line.productId));
    return product?.nameKm || product?.nameEn || `Product #${line.productId}`;
  }

  unitLabel(line: SalesOrderLineForm) {
    if (!line.unitId) return 'Unit';
    const unit = this.units().find(item => Number(item.id) === Number(line.unitId));
    return unit?.code || unit?.nameEn || unit?.nameKm || `Unit #${line.unitId}`;
  }

  unitOptionsForLine(index: number) {
    const line = this.form().lines[index];
    if (!line?.productId) return [];
    const product = this.products().find(item => Number(item.id) === Number(line.productId));
    const unitId = Number(
      product?.saleUnitId || product?.stockUnitId || product?.purchaseUnitId || 0
    );
    return unitId > 0 ? this.units().filter(unit => Number(unit.id) === unitId) : this.units();
  }

  productStockMeta(product: Product) {
    if (!product.trackInventory) return '';
    const qty = Number(product.availableSaleQty ?? product.stock ?? 0);
    const unit = product.saleUnitCode || product.stockUnitCode || '';
    return `Stock: ${Number.isFinite(qty) ? qty : 0}${unit ? ` ${unit}` : ''}`;
  }

  displayDateValue(value: string | null | undefined) {
    if (!value) return '';
    const [year, month, day] = value.split('-');
    return year && month && day ? `${day}-${month}-${year}` : value;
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

  openDatePicker(input: HTMLInputElement) {
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
    } catch {}
    input.click();
  }

  private parseDisplayDateValue(value: string) {
    const trimmed = String(value || '').trim();
    const match = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!match) return '';
    const day = match[1].padStart(2, '0');
    const month = match[2].padStart(2, '0');
    const year = match[3];
    return `${year}-${month}-${day}`;
  }

  private defaultUnitId() {
    const preferredUnit = this.units().find(unit =>
      ['EACH', 'PCS', 'UNIT', 'KG'].includes(String(unit.code || '').toUpperCase())
    );
    return (preferredUnit || this.units()[0])?.id ?? null;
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

  private captureSnapshot() {
    this.initialSnapshot.set(JSON.stringify(this.form()));
  }
}
