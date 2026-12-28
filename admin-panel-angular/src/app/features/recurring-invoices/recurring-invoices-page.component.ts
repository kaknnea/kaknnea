import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyService } from '../../core/services/currency.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { RecurringTemplate } from './recurring-invoice.types';

@Component({
  selector: 'app-recurring-invoices-page',
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="pos-page animate-slideUp">
      <div class="ri-header">
        <div>
          <div class="ri-eyebrow">{{ t('recurring_invoices.title') }}</div>
          <h1>{{ t('recurring_invoices.heading') }}</h1>
        </div>
        <div class="ri-actions">
          <button type="button" class="ri-btn-primary" (click)="openCreateDialog()">
            <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('recurring_invoices.new_template') }}
          </button>
          <button
            type="button"
            class="ri-btn-secondary"
            (click)="generateNow()"
            [disabled]="generating()"
          >
            <app-icon name="sync_alt" size="1rem" ariaHidden="true"></app-icon>
            {{
              generating()
                ? t('recurring_invoices.generating')
                : t('recurring_invoices.generate_now')
            }}
          </button>
        </div>
      </div>

      <!-- Stats -->
      <div class="ri-stats">
        <div class="ri-stat">
          <strong>{{ templates().length }}</strong>
          <span>{{ t('recurring_invoices.active_templates') }}</span>
        </div>
        <div class="ri-stat">
          <strong>{{ totalMonthly() | number: '1.0-0' }}</strong>
          <span>{{ t('recurring_invoices.monthly_total') }}</span>
        </div>
        <div class="ri-stat">
          <strong>{{ totalGenerated() }}</strong>
          <span>{{ t('recurring_invoices.total_generated') }}</span>
        </div>
      </div>

      <!-- Template list -->
      <div class="ri-list">
        @if (!templates().length) {
          <div class="ri-empty">
            <app-icon name="sync_alt" size="2rem" ariaHidden="true"></app-icon>
            <h3>{{ t('recurring_invoices.no_templates') }}</h3>
            <p>{{ t('recurring_invoices.no_templates_desc') }}</p>
            <button class="ri-btn-primary" (click)="openCreateDialog()">
              {{ t('recurring_invoices.create_first') }}
            </button>
          </div>
        }

        @for (tpl of templates(); track tpl) {
          <div class="ri-card" [class.ri-card-inactive]="!tpl.active">
            <div class="ri-card-head">
              <div class="ri-card-title">
                <strong>{{ tpl.name }}</strong>
                <span
                  class="ri-badge"
                  [ngClass]="tpl.active ? 'ri-badge-active' : 'ri-badge-inactive'"
                >
                  {{
                    tpl.active ? t('recurring_invoices.active') : t('recurring_invoices.inactive')
                  }}
                </span>
                <span class="ri-frequency">{{ frequencyLabel(tpl) }}</span>
              </div>
              <div class="ri-card-actions">
                <button class="ri-icon-btn" (click)="editTemplate(tpl)" title="Edit">
                  <app-icon name="edit" size="1rem" ariaHidden="true"></app-icon>
                </button>
                <button
                  class="ri-icon-btn ri-icon-btn-danger"
                  (click)="deleteTemplate(tpl)"
                  title="Delete"
                >
                  <app-icon name="delete" size="1rem" ariaHidden="true"></app-icon>
                </button>
              </div>
            </div>
            <div class="ri-card-body">
              <div class="ri-detail">
                <span class="ri-label">{{ t('recurring_invoices.customer') }}</span>
                <span class="ri-value">{{ tpl.customerName || '—' }}</span>
              </div>
              <div class="ri-detail">
                <span class="ri-label">{{ t('recurring_invoices.next_run') }}</span>
                <span class="ri-value">{{ tpl.nextRunDate }}</span>
              </div>
              <div class="ri-detail">
                <span class="ri-label">{{ t('recurring_invoices.occurrences') }}</span>
                <span class="ri-value"
                  >{{ tpl.occurrencesCount }} / {{ tpl.maxOccurrences || '∞' }}</span
                >
              </div>
              <div class="ri-detail">
                <span class="ri-label">{{ t('recurring_invoices.amount') }}</span>
                <span class="ri-value"
                  >{{ currencySymbol() }} {{ lineTotal(tpl) | number: '1.2-2' }}</span
                >
              </div>
              @if (tpl.lastInvoiceId) {
                <div class="ri-detail">
                  <span class="ri-label">{{ t('recurring_invoices.last_generated') }}</span>
                  <a class="ri-link" [routerLink]="['/invoice', tpl.lastInvoiceId]">
                    {{ tpl.lastInvoiceNumber || '#' + tpl.lastInvoiceId }}
                  </a>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>

    <!-- Create/Edit Modal -->
    @if (showDialog()) {
      <div class="ri-modal-overlay" (click)="closeDialog()">
        <div class="ri-modal" (click)="$event.stopPropagation()">
          <div class="ri-modal-head">
            <h2>
              {{
                editingTemplate()
                  ? t('recurring_invoices.edit_template')
                  : t('recurring_invoices.new_template')
              }}
            </h2>
            <button class="ri-close-btn" (click)="closeDialog()">×</button>
          </div>
          <form (ngSubmit)="saveTemplate()" class="ri-form">
            <div class="ri-form-grid">
              <div class="ri-field">
                <label>{{ t('recurring_invoices.template_name') }} *</label>
                <input
                  class="ri-input"
                  [(ngModel)]="formData.name"
                  name="name"
                  required
                  placeholder="e.g. Monthly Rent Invoice"
                />
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.customer') }}</label>
                <select class="ri-input" [(ngModel)]="formData.customerId" name="customerId">
                  <option [ngValue]="null">{{ t('recurring_invoices.select_customer') }}</option>
                  @for (c of customers(); track c) {
                    <option [ngValue]="c.id">{{ c.displayName || c.nameEn || '#' + c.id }}</option>
                  }
                </select>
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.frequency') }} *</label>
                <select class="ri-input" [(ngModel)]="formData.frequency" name="frequency" required>
                  <option value="DAILY">{{ t('recurring_invoices.daily') }}</option>
                  <option value="WEEKLY">{{ t('recurring_invoices.weekly') }}</option>
                  <option value="MONTHLY">{{ t('recurring_invoices.monthly') }}</option>
                  <option value="YEARLY">{{ t('recurring_invoices.yearly') }}</option>
                </select>
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.every') }}</label>
                <input
                  class="ri-input"
                  type="number"
                  min="1"
                  [(ngModel)]="formData.intervalCount"
                  name="intervalCount"
                />
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.next_date') }} *</label>
                <input
                  class="ri-input"
                  type="date"
                  [(ngModel)]="formData.nextRunDate"
                  name="nextRunDate"
                  required
                />
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.max_occurrences') }}</label>
                <input
                  class="ri-input"
                  type="number"
                  min="0"
                  [(ngModel)]="formData.maxOccurrences"
                  name="maxOccurrences"
                  placeholder="0 = unlimited"
                />
              </div>
              <div class="ri-field">
                <label>{{ t('recurring_invoices.payment_terms') }}</label>
                <select class="ri-input" [(ngModel)]="formData.paymentTerms" name="paymentTerms">
                  <option value="CASH">{{ t('sales_orders.terms_cash') }}</option>
                  <option value="CREDIT">{{ t('sales_orders.terms_credit') }}</option>
                  <option value="NET 7">Net 7</option>
                  <option value="NET 30">Net 30</option>
                </select>
              </div>
              <div class="ri-field">
                <label>{{ t('sales_orders.table.due_date') }}</label>
                <input class="ri-input" type="date" [(ngModel)]="formData.endDate" name="endDate" />
              </div>
            </div>
            <h3 class="ri-section-title">{{ t('recurring_invoices.line_items') }}</h3>
            <div class="ri-lines">
              @for (line of formData.lines; track line; let i = $index) {
                <div class="ri-line-row">
                  <select
                    class="ri-input ri-line-product"
                    [(ngModel)]="line.productId"
                    [name]="'prod' + i"
                    (ngModelChange)="onProductSelect(i, $event)"
                  >
                    <option [ngValue]="null">{{ t('recurring_invoices.select_product') }}</option>
                    @for (p of products(); track p) {
                      <option [ngValue]="p.id">{{ p.nameKm || p.nameEn }}</option>
                    }
                  </select>
                  <input
                    class="ri-input ri-line-qty"
                    type="number"
                    min="1"
                    step="1"
                    [(ngModel)]="line.quantity"
                    [name]="'qty' + i"
                  />
                  <input
                    class="ri-input ri-line-price"
                    type="number"
                    min="0"
                    step="100"
                    [(ngModel)]="line.unitPrice"
                    [name]="'price' + i"
                  />
                  @if (formData.lines.length > 1) {
                    <button type="button" class="ri-remove-line" (click)="removeLine(i)">×</button>
                  }
                </div>
              }
              <button type="button" class="ri-add-line" (click)="addLine()">
                + {{ t('recurring_invoices.add_item') }}
              </button>
            </div>
            <div class="ri-form-actions">
              <button type="button" class="ri-btn-cancel" (click)="closeDialog()">
                {{ t('common.cancel') }}
              </button>
              <button type="submit" class="ri-btn-primary" [disabled]="saving()">
                {{
                  saving()
                    ? t('recurring_invoices.saving')
                    : editingTemplate()
                      ? t('common.save')
                      : t('recurring_invoices.create')
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .pos-page {
        padding: 1.25rem clamp(1rem, 2vw, 2rem) 4rem;
        max-width: 1200px;
        margin: 0 auto;
      }
      .ri-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1.25rem;
      }
      .ri-eyebrow {
        color: #4b5563;
        font-size: 0.75rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .ri-header h1 {
        margin: 0.2rem 0 0;
        font-size: 1.5rem;
        font-weight: 800;
        color: #111827;
      }
      .ri-actions {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      .ri-btn-primary,
      .ri-btn-secondary {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        min-height: 2.35rem;
        padding: 0.45rem 1.05rem;
        border-radius: 0.25rem;
        font-size: 0.9rem;
        font-weight: 800;
        white-space: nowrap;
        cursor: pointer;
        border: 0;
      }
      .ri-btn-primary {
        background: #2ca01c;
        color: #fff;
      }
      .ri-btn-primary:hover {
        background: #238315;
      }
      .ri-btn-primary:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ri-btn-secondary {
        background: #fff;
        color: #374151;
        border: 1px solid #b8c4ce;
      }
      .ri-btn-secondary:hover {
        background: #f4f6f8;
      }
      .ri-btn-secondary:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ri-btn-cancel {
        min-height: 2.35rem;
        padding: 0.45rem 1.05rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        background: #fff;
        color: #374151;
        font-size: 0.9rem;
        font-weight: 800;
        cursor: pointer;
      }

      .ri-stats {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 1rem;
        margin-bottom: 1.5rem;
      }
      .ri-stat {
        background: #fff;
        border: 1px solid #dbe3ef;
        border-radius: 0.5rem;
        padding: 1rem 1.2rem;
      }
      .ri-stat strong {
        display: block;
        font-size: 1.5rem;
        font-weight: 800;
        color: #0f172a;
      }
      .ri-stat span {
        display: block;
        margin-top: 0.2rem;
        color: #64748b;
        font-size: 0.82rem;
        font-weight: 600;
      }

      .ri-list {
        display: grid;
        gap: 0.85rem;
      }
      .ri-empty {
        text-align: center;
        padding: 3rem 1rem;
        color: #64748b;
        display: grid;
        gap: 0.5rem;
        justify-items: center;
      }
      .ri-empty h3 {
        margin: 0.5rem 0 0;
        color: #334155;
      }
      .ri-empty p {
        margin: 0;
        font-size: 0.9rem;
        max-width: 24rem;
      }

      .ri-card {
        background: #fff;
        border: 1px solid #dbe3ef;
        border-radius: 0.5rem;
        padding: 1rem 1.2rem;
      }
      .ri-card-inactive {
        opacity: 0.6;
      }
      .ri-card-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 0.75rem;
      }
      .ri-card-title {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .ri-card-title strong {
        font-size: 1.05rem;
        color: #0f172a;
      }
      .ri-badge {
        padding: 0.15rem 0.5rem;
        border-radius: 999px;
        font-size: 0.68rem;
        font-weight: 700;
      }
      .ri-badge-active {
        background: #dcfce7;
        color: #15803d;
      }
      .ri-badge-inactive {
        background: #f1f5f9;
        color: #64748b;
      }
      .ri-frequency {
        color: #64748b;
        font-size: 0.85rem;
        font-weight: 600;
      }
      .ri-card-actions {
        display: flex;
        gap: 0.25rem;
      }
      .ri-icon-btn {
        width: 2rem;
        height: 2rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid transparent;
        border-radius: 0.25rem;
        background: transparent;
        color: #64748b;
        cursor: pointer;
      }
      .ri-icon-btn:hover {
        background: #f1f5f9;
        border-color: #dbe3ef;
      }
      .ri-icon-btn-danger:hover {
        background: #fef2f2;
        color: #dc2626;
        border-color: #fecaca;
      }
      .ri-card-body {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
        gap: 0.5rem;
      }
      .ri-detail {
        display: flex;
        flex-direction: column;
        gap: 0.1rem;
      }
      .ri-label {
        font-size: 0.72rem;
        font-weight: 700;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .ri-value {
        font-size: 0.92rem;
        color: #334155;
        font-weight: 600;
      }
      .ri-link {
        color: #2563eb;
        text-decoration: none;
        font-weight: 700;
      }
      .ri-link:hover {
        text-decoration: underline;
      }

      /* Modal */
      .ri-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 80;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(15, 23, 42, 0.36);
        backdrop-filter: blur(4px);
        padding: 1rem;
      }
      .ri-modal {
        width: min(100%, 48rem);
        max-height: 90vh;
        overflow-y: auto;
        background: #fff;
        border-radius: 0.75rem;
        box-shadow: 0 28px 80px rgba(15, 23, 42, 0.22);
        padding: 1.5rem;
      }
      .ri-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.25rem;
      }
      .ri-modal-head h2 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 800;
        color: #0f172a;
      }
      .ri-close-btn {
        width: 2rem;
        height: 2rem;
        border: 0;
        background: transparent;
        font-size: 1.5rem;
        color: #64748b;
        cursor: pointer;
      }
      .ri-form {
        display: grid;
        gap: 1rem;
      }
      .ri-form-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.85rem;
      }
      .ri-field {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      .ri-field label {
        font-size: 0.85rem;
        font-weight: 700;
        color: #374151;
      }
      .ri-input {
        min-height: 2.35rem;
        padding: 0.45rem 0.7rem;
        border: 1px solid #b8c4ce;
        border-radius: 0.25rem;
        font-size: 0.9rem;
        color: #0f172a;
        background: #fff;
      }
      .ri-input:focus {
        border-color: #2ca01c;
        outline: none;
        box-shadow: 0 0 0 2px rgba(44, 160, 28, 0.15);
      }
      .ri-section-title {
        font-size: 1rem;
        font-weight: 800;
        color: #0f172a;
        margin: 0.5rem 0 0;
      }
      .ri-lines {
        display: grid;
        gap: 0.5rem;
      }
      .ri-line-row {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      .ri-line-product {
        flex: 1;
      }
      .ri-line-qty {
        width: 5rem;
      }
      .ri-line-price {
        width: 7rem;
      }
      .ri-remove-line {
        width: 2rem;
        height: 2rem;
        border: 0;
        background: transparent;
        color: #dc2626;
        font-size: 1.2rem;
        cursor: pointer;
      }
      .ri-add-line {
        min-height: 2.15rem;
        border: 1px dashed #b8c4ce;
        border-radius: 0.25rem;
        background: transparent;
        color: #2563eb;
        font-weight: 700;
        cursor: pointer;
      }
      .ri-add-line:hover {
        background: #f8fafc;
        border-color: #2563eb;
      }
      .ri-form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
        margin-top: 0.5rem;
        padding-top: 1rem;
        border-top: 1px solid #e2e8f0;
      }

      @media (max-width: 768px) {
        .ri-form-grid {
          grid-template-columns: 1fr;
        }
        .ri-stats {
          grid-template-columns: 1fr;
        }
        .ri-card-body {
          grid-template-columns: 1fr 1fr;
        }
      }
    `,
  ],
})
export class RecurringInvoicesPageComponent implements OnInit {
  private api = inject(ApiService);
  private i18n = inject(I18nService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private currency = inject(CurrencyService);
  readonly currencySymbol = this.currency.symbol;

  templates = signal<RecurringTemplate[]>([]);
  customers = signal<any[]>([]);
  products = signal<any[]>([]);
  showDialog = signal(false);
  editingTemplate = signal<RecurringTemplate | null>(null);
  saving = signal(false);
  generating = signal(false);

  totalMonthly = computed(() => {
    return this.templates().reduce((sum, t) => sum + this.lineTotal(t), 0);
  });

  totalGenerated = computed(() => {
    return this.templates().reduce((s, t) => s + t.occurrencesCount, 0);
  });

  formData: any = this.emptyForm();

  ngOnInit() {
    this.currency.load();
    this.loadData();

    // Check for prefill data from "Make Recurring" button on sales order form
    this.route.queryParams.subscribe(params => {
      if (params['prefill']) {
        try {
          const data = JSON.parse(params['prefill']);
          this.formData = {
            ...this.emptyForm(),
            customerId: data.customerId || null,
            displayName: data.displayName || '',
            paymentTerms: data.paymentTerms || 'CASH',
            deliveryCharge: data.deliveryCharge || 0,
            otherCharge: data.otherCharge || 0,
            depositAmount: data.depositAmount || 0,
            note: data.note || '',
            invoiceDiscount: data.invoiceDiscount || 0,
            taxRate: data.taxRate || 0,
            deliveryRecipientName: data.deliveryRecipientName || '',
            deliveryPhone: data.deliveryPhone || '',
            deliveryAddress: data.deliveryAddress || '',
            name: `Recurring ${data.displayName || 'Invoice'}`,
            lines: data.lines?.length
              ? data.lines.map((l: any) => ({
                  productId: l.productId,
                  quantity: l.quantity || 1,
                  unitPrice: l.unitPrice || 0,
                  lineDiscount: l.lineDiscount || 0,
                  note: l.note || '',
                }))
              : [{ productId: null, quantity: 1, unitPrice: 0, lineDiscount: 0, note: '' }],
          };
          // Auto-open the create dialog with pre-filled data
          setTimeout(() => this.showDialog.set(true), 300);
        } catch (e) {
          console.warn('Invalid prefill data for recurring invoice');
        }
      }
    });
  }

  loadData() {
    this.api.get<any[]>('/api/recurring-invoices').subscribe({
      next: res => this.templates.set(res || []),
      error: () => this.templates.set([]),
    });
    this.api.get<any>('/api/customers?size=200').subscribe({
      next: res => this.customers.set(res?.content || res || []),
    });
    this.api.get<any>('/api/products?size=200&active=true&sellable=true').subscribe({
      next: res => this.products.set(res?.content || res || []),
    });
  }

  openCreateDialog() {
    this.editingTemplate.set(null);
    this.formData = this.emptyForm();
    this.showDialog.set(true);
  }

  editTemplate(tpl: RecurringTemplate) {
    this.editingTemplate.set(tpl);
    this.formData = {
      name: tpl.name,
      description: tpl.description || '',
      frequency: tpl.frequency,
      intervalCount: tpl.intervalCount,
      dayOfWeek: tpl.dayOfWeek ?? null,
      dayOfMonth: tpl.dayOfMonth ?? null,
      monthOfYear: tpl.monthOfYear ?? null,
      nextRunDate: tpl.nextRunDate,
      endDate: tpl.endDate || '',
      maxOccurrences: tpl.maxOccurrences ?? null,
      customerId: tpl.customerId ?? null,
      displayName: tpl.displayName || '',
      paymentTerms: tpl.paymentTerms,
      deliveryCharge: tpl.deliveryCharge,
      otherCharge: tpl.otherCharge,
      depositAmount: tpl.depositAmount,
      note: tpl.note || '',
      invoiceDiscount: tpl.invoiceDiscount,
      taxRate: tpl.taxRate,
      deliveryRecipientName: tpl.deliveryRecipientName || '',
      deliveryPhone: tpl.deliveryPhone || '',
      deliveryAddress: tpl.deliveryAddress || '',
      lines: tpl.lines.length
        ? tpl.lines.map(l => ({ ...l }))
        : [{ productId: null, quantity: 1, unitPrice: 0, lineDiscount: 0, note: '' }],
    };
    this.showDialog.set(true);
  }

  closeDialog() {
    this.showDialog.set(false);
    this.editingTemplate.set(null);
  }

  saveTemplate() {
    const data = this.formData;
    if (!data.name?.trim()) {
      this.toast.warning('Template name is required');
      return;
    }
    if (!data.nextRunDate) {
      this.toast.warning('Next run date is required');
      return;
    }
    const validLines = data.lines.filter((l: any) => l.productId && l.quantity > 0);
    if (!validLines.length) {
      this.toast.warning('At least one product line is required');
      return;
    }
    data.lines = validLines;

    this.saving.set(true);
    const request = this.editingTemplate()
      ? this.api.put<RecurringTemplate>(
          `/api/recurring-invoices/${this.editingTemplate()!.id}`,
          data
        )
      : this.api.post<RecurringTemplate>('/api/recurring-invoices', data);

    request.subscribe({
      next: () => {
        this.toast.success(this.editingTemplate() ? 'Template updated' : 'Template created');
        this.closeDialog();
        this.loadData();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to save template'),
      complete: () => this.saving.set(false),
    });
  }

  deleteTemplate(tpl: RecurringTemplate) {
    if (!confirm(`Deactivate recurring template "${tpl.name}"?`)) return;
    this.api.delete(`/api/recurring-invoices/${tpl.id}`).subscribe({
      next: () => {
        this.toast.success('Template deactivated');
        this.loadData();
      },
      error: err => this.toast.error(err?.error?.message || 'Failed to delete'),
    });
  }

  generateNow() {
    this.generating.set(true);
    this.api.post('/api/recurring-invoices/generate-now', {}).subscribe({
      next: (res: any) => {
        this.toast.success(`Generated ${res.generated} invoice(s)`);
        this.loadData();
      },
      error: err => this.toast.error(err?.error?.message || 'Generation failed'),
      complete: () => this.generating.set(false),
    });
  }

  onProductSelect(index: number, productId: number | null) {
    const product = this.products().find(p => p.id === productId);
    if (product) {
      this.formData.lines[index].unitPrice = Number(product.price || 0);
    }
  }

  addLine() {
    this.formData.lines.push({
      productId: null,
      quantity: 1,
      unitPrice: 0,
      lineDiscount: 0,
      note: '',
    });
  }

  removeLine(index: number) {
    if (this.formData.lines.length <= 1) return;
    this.formData.lines.splice(index, 1);
  }

  lineTotal(tpl: RecurringTemplate): number {
    return tpl.lines.reduce((sum, l) => sum + (l.quantity || 0) * (l.unitPrice || 0), 0);
  }

  frequencyLabel(tpl: RecurringTemplate): string {
    const interval = tpl.intervalCount > 1 ? ` ${tpl.intervalCount}` : '';
    switch (tpl.frequency) {
      case 'DAILY':
        return `Every${interval} day(s)`;
      case 'WEEKLY':
        return `Every${interval} week(s)`;
      case 'MONTHLY':
        return `Every${interval} month(s)`;
      case 'YEARLY':
        return `Every${interval} year(s)`;
      default:
        return tpl.frequency;
    }
  }

  private emptyForm() {
    return {
      name: '',
      description: '',
      frequency: 'MONTHLY' as const,
      intervalCount: 1,
      dayOfWeek: null as number | null,
      dayOfMonth: null as number | null,
      monthOfYear: null as number | null,
      nextRunDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      maxOccurrences: null as number | null,
      customerId: null as number | null,
      displayName: '',
      paymentTerms: 'CASH',
      deliveryCharge: 0,
      otherCharge: 0,
      depositAmount: 0,
      note: '',
      invoiceDiscount: 0,
      taxRate: 0,
      deliveryRecipientName: '',
      deliveryPhone: '',
      deliveryAddress: '',
      lines: [{ productId: null, quantity: 1, unitPrice: 0, lineDiscount: 0, note: '' }],
    };
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
