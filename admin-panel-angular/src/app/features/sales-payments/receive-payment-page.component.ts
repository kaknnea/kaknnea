import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface PaymentLine {
  sale: any;
  selected: boolean;
  payment: number;
}

@Component({
  selector: 'app-receive-payment-page',
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="rp-page">
      <header class="rp-topbar">
        <div class="rp-title">
          <app-icon name="history" size="1.45rem" ariaHidden="true"></app-icon>
          <h1>Receive Payment</h1>
        </div>
        <div class="rp-top-actions">
          <button type="button" class="rp-link-btn" (click)="showFeedback()">Feedback</button>
          <button type="button" class="rp-icon-btn" aria-label="Help" (click)="showHelp()">
            <app-icon name="help" size="1.15rem" ariaHidden="true"></app-icon>
          </button>
          <button type="button" class="rp-close" aria-label="Close" (click)="cancel()">×</button>
        </div>
      </header>

      <main class="rp-form">
        <section class="rp-hero">
          <div class="rp-customer-row">
            <div class="rp-field rp-customer-field">
              <span>Customer</span>
              <div class="rp-select2" [class.rp-select2-open]="customerPickerOpen()">
                <button type="button" class="rp-select2-control" (click)="toggleCustomerPicker()">
                  <span [class.rp-placeholder]="!selectedCustomerId()">{{
                    customerSearchLabel()
                  }}</span>
                  <app-icon name="expand_more" size="1.1rem" ariaHidden="true"></app-icon>
                </button>
                @if (customerPickerOpen()) {
                  <div class="rp-select2-menu">
                    <div class="rp-select2-search">
                      <app-icon name="search" size="1rem" ariaHidden="true"></app-icon>
                      <input
                        #customerSearchBox
                        type="text"
                        placeholder="Search customer by name, phone, or code"
                        [ngModel]="customerSearch()"
                        (ngModelChange)="customerSearch.set($event)"
                      />
                    </div>
                    @for (
                      customer of filteredCustomers();
                      track trackByCustomerId($index, customer)
                    ) {
                      <button
                        type="button"
                        class="rp-select2-option"
                        [class.rp-select2-selected]="selectedCustomerId() === customer.id"
                        (click)="selectCustomerFromPicker(customer)"
                      >
                        <span>
                          <strong>{{ customerName(customer) }}</strong>
                          <small
                            >{{ customer.code || 'CUS-' + customer.id }}
                            @if (customer.phone) {
                              · {{ customer.phone }}
                            }
                          </small>
                        </span>
                        <em>{{ formatMoney(customerCreditBalance(customer)) }}</em>
                      </button>
                    }
                    @if (filteredCustomers().length === 0) {
                      <div class="rp-select2-empty">No matching customers.</div>
                    }
                  </div>
                }
              </div>
            </div>

            <div class="rp-find">
              <input
                type="text"
                placeholder="Find Invoice No."
                [ngModel]="invoiceQuery()"
                (ngModelChange)="invoiceQuery.set($event)"
              />
              <button type="button" (click)="applyInvoiceFilter()">
                Filter <span aria-hidden="true">›</span>
              </button>
            </div>

            <div class="rp-online">
              <strong>Get paid faster</strong>
              <span>Accept payments online</span>
              <small>Credit card · KHQR · Bank transfer</small>
            </div>
          </div>

          <aside class="rp-amount-card">
            <span>Amount received</span>
            <strong>{{ formatMoney(amountReceived()) }}</strong>
            <small>Customer balance</small>
            <em>{{ formatMoney(customerBalance()) }}</em>
            @if (selectedCustomerId()) {
              <div class="rp-amount-breakdown">
                <div>
                  <span>Applied</span><strong>{{ formatMoney(allocatedAmount()) }}</strong>
                </div>
                <div [class.rp-warn]="unappliedAmount() > 0">
                  <span>Unapplied</span><strong>{{ formatMoney(unappliedAmount()) }}</strong>
                </div>
              </div>
            }
          </aside>
        </section>

        <section class="rp-meta">
          <label class="rp-field">
            <span>Payment Date</span>
            <input
              type="date"
              [ngModel]="paymentDate()"
              (ngModelChange)="paymentDate.set($event)"
            />
          </label>
          <label class="rp-field">
            <span>Payment method</span>
            <select [ngModel]="paymentMethod()" (ngModelChange)="paymentMethod.set($event)">
              <option value="CASH">Cash</option>
              <option value="KHQR">KHQR</option>
              <option value="ABA">ABA</option>
              <option value="WING">Wing</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
            </select>
          </label>
          <label class="rp-field">
            <span>Reference no.</span>
            <input
              type="text"
              [ngModel]="referenceNo()"
              (ngModelChange)="referenceNo.set($event)"
            />
          </label>
          <label class="rp-field">
            <span>Deposit To</span>
            <select [ngModel]="depositTo()" (ngModelChange)="depositTo.set($event)">
              <option value="UNDEPOSITED_FUNDS">Undeposited Funds</option>
              <option value="CASH_DRAWER">Cash drawer</option>
              <option value="BANK">Bank account</option>
            </select>
          </label>
          <label class="rp-field rp-amount-input">
            <span>Amount received</span>
            <input
              type="number"
              min="0"
              [ngModel]="amountReceived()"
              (ngModelChange)="setAmountReceived($event)"
            />
            @if (unappliedAmount() > 0) {
              <small class="rp-field-hint"
                >Select invoice payments until the unapplied amount is zero.</small
              >
            }
          </label>
        </section>

        <section class="rp-table-panel">
          <div class="rp-section-head">
            <div>
              <h2>Outstanding Transactions</h2>
              <p>Choose the invoices this customer is paying today.</p>
            </div>
            <button
              type="button"
              class="rp-settings"
              aria-label="Table settings"
              (click)="showTableSettings()"
            >
              <app-icon name="settings" size="1.15rem" ariaHidden="true"></app-icon>
            </button>
          </div>

          <div class="rp-table-filter">
            <input
              type="text"
              placeholder="Find Invoice No."
              [ngModel]="invoiceQuery()"
              (ngModelChange)="invoiceQuery.set($event)"
            />
            <button type="button" (click)="applyInvoiceFilter()">
              Filter <span aria-hidden="true">›</span>
            </button>
            <span>All</span>
          </div>

          @if (loadingCustomer()) {
            <div class="rp-loading">
              <span class="rp-spinner"></span>
              Loading outstanding transactions...
            </div>
          }

          @if (!loadingCustomer()) {
            <div class="rp-table">
              <div class="rp-table-head">
                <div>
                  <input
                    type="checkbox"
                    [checked]="allVisibleSelected()"
                    (change)="toggleAll($any($event.target).checked)"
                  />
                </div>
                <div>Description</div>
                <div>Due Date</div>
                <div class="rp-num">Original Amount</div>
                <div class="rp-num">Open Balance</div>
                <div class="rp-num">Payment</div>
              </div>
              @for (line of filteredLines(); track line; let i = $index) {
                <div class="rp-table-row">
                  <div>
                    <input
                      type="checkbox"
                      [checked]="line.selected"
                      (change)="toggleLine(line, $any($event.target).checked)"
                    />
                  </div>
                  <div>
                    <button type="button" class="rp-invoice-link" (click)="openInvoice(line.sale)">
                      Invoice # {{ invoiceNumber(line.sale) }}
                    </button>
                    <span>{{ line.sale.createdAt | date: 'dd-MM-yyyy' }}</span>
                  </div>
                  <div>{{ dueDate(line.sale) }}</div>
                  <div class="rp-num">{{ formatMoney(line.sale.grandTotal) }}</div>
                  <div class="rp-num">{{ formatMoney(saleBalance(line.sale)) }}</div>
                  <div class="rp-num">
                    <input
                      class="rp-payment-cell"
                      type="number"
                      min="0"
                      [max]="saleBalance(line.sale)"
                      [ngModel]="line.payment"
                      (ngModelChange)="updateLinePayment(line, $event)"
                    />
                  </div>
                </div>
              }
              @if (selectedCustomerId() && filteredLines().length === 0) {
                <div class="rp-empty">No open invoices found for this customer.</div>
              }
              @if (!selectedCustomerId()) {
                <div class="rp-empty">Select a customer to view outstanding transactions.</div>
              }
            </div>
          }
        </section>
      </main>

      <footer class="rp-footer">
        <button type="button" class="rp-plain" (click)="cancel()">Cancel</button>
        <button type="button" class="rp-plain" (click)="clear()">Clear</button>
        <button type="button" class="rp-plain rp-print" (click)="print()">Print</button>
        <div class="rp-footer-spacer"></div>
        <button type="button" class="rp-secondary" (click)="save()" [disabled]="!canSave()">
          {{ saving() ? 'Saving...' : 'Save' }}
        </button>
        <button type="button" class="rp-secondary" (click)="saveAndNew()" [disabled]="!canSave()">
          {{ saving() ? 'Saving...' : 'Save and new' }}
        </button>
        <button type="button" class="rp-primary" (click)="saveAndClose()" [disabled]="!canSave()">
          {{ saving() ? 'Saving...' : 'Save and close' }}
        </button>
      </footer>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        background: #f4f6f7;
        color: #1f2937;
      }
      .rp-page {
        min-height: 100vh;
        display: grid;
        grid-template-rows: auto 1fr auto;
      }
      .rp-topbar {
        height: 4.2rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 1.4rem;
        background: #f4f6f7;
      }
      .rp-title,
      .rp-top-actions {
        display: flex;
        align-items: center;
        gap: 0.65rem;
      }
      .rp-title h1 {
        margin: 0;
        font-size: 1.45rem;
        font-weight: 800;
        letter-spacing: 0;
        color: #202124;
      }
      .rp-link-btn,
      .rp-icon-btn,
      .rp-close {
        border: 0;
        background: transparent;
        color: #3f4549;
        font-weight: 700;
        cursor: pointer;
      }
      .rp-icon-btn {
        width: 2rem;
        height: 2rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .rp-close {
        font-size: 2rem;
        line-height: 1;
        color: #6b7280;
      }
      .rp-form {
        overflow: auto;
        padding: 1rem 1.4rem 6rem;
      }
      .rp-hero {
        min-height: 12.5rem;
        display: grid;
        grid-template-columns: 1fr 13rem;
        gap: 2rem;
      }
      .rp-customer-row {
        display: flex;
        align-items: flex-start;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .rp-field {
        display: grid;
        gap: 0.35rem;
        color: #6b7280;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .rp-field input,
      .rp-field select,
      .rp-find input,
      .rp-table-filter input {
        min-height: 2.35rem;
        border: 1px solid #cfd8df;
        border-radius: 3px;
        background: #fff;
        padding: 0 0.65rem;
        color: #111827;
        font: inherit;
      }
      .rp-field input:focus,
      .rp-field select:focus,
      .rp-find input:focus,
      .rp-table-filter input:focus {
        outline: none;
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .rp-customer-field {
        width: 22rem;
        max-width: 100%;
      }
      .rp-select2 {
        position: relative;
      }
      .rp-select2-control {
        width: 100%;
        min-height: 2.35rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        border: 1px solid #cfd8df;
        border-radius: 3px;
        background: #fff;
        color: #111827;
        padding: 0 0.65rem;
        font: inherit;
        cursor: pointer;
        text-align: left;
      }
      .rp-select2-control:focus,
      .rp-select2-open .rp-select2-control {
        outline: none;
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .rp-placeholder {
        color: #9ca3af;
      }
      .rp-select2-menu {
        position: absolute;
        top: calc(100% + 0.25rem);
        left: 0;
        right: 0;
        z-index: 40;
        max-height: 22rem;
        overflow: auto;
        border: 1px solid #cfd8df;
        border-radius: 4px;
        background: #fff;
        box-shadow: 0 16px 36px rgba(15, 23, 42, 0.16);
      }
      .rp-select2-search {
        position: sticky;
        top: 0;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.55rem;
        border-bottom: 1px solid #e5e7eb;
        background: #fff;
        color: #94a3b8;
      }
      .rp-select2-search input {
        width: 100%;
        min-height: 2.2rem;
        border: 1px solid #cfd8df;
        border-radius: 3px;
        padding: 0 0.6rem;
        font: inherit;
      }
      .rp-select2-search input:focus {
        outline: none;
        border-color: #2ca01c;
        box-shadow: 0 0 0 1px #2ca01c;
      }
      .rp-select2-option {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.8rem;
        padding: 0.7rem 0.8rem;
        border: 0;
        border-bottom: 1px solid #edf1f4;
        background: #fff;
        color: #1f2937;
        cursor: pointer;
        text-align: left;
      }
      .rp-select2-option:hover,
      .rp-select2-selected {
        background: #eaf6ee;
      }
      .rp-select2-option strong {
        display: block;
        font-size: 0.9rem;
        color: #111827;
      }
      .rp-select2-option small {
        display: block;
        margin-top: 0.12rem;
        color: #6b7280;
        font-size: 0.74rem;
      }
      .rp-select2-option em {
        flex: 0 0 auto;
        border-radius: 999px;
        background: #eef6f2;
        color: #4f6f66;
        padding: 0.22rem 0.5rem;
        font-style: normal;
        font-size: 0.72rem;
        font-weight: 800;
      }
      .rp-select2-empty {
        padding: 1rem;
        color: #6b7280;
        text-align: center;
      }
      .rp-find,
      .rp-table-filter {
        display: flex;
        align-items: flex-end;
        gap: 0.35rem;
      }
      .rp-find {
        padding-top: 1.35rem;
      }
      .rp-find button,
      .rp-table-filter button {
        min-height: 2.35rem;
        border: 1px solid #2ca01c;
        border-radius: 3px;
        background: #fff;
        color: #108000;
        padding: 0 1.05rem;
        font-weight: 800;
        cursor: pointer;
      }
      .rp-online {
        padding-top: 1.35rem;
        display: grid;
        gap: 0.2rem;
        color: #4b5563;
      }
      .rp-online strong {
        color: #1f2937;
      }
      .rp-online span {
        color: #168039;
        font-weight: 700;
      }
      .rp-online small {
        color: #6b7280;
      }
      .rp-amount-card {
        text-align: right;
        padding: 0.9rem 1rem;
      }
      .rp-amount-card span {
        display: block;
        color: #4b5563;
        font-size: 0.78rem;
        font-weight: 800;
        text-transform: uppercase;
      }
      .rp-amount-card strong {
        display: block;
        margin-top: 0.25rem;
        font-size: 2.55rem;
        line-height: 1;
        color: #202124;
      }
      .rp-amount-card small {
        display: block;
        margin-top: 1rem;
        font-weight: 800;
        color: #33383d;
      }
      .rp-amount-card em {
        display: block;
        margin-top: 0.25rem;
        color: #6b7280;
        font-style: normal;
      }
      .rp-amount-breakdown {
        margin-top: 1rem;
        display: grid;
        gap: 0.35rem;
        padding-top: 0.85rem;
        border-top: 1px solid #dfe4e8;
      }
      .rp-amount-breakdown div {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        color: #6b7280;
      }
      .rp-amount-breakdown div > span {
        text-transform: none;
        font-size: 0.76rem;
      }
      .rp-amount-breakdown div > strong {
        font-size: 0.85rem;
        color: #111827;
      }
      .rp-amount-breakdown .rp-warn > strong {
        color: #b45309;
      }
      .rp-meta {
        display: grid;
        grid-template-columns: 13rem 15rem 15rem 15rem 1fr;
        gap: 1rem;
        align-items: end;
        margin-bottom: 1.6rem;
      }
      .rp-amount-input {
        margin-left: auto;
        width: 15rem;
        text-align: right;
      }
      .rp-amount-input input,
      .rp-payment-cell {
        text-align: right;
      }
      .rp-field-hint {
        color: #b45309;
        font-size: 0.72rem;
        line-height: 1.25;
      }
      .rp-table-panel {
        background: #fff;
        margin: 0 -1.4rem;
        padding: 1.2rem 1.4rem 5rem;
        border-top: 1px solid #e5e7eb;
      }
      .rp-section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.8rem;
      }
      .rp-section-head h2 {
        margin: 0;
        font-size: 1.35rem;
        color: #202124;
      }
      .rp-section-head p {
        margin: 0.25rem 0 0;
        color: #6b7280;
        font-size: 0.86rem;
      }
      .rp-settings {
        border: 0;
        background: transparent;
        cursor: pointer;
        color: #5f6368;
      }
      .rp-table-filter {
        margin-bottom: 1rem;
        align-items: center;
      }
      .rp-table-filter span {
        margin-left: 0.8rem;
        color: #6b7280;
      }
      .rp-table {
        border-bottom: 1px solid #dfe4e8;
        overflow-x: auto;
      }
      .rp-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        min-height: 9rem;
        color: #64748b;
      }
      .rp-spinner {
        width: 1.15rem;
        height: 1.15rem;
        border: 2px solid #d7dee5;
        border-top-color: #2ca01c;
        border-radius: 50%;
        animation: rp-spin 0.8s linear infinite;
      }
      @keyframes rp-spin {
        to {
          transform: rotate(360deg);
        }
      }
      .rp-table-head,
      .rp-table-row {
        min-width: 62rem;
        display: grid;
        grid-template-columns: 3rem 1.4fr 1fr 1.1fr 1.1fr 1.1fr;
        align-items: center;
      }
      .rp-table-head {
        height: 3rem;
        color: #3f4549;
        font-size: 0.78rem;
        font-weight: 800;
        text-transform: uppercase;
        border-bottom: 1px solid #dfe4e8;
      }
      .rp-table-row {
        min-height: 3.8rem;
        border-bottom: 1px solid #e5e7eb;
        color: #1f2937;
      }
      .rp-table-row > div,
      .rp-table-head > div {
        padding: 0 0.7rem;
      }
      .rp-num {
        text-align: right;
      }
      .rp-invoice-link {
        border: 0;
        background: transparent;
        color: #0f6c81;
        font-size: 0.95rem;
        font-weight: 800;
        cursor: pointer;
        padding: 0;
      }
      .rp-table-row span {
        display: block;
        margin-top: 0.15rem;
        color: #6b7280;
        font-size: 0.78rem;
      }
      .rp-payment-cell {
        width: 100%;
        min-height: 2.2rem;
        border: 1px solid #cfd8df;
        border-radius: 3px;
        padding: 0 0.55rem;
      }
      .rp-empty {
        min-width: 62rem;
        padding: 2rem;
        color: #6b7280;
        text-align: center;
      }
      .rp-footer {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        gap: 1rem;
        min-height: 4.35rem;
        padding: 0 1.4rem;
        background: #fff;
        border-top: 1px solid #e5e7eb;
        box-shadow: 0 -3px 12px rgba(15, 23, 42, 0.08);
      }
      .rp-footer-spacer {
        flex: 1;
      }
      .rp-plain {
        border: 0;
        background: transparent;
        color: #168039;
        font-weight: 800;
        cursor: pointer;
      }
      .rp-plain:hover {
        color: #0f6a25;
        text-decoration: underline;
      }
      .rp-secondary,
      .rp-primary {
        min-height: 2.35rem;
        border-radius: 4px;
        padding: 0 1.35rem;
        font-weight: 800;
        cursor: pointer;
      }
      .rp-secondary {
        border: 1px solid #2ca01c;
        background: #fff;
        color: #168039;
      }
      .rp-primary {
        border: 0;
        background: #2ca01c;
        color: #fff;
      }
      .rp-secondary:hover:not(:disabled) {
        background: #f0fdf4;
      }
      .rp-primary:hover:not(:disabled) {
        background: #248a17;
      }
      .rp-primary:disabled,
      .rp-secondary:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      @media (max-width: 900px) {
        .rp-hero,
        .rp-meta {
          grid-template-columns: 1fr;
        }
        .rp-amount-card,
        .rp-amount-input {
          text-align: left;
          margin-left: 0;
          width: 100%;
        }
        .rp-footer {
          flex-wrap: wrap;
          padding: 0.75rem 1rem;
          position: sticky;
        }
      }
    `,
  ],
})
export class ReceivePaymentPageComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  customers = signal<any[]>([]);
  selectedCustomerId = signal<number | null>(null);
  customer = signal<any | null>(null);
  customerPickerOpen = signal(false);
  customerSearch = signal('');
  lines = signal<PaymentLine[]>([]);
  amountReceivedValue = signal(0);
  invoiceQuery = signal('');
  paymentDate = signal(this.today());
  paymentMethod = signal('CASH');
  referenceNo = signal('');
  depositTo = signal('UNDEPOSITED_FUNDS');
  saving = signal(false);
  loadingCustomers = signal(false);
  loadingCustomer = signal(false);

  receivableCustomers = computed(() => this.customers());
  filteredCustomers = computed(() => {
    const query = this.customerSearch().trim().toLowerCase();
    const customers = this.receivableCustomers();
    if (!query) return customers.slice(0, 80);
    return customers
      .filter(customer =>
        [this.customerName(customer), customer?.code, customer?.phone, customer?.email].some(
          value =>
            String(value || '')
              .toLowerCase()
              .includes(query)
        )
      )
      .slice(0, 80);
  });
  customerSearchLabel = computed(() => {
    const selected = this.customer();
    if (selected) return this.customerName(selected);
    const id = this.selectedCustomerId();
    const fromList = this.customers().find(customer => Number(customer?.id) === Number(id));
    return fromList ? this.customerName(fromList) : 'Select customer';
  });
  customerBalance = computed(() => Math.max(0, Number(this.customer()?.creditBalance || 0)));
  amountReceived = computed(() => Number(this.amountReceivedValue() || 0));
  allocatedAmount = computed(() =>
    this.lines().reduce((sum, line) => sum + Number(line.payment || 0), 0)
  );
  unappliedAmount = computed(() => Math.max(0, this.amountReceived() - this.allocatedAmount()));
  canSave = computed(
    () => !this.saving() && !!this.selectedCustomerId() && this.amountReceived() > 0
  );
  filteredLines = computed(() => {
    const query = this.invoiceQuery().trim().toLowerCase();
    if (!query) return this.lines();
    return this.lines().filter(line => this.invoiceNumber(line.sale).toLowerCase().includes(query));
  });
  allVisibleSelected = computed(() => {
    const rows = this.filteredLines();
    return rows.length > 0 && rows.every(line => line.selected);
  });

  ngOnInit() {
    this.loadCustomers();
  }

  loadCustomers() {
    this.loadingCustomers.set(true);
    this.api.get<any[]>('/api/customers').subscribe({
      next: customers => {
        this.customers.set(customers || []);
        const customerId = Number(this.route.snapshot.queryParamMap.get('customerId') || 0);
        if (customerId > 0) {
          this.selectCustomer(customerId);
        }
      },
      error: err => this.toast.error(err.error?.message || 'Failed to load customers'),
      complete: () => this.loadingCustomers.set(false),
    });
  }

  selectCustomer(value: any) {
    const id = Number(value || 0);
    this.selectedCustomerId.set(id || null);
    this.customer.set(null);
    const selected = this.customers().find(customer => Number(customer?.id) === id);
    this.customerSearch.set(selected ? this.customerName(selected) : '');
    this.lines.set([]);
    this.amountReceivedValue.set(0);
    if (!id) return;
    this.loadingCustomer.set(true);
    this.api.get<any>(`/api/customers/${id}`).subscribe({
      next: customer => this.customer.set(customer),
      error: err => this.toast.error(err.error?.message || 'Failed to load customer'),
    });
    this.api.get<any[]>(`/api/customers/${id}/history`).subscribe({
      next: history => {
        const saleId = Number(this.route.snapshot.queryParamMap.get('saleId') || 0);
        const rows = (history || [])
          .filter(sale => this.isOpenInvoice(sale))
          .map(sale => ({
            sale,
            selected: saleId > 0 && Number(sale.saleId || sale.id) === saleId,
            payment:
              saleId > 0 && Number(sale.saleId || sale.id) === saleId ? this.saleBalance(sale) : 0,
          }));
        this.lines.set(rows);
      },
      error: () => this.lines.set([]),
      complete: () => this.loadingCustomer.set(false),
    });
  }

  toggleCustomerPicker() {
    this.customerPickerOpen.update(open => !open);
    if (!this.customerPickerOpen()) return;
    const selected = this.customer();
    this.customerSearch.set(selected ? '' : this.customerSearch());
    setTimeout(() => document.querySelector<HTMLInputElement>('.rp-select2-search input')?.focus());
  }

  selectCustomerFromPicker(customer: any) {
    this.customerPickerOpen.set(false);
    this.customerSearch.set(this.customerName(customer));
    this.selectCustomer(customer?.id);
  }

  trackByCustomerId(index: number, customer: any) {
    return customer?.id || index;
  }

  customerCreditBalance(customer: any): number {
    return Math.max(0, Number(customer?.creditBalance || customer?.currentBalance || 0));
  }

  setAmountReceived(value: any) {
    let remaining = Math.max(0, Number(value || 0));
    this.amountReceivedValue.set(remaining);
    this.lines.set(
      this.lines().map(line => {
        const payment = Math.min(this.saleBalance(line.sale), remaining);
        remaining -= payment;
        return { ...line, selected: payment > 0, payment };
      })
    );
  }

  toggleLine(line: PaymentLine, selected: boolean) {
    const balance = this.saleBalance(line.sale);
    this.lines.set(
      this.lines().map(row =>
        row === line ? { ...row, selected, payment: selected ? balance : 0 } : row
      )
    );
    this.syncAmountFromLines();
  }

  toggleAll(selected: boolean) {
    const visible = new Set(this.filteredLines());
    this.lines.set(
      this.lines().map(line =>
        visible.has(line)
          ? { ...line, selected, payment: selected ? this.saleBalance(line.sale) : 0 }
          : line
      )
    );
    this.syncAmountFromLines();
  }

  updateLinePayment(line: PaymentLine, value: any) {
    const amount = Math.min(Math.max(0, Number(value || 0)), this.saleBalance(line.sale));
    this.lines.set(
      this.lines().map(row =>
        row === line ? { ...row, selected: amount > 0, payment: amount } : row
      )
    );
    this.syncAmountFromLines();
  }

  saveAndClose() {
    this.save(true);
  }

  saveAndNew() {
    this.save(false, true);
  }

  save(closeAfter = false, clearAfter = false) {
    const customerId = this.selectedCustomerId();
    const amount = this.amountReceived();
    if (!customerId) {
      this.toast.error('Select a customer');
      return;
    }
    if (amount <= 0) {
      this.toast.error('Enter amount received');
      return;
    }
    const selected = this.lines().filter(line => line.selected && Number(line.payment || 0) > 0);
    if (!selected.length) {
      this.toast.error('Choose at least one invoice to receive payment against');
      return;
    }
    const allocated = this.allocatedAmount();
    if (Math.abs(amount - allocated) > 0.009) {
      this.toast.error('Amount received must match selected invoice payments');
      return;
    }
    this.saving.set(true);
    const notes = this.referenceNo().trim()
      ? `Receive payment ${this.referenceNo().trim()} · ${this.paymentDate()} · ${this.depositTo()}`
      : `Receive payment · ${this.paymentDate()} · ${this.depositTo()}`;
    this.api
      .post(`/api/customers/${customerId}/repayments`, {
        amount,
        paymentMethod: this.paymentMethod(),
        notes,
        allocations: selected.map(line => ({
          targetType: 'SALE',
          saleId: Number(line.sale.saleId || line.sale.id),
          allocatedAmount: Number(line.payment || 0),
        })),
      })
      .subscribe({
        next: () => {
          this.toast.success('Payment received');
          if (closeAfter) {
            this.router.navigate(['/sales-payments']);
          } else if (clearAfter) {
            this.clearForm();
          } else {
            this.selectCustomer(customerId);
          }
        },
        error: err => this.toast.error(err.error?.message || 'Failed to receive payment'),
        complete: () => this.saving.set(false),
      });
  }

  clear() {
    this.invoiceQuery.set('');
    this.referenceNo.set('');
    this.lines.set(this.lines().map(line => ({ ...line, selected: false, payment: 0 })));
    this.amountReceivedValue.set(0);
  }

  private clearForm() {
    this.selectedCustomerId.set(null);
    this.customer.set(null);
    this.lines.set([]);
    this.customerSearch.set('');
    this.customerPickerOpen.set(false);
    this.clear();
  }

  private syncAmountFromLines() {
    this.amountReceivedValue.set(
      this.lines().reduce((sum, line) => sum + Number(line.payment || 0), 0)
    );
  }

  cancel() {
    this.router.navigate(['/sales-payments']);
  }

  print() {
    window.print();
  }

  showFeedback() {
    this.toast.info('Feedback is noted from this screen.');
  }

  showHelp() {
    this.toast.info('Select a customer, enter the amount received, choose invoices, then save.');
  }

  showTableSettings() {
    this.toast.info('Outstanding transaction columns are fixed for receive payment.');
  }

  applyInvoiceFilter() {
    const count = this.filteredLines().length;
    this.toast.info(`${count} transaction${count === 1 ? '' : 's'} matched.`);
  }

  openInvoice(sale: any) {
    this.router.navigate(['/invoice', Number(sale.saleId || sale.id)]);
  }

  customerName(customer: any): string {
    return (
      customer?.displayName ||
      customer?.nameEn ||
      customer?.nameKm ||
      customer?.code ||
      `Customer #${customer?.id}`
    );
  }

  invoiceNumber(sale: any): string {
    return String(sale?.invoiceNumber || sale?.saleNumber || sale?.saleId || sale?.id || '');
  }

  saleBalance(sale: any): number {
    const explicit = Number(sale?.outstandingAmount);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    return Math.max(0, Number(sale?.grandTotal || 0) - Number(sale?.paidAmount || 0));
  }

  dueDate(sale: any): string {
    const created = sale?.dueDate || sale?.createdAt;
    if (!created) return '—';
    const date = new Date(created);
    if (Number.isNaN(date.getTime())) return String(created).slice(0, 10);
    return `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
  }

  formatMoney(value: any): string {
    return `៛ ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  }

  private isOpenInvoice(sale: any): boolean {
    const status = String(sale?.status || '').toUpperCase();
    return (
      this.saleBalance(sale) > 0 &&
      !['VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'HOLD'].includes(status)
    );
  }

  private today(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
