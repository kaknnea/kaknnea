import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type NoteFilter = 'ALL' | 'DRAFT' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
type SaleStatus = 'DRAFT' | 'HOLD' | 'PAID' | 'CREDIT' | 'VOID' | 'REFUNDED' | 'CANCELLED' | string;
type DeliveryStatus = 'DRAFT' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED' | string;

interface SaleLineSummary {
  id: number;
  productId: number;
  productNameEn: string;
  quantity: number;
}

interface FulfillmentSale {
  id: number;
  invoiceNumber?: string | null;
  saleNumber?: string | null;
  status: SaleStatus;
  customerId?: number | null;
  customerName?: string | null;
  orderDate?: string | null;
  deliveryDate?: string | null;
  createdAt?: string | null;
  lines: SaleLineSummary[];
}

interface DeliveryNoteLine {
  id?: number;
  saleLineId: number;
  productId?: number | null;
  productNameEn: string;
  quantity: number;
}

interface DeliveryNote {
  id: number;
  noteNumber: string;
  saleId: number;
  saleNumber?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  status: DeliveryStatus;
  deliveryDate: string;
  contactName?: string | null;
  contactPhone?: string | null;
  deliveryAddress?: string | null;
  notes?: string | null;
  lines: DeliveryNoteLine[];
}

interface DeliveryLineForm {
  saleLineId: number;
  productNameEn: string;
  orderedQuantity: number;
  quantity: number;
  error: string | null;
}

interface DeliveryNoteForm {
  saleId: number | null;
  deliveryDate: string;
  contactName: string;
  contactPhone: string;
  deliveryAddress: string;
  notes: string;
  lines: DeliveryLineForm[];
}

interface FormErrors {
  saleId: string | null;
  deliveryDate: string | null;
  lines: string | null;
}

@Component({
  selector: 'app-delivery-notes-page',
  imports: [NgClass, FormsModule, DecimalPipe, DatePipe, IconComponent],
  template: `
    <div class="delivery-page animate-slideUp">
      <section class="delivery-hero">
        <div>
          <div class="delivery-label">
            <app-icon name="local_shipping" size="1.1rem" ariaHidden="true"></app-icon>
            {{ t('delivery_notes.label') }}
          </div>
          <h1 class="delivery-title">{{ t('delivery_notes.title') }}</h1>
          <p class="delivery-subtitle">{{ t('delivery_notes.subtitle') }}</p>
        </div>
        <div class="delivery-hero-actions">
          <button class="pos-button" (click)="scrollToEditor()">
            <app-icon name="add" size="1rem" ariaHidden="true"></app-icon>
            {{ t('delivery_notes.create_delivery') }}
          </button>
          <button
            class="pos-secondary-button"
            (click)="exportNotes()"
            [disabled]="!filteredNotes().length"
          >
            <app-icon name="download" size="1rem" ariaHidden="true"></app-icon>
            {{ t('delivery_notes.export') }}
          </button>
          <button class="pos-secondary-button" (click)="printList()">
            <app-icon name="print" size="1rem" ariaHidden="true"></app-icon>
            {{ t('delivery_notes.print') }}
          </button>
          <button class="pos-secondary-button" (click)="loadAll()" [disabled]="isRefreshing()">
            <app-icon name="refresh" size="1rem" ariaHidden="true"></app-icon>
            {{ t('delivery_notes.refresh') }}
          </button>
        </div>
      </section>

      <section class="delivery-metrics">
        <article class="delivery-metric-card accent-queue">
          <div class="delivery-metric-label">{{ t('delivery_notes.cards.open_for_delivery') }}</div>
          <div class="delivery-metric-value">{{ eligibleSales().length }}</div>
          <div class="delivery-metric-hint">
            {{ t('delivery_notes.cards.open_for_delivery_hint') }}
          </div>
        </article>
        <article class="delivery-metric-card accent-draft">
          <div class="delivery-metric-label">{{ t('delivery_notes.cards.draft_notes') }}</div>
          <div class="delivery-metric-value">{{ statusCount('DRAFT') }}</div>
          <div class="delivery-metric-hint">{{ t('delivery_notes.cards.draft_notes_hint') }}</div>
        </article>
        <article class="delivery-metric-card accent-dispatched">
          <div class="delivery-metric-label">{{ t('delivery_notes.cards.dispatched') }}</div>
          <div class="delivery-metric-value">{{ statusCount('DISPATCHED') }}</div>
          <div class="delivery-metric-hint">{{ t('delivery_notes.cards.dispatched_hint') }}</div>
        </article>
        <article class="delivery-metric-card accent-delivered">
          <div class="delivery-metric-label">{{ t('delivery_notes.cards.delivered') }}</div>
          <div class="delivery-metric-value">{{ statusCount('DELIVERED') }}</div>
          <div class="delivery-metric-hint">{{ t('delivery_notes.cards.delivered_hint') }}</div>
        </article>
      </section>

      <section class="delivery-panel">
        <div class="delivery-filter-grid">
          <label class="delivery-filter-field">
            <span>{{ t('delivery_notes.filters.search') }}</span>
            <input
              class="pos-input"
              [ngModel]="query()"
              (ngModelChange)="updateQuery($event)"
              [placeholder]="t('delivery_notes.search_placeholder')"
            />
          </label>
          <label class="delivery-filter-field">
            <span>{{ t('delivery_notes.filters.status') }}</span>
            <select
              class="pos-input"
              [ngModel]="noteStatusFilter()"
              (ngModelChange)="updateNoteStatusFilter($event)"
            >
              <option value="ALL">{{ t('delivery_notes.filters.all_notes') }}</option>
              <option value="DRAFT">{{ deliveryStatusListLabel('DRAFT') }}</option>
              <option value="DISPATCHED">{{ deliveryStatusListLabel('DISPATCHED') }}</option>
              <option value="DELIVERED">{{ deliveryStatusListLabel('DELIVERED') }}</option>
              <option value="CANCELLED">{{ deliveryStatusListLabel('CANCELLED') }}</option>
            </select>
          </label>
          <label class="delivery-filter-field">
            <span>{{ t('delivery_notes.filters.customer') }}</span>
            <select
              class="pos-input"
              [ngModel]="customerSelectFilter()"
              (ngModelChange)="updateCustomerSelectFilter($event)"
            >
              <option value="ALL">{{ t('delivery_notes.filters.customer') }}</option>
              @for (option of customerFilterOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </label>
          <label class="delivery-filter-field">
            <span>{{ t('delivery_notes.filters.date') }}</span>
            <input
              class="pos-input"
              type="date"
              [ngModel]="dateFilter()"
              (ngModelChange)="updateDateFilter($event || '')"
            />
          </label>
          <label class="delivery-filter-field">
            <span>{{ t('delivery_notes.filters.sales_order') }}</span>
            <select
              class="pos-input"
              [ngModel]="saleFilter()"
              (ngModelChange)="updateSaleFilter($event)"
            >
              <option value="ALL">{{ t('delivery_notes.filters.sales_order') }}</option>
              @for (option of saleFilterOptions(); track option) {
                <option [value]="option.value">{{ option.label }}</option>
              }
            </select>
          </label>
          <div class="delivery-filter-actions">
            <button class="pos-secondary-button" (click)="clearFilters()">
              {{ t('delivery_notes.clear_filters') }}
            </button>
          </div>
        </div>

        @if (routePrefillActive()) {
          <div class="delivery-inline-banner">
            <div>
              <div class="font-semibold">{{ t('delivery_notes.prefill_title') }}</div>
              <div class="text-sm text-slate-600">
                {{ t('delivery_notes.filtered_for_customer') }}
                <strong>{{ customerFilterLabel() || '#' + customerFilterId() }}</strong>
              </div>
            </div>
            <button class="pos-secondary-button" (click)="scrollToEditor()">
              {{ t('delivery_notes.jump_to_editor') }}
            </button>
          </div>
        }
      </section>

      <section class="delivery-split">
        <div class="delivery-stack">
          <article class="delivery-panel">
            <div class="delivery-section-head">
              <div>
                <div class="delivery-label">{{ t('delivery_notes.tabs.open') }}</div>
                <h2 class="delivery-section-title">{{ t('delivery_notes.open_queue_title') }}</h2>
              </div>
              <div class="pos-tag">
                {{ filteredQueueSales().length }} {{ t('delivery_notes.records') }}
              </div>
            </div>

            @if (loadingSales()) {
              <div class="delivery-state-card">
                <app-icon name="hourglass_top" size="1rem" ariaHidden="true"></app-icon>
                {{ t('delivery_notes.loading_sales') }}
              </div>
            }
            @if (!loadingSales() && salesError()) {
              <div class="delivery-state-card delivery-state-error">
                <app-icon name="error" size="1rem" ariaHidden="true"></app-icon>
                {{ salesError() }}
              </div>
            }

            @if (!loadingSales() && !salesError()) {
              <div class="delivery-queue-list">
                @for (sale of filteredQueueSales(); track trackBySaleId($index, sale)) {
                  <article
                    class="delivery-sale-card"
                    [class.delivery-sale-card-selected]="selectedSaleId() === sale.id"
                  >
                    <div class="delivery-sale-main">
                      <div class="delivery-sale-heading">
                        <div>
                          <div class="delivery-sale-title">{{ saleDocumentNumber(sale) }}</div>
                          <div class="delivery-sale-subtitle">
                            {{ sale.customerName || t('delivery_notes.walk_in') }}
                            @if (hasActiveNoteForSale(sale.id)) {
                              <span> • {{ t('delivery_notes.has_active_note') }}</span>
                            }
                          </div>
                        </div>
                        <span class="pos-pill" [ngClass]="saleStatusPillClass(sale.status)">{{
                          saleStatusLabel(sale.status)
                        }}</span>
                      </div>
                      <div class="delivery-sale-meta">
                        <span
                          >{{ t('delivery_notes.columns.date') }}:
                          {{ displayDeliveryDate(sale) | date: 'dd-MMM-yy' }}</span
                        >
                        <span
                          >{{ t('delivery_notes.columns.lines') }}: {{ sale.lines.length }}</span
                        >
                        <span>{{ saleReadinessLabel(sale.status) }}</span>
                      </div>
                      <div class="delivery-sale-message" [ngClass]="saleReadinessTone(sale.status)">
                        {{ saleStatusMessage(sale.status) }}
                      </div>
                    </div>
                    <div class="delivery-sale-actions">
                      <button
                        class="pos-secondary-button"
                        (click)="prepareDeliveryFromSale(sale)"
                        [disabled]="hasActiveNoteForSale(sale.id)"
                      >
                        {{ t('delivery_notes.create_delivery') }}
                      </button>
                    </div>
                  </article>
                }
                @if (!filteredQueueSales().length) {
                  <div class="delivery-state-card">
                    {{ t('delivery_notes.empty_open') }}
                  </div>
                }
              </div>
            }
          </article>

          <article class="delivery-panel">
            <div class="delivery-section-head">
              <div>
                <div class="delivery-label">{{ t('delivery_notes.list_label') }}</div>
                <h2 class="delivery-section-title">{{ t('delivery_notes.workspace_title') }}</h2>
              </div>
              <div class="delivery-chip-row">
                @for (option of noteSegments; track option) {
                  <button
                    class="delivery-chip"
                    [class.delivery-chip-active]="noteStatusFilter() === option.value"
                    (click)="updateNoteStatusFilter(option.value)"
                  >
                    {{ option.label }}
                    <span class="delivery-chip-count">{{ segmentCount(option.value) }}</span>
                  </button>
                }
              </div>
            </div>

            @if (loadingNotes()) {
              <div class="delivery-state-card">
                <app-icon name="hourglass_top" size="1rem" ariaHidden="true"></app-icon>
                {{ t('delivery_notes.loading_notes') }}
              </div>
            }
            @if (!loadingNotes() && notesError()) {
              <div class="delivery-state-card delivery-state-error">
                <app-icon name="error" size="1rem" ariaHidden="true"></app-icon>
                {{ notesError() }}
              </div>
            }

            @if (!loadingNotes() && !notesError()) {
              <div class="delivery-notes-list">
                @for (note of filteredNotes(); track trackByNoteId($index, note)) {
                  <button
                    type="button"
                    class="delivery-note-row"
                    [class.delivery-note-row-selected]="selectedNoteId() === note.id"
                    (click)="selectNote(note)"
                  >
                    <div>
                      <div class="delivery-note-row-title">{{ note.noteNumber }}</div>
                      <div class="delivery-note-row-subtitle">
                        {{ note.saleNumber || saleLabel(note.saleId) }} •
                        {{ note.customerName || t('delivery_notes.walk_in') }}
                      </div>
                    </div>
                    <div class="delivery-note-row-end">
                      <span class="pos-pill" [ngClass]="deliveryStatusPillClass(note.status)">{{
                        deliveryStatusListLabel(note.status)
                      }}</span>
                      <span class="text-xs text-slate-500">{{
                        note.deliveryDate | date: 'dd-MMM-yy'
                      }}</span>
                    </div>
                  </button>
                }
                @if (!filteredNotes().length) {
                  <div class="delivery-state-card">
                    {{ t('delivery_notes.empty_notes') }}
                  </div>
                }
              </div>
            }
          </article>
        </div>

        <div class="delivery-stack">
          <article class="delivery-panel">
            <div class="delivery-section-head">
              <div>
                <div class="delivery-label">{{ t('delivery_notes.dispatch_detail') }}</div>
                <h2 class="delivery-section-title">{{ t('delivery_notes.preview_title') }}</h2>
              </div>
              @if (selectedNote()) {
                <button
                  class="pos-secondary-button"
                  (click)="editSelectedNote()"
                  [disabled]="selectedNote()?.status !== 'DRAFT'"
                >
                  {{ t('delivery_notes.open') }}
                </button>
              }
            </div>

            @if (selectedNote()) {
              <div class="delivery-detail-card">
                <div class="delivery-detail-head">
                  <div>
                    <div class="delivery-detail-title">{{ selectedNote()?.noteNumber }}</div>
                    <div class="delivery-detail-subtitle">
                      {{ selectedNote()?.saleNumber || saleLabel(selectedNote()?.saleId || null) }}
                      •
                      {{ selectedNote()?.customerName || t('delivery_notes.walk_in') }}
                    </div>
                  </div>
                  <span
                    class="pos-pill"
                    [ngClass]="deliveryStatusPillClass(selectedNote()?.status)"
                    >{{ deliveryStatusListLabel(selectedNote()?.status) }}</span
                  >
                </div>
                <div class="delivery-detail-grid">
                  <div>
                    <div class="delivery-detail-label">{{ t('delivery_notes.columns.date') }}</div>
                    <div>{{ selectedNote()?.deliveryDate | date: 'dd-MMM-yy' }}</div>
                  </div>
                  <div>
                    <div class="delivery-detail-label">{{ t('delivery_notes.contact_name') }}</div>
                    <div>
                      {{ selectedNote()?.contactName || t('delivery_notes.missing_contact') }}
                    </div>
                  </div>
                  <div>
                    <div class="delivery-detail-label">{{ t('delivery_notes.contact_phone') }}</div>
                    <div>
                      {{ selectedNote()?.contactPhone || t('delivery_notes.missing_phone') }}
                    </div>
                  </div>
                  <div>
                    <div class="delivery-detail-label">
                      {{ t('delivery_notes.delivery_address') }}
                    </div>
                    <div>
                      {{ selectedNote()?.deliveryAddress || t('delivery_notes.no_address') }}
                    </div>
                  </div>
                </div>
                @if (selectedNote()?.notes) {
                  <div class="delivery-detail-note">
                    {{ selectedNote()?.notes }}
                  </div>
                }
                <div class="delivery-line-list">
                  @for (line of selectedNote()?.lines || []; track line) {
                    <div class="delivery-line-row">
                      <span>{{ line.productNameEn }}</span>
                      <strong>{{ line.quantity | number: '1.0-2' }}</strong>
                    </div>
                  }
                </div>
                <div class="delivery-detail-actions">
                  @if (selectedNote()?.status === 'DRAFT') {
                    <button
                      class="pos-secondary-button"
                      (click)="updateStatus(selectedNote()!.id, 'DISPATCHED')"
                      [disabled]="statusSavingId() === selectedNote()?.id"
                    >
                      {{ t('delivery_notes.dispatch') }}
                    </button>
                  }
                  @if (selectedNote()?.status === 'DISPATCHED') {
                    <button
                      class="pos-secondary-button"
                      (click)="updateStatus(selectedNote()!.id, 'DELIVERED')"
                      [disabled]="statusSavingId() === selectedNote()?.id"
                    >
                      {{ t('delivery_notes.deliver') }}
                    </button>
                  }
                  @if (canCancelSelectedNote()) {
                    <button
                      class="pos-secondary-button"
                      (click)="updateStatus(selectedNote()!.id, 'CANCELLED')"
                      [disabled]="statusSavingId() === selectedNote()?.id"
                    >
                      {{ t('delivery_notes.cancel') }}
                    </button>
                  }
                </div>
              </div>
            } @else {
              <div class="delivery-state-card">
                {{ t('delivery_notes.empty_preview') }}
              </div>
            }
          </article>

          <article class="delivery-panel" id="delivery-editor">
            <div class="delivery-section-head">
              <div>
                <div class="delivery-label">{{ t('delivery_notes.editor_label') }}</div>
                <h2 class="delivery-section-title">
                  {{
                    editingNoteId()
                      ? t('delivery_notes.edit') + ' ' + currentNoteNumber()
                      : t('delivery_notes.generate_from_sale')
                  }}
                </h2>
              </div>
              <button class="pos-secondary-button" (click)="resetForm()">
                {{ t('delivery_notes.reset') }}
              </button>
            </div>

            @if (selectedSale()) {
              <div
                class="delivery-inline-banner"
                [ngClass]="saleReadinessBannerClass(selectedSale()?.status)"
              >
                <div>
                  <div class="font-semibold">
                    {{ t('delivery_notes.selected_sale') }} {{ saleDocumentNumber(selectedSale()) }}
                  </div>
                  <div class="text-sm opacity-90">
                    {{ saleStatusMessage(selectedSale()?.status) }}
                  </div>
                </div>
                <span class="pos-pill" [ngClass]="saleStatusPillClass(selectedSale()?.status)">{{
                  saleStatusLabel(selectedSale()?.status)
                }}</span>
              </div>
            }

            <div class="delivery-editor-grid">
              <label class="delivery-filter-field">
                <span>{{ t('delivery_notes.select_sale') }}</span>
                <select
                  class="pos-input"
                  [ngModel]="form().saleId"
                  (ngModelChange)="selectSale($event)"
                >
                  <option [ngValue]="null">{{ t('delivery_notes.select_sale') }}</option>
                  @for (sale of eligibleSales(); track sale) {
                    <option [ngValue]="sale.id">
                      {{ saleDocumentNumber(sale) }} •
                      {{ sale.customerName || t('delivery_notes.walk_in') }} •
                      {{ saleStatusLabel(sale.status) }}
                    </option>
                  }
                </select>
                @if (formErrors().saleId) {
                  <div class="delivery-field-error">{{ formErrors().saleId }}</div>
                }
              </label>

              <label class="delivery-filter-field">
                <span>{{ t('delivery_notes.delivery_date') }}</span>
                <input
                  class="pos-input"
                  type="date"
                  [ngModel]="form().deliveryDate"
                  (ngModelChange)="updateFormField('deliveryDate', $event || '')"
                />
                @if (formErrors().deliveryDate) {
                  <div class="delivery-field-error">{{ formErrors().deliveryDate }}</div>
                }
              </label>

              <label class="delivery-filter-field">
                <span>{{ t('delivery_notes.contact_name') }}</span>
                <input
                  class="pos-input"
                  [ngModel]="form().contactName"
                  (ngModelChange)="updateFormField('contactName', $event)"
                  [placeholder]="t('delivery_notes.contact_name')"
                />
                <div class="delivery-field-hint">{{ contactNameHint() }}</div>
              </label>

              <label class="delivery-filter-field">
                <span>{{ t('delivery_notes.contact_phone') }}</span>
                <input
                  class="pos-input"
                  [ngModel]="form().contactPhone"
                  (ngModelChange)="updateFormField('contactPhone', $event)"
                  [placeholder]="t('delivery_notes.contact_phone')"
                />
                <div class="delivery-field-hint">{{ contactPhoneHint() }}</div>
              </label>

              <label class="delivery-filter-field delivery-filter-span">
                <span>{{ t('delivery_notes.delivery_address') }}</span>
                <textarea
                  class="pos-input delivery-textarea"
                  [ngModel]="form().deliveryAddress"
                  (ngModelChange)="updateFormField('deliveryAddress', $event)"
                  [placeholder]="t('delivery_notes.delivery_address')"
                ></textarea>
                <div class="delivery-field-hint">{{ addressHint() }}</div>
              </label>

              <label class="delivery-filter-field delivery-filter-span">
                <span>{{ t('delivery_notes.dispatch_note') }}</span>
                <textarea
                  class="pos-input delivery-textarea delivery-textarea-sm"
                  [ngModel]="form().notes"
                  (ngModelChange)="updateFormField('notes', $event)"
                  [placeholder]="t('delivery_notes.dispatch_note')"
                ></textarea>
              </label>
            </div>

            <div class="delivery-lines-card">
              <div class="delivery-lines-head">
                <div>
                  <div class="font-semibold text-slate-900">
                    {{ t('delivery_notes.lines_title') }}
                  </div>
                  <div class="text-sm text-slate-500">{{ t('delivery_notes.lines_subtitle') }}</div>
                </div>
                <div class="text-sm text-slate-500">
                  {{ form().lines.length }} {{ t('delivery_notes.columns.lines') }}
                </div>
              </div>

              @if (formErrors().lines) {
                <div class="delivery-field-error">{{ formErrors().lines }}</div>
              }

              @if (!form().lines.length) {
                <div class="delivery-state-card">
                  {{ t('delivery_notes.empty_lines') }}
                </div>
              }

              @for (line of form().lines; track line; let i = $index) {
                <div class="delivery-line-editor">
                  <div>
                    <div class="font-semibold text-slate-900">{{ line.productNameEn }}</div>
                    <div class="text-xs text-slate-500">
                      {{ t('delivery_notes.ordered_qty') }}
                      {{ line.orderedQuantity | number: '1.0-2' }}
                    </div>
                  </div>
                  <label>
                    <span class="sr-only">{{ line.productNameEn }}</span>
                    <input
                      class="pos-input"
                      type="number"
                      min="0"
                      step="0.01"
                      [ngModel]="line.quantity"
                      (ngModelChange)="updateLine(i, $event)"
                    />
                  </label>
                  @if (line.error) {
                    <div class="delivery-field-error">{{ line.error }}</div>
                  }
                </div>
              }
            </div>

            <div class="delivery-editor-footer">
              @if (saveError()) {
                <div class="text-sm text-slate-500">{{ saveError() }}</div>
              }
              <button class="pos-button" (click)="save()" [disabled]="saving() || !canSubmit()">
                <app-icon name="save" size="1rem" ariaHidden="true"></app-icon>
                {{
                  saving()
                    ? t('delivery_notes.saving')
                    : editingNoteId()
                      ? t('delivery_notes.update_delivery_note')
                      : t('delivery_notes.create_delivery_note')
                }}
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .delivery-page {
        display: grid;
        gap: 1rem;
        color: #0f172a;
      }

      .delivery-hero,
      .delivery-panel,
      .delivery-metric-card {
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 1.5rem;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.98));
        box-shadow: 0 18px 38px rgba(15, 23, 42, 0.06);
      }

      .delivery-hero {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.5rem;
        background:
          radial-gradient(circle at top right, rgba(14, 165, 233, 0.18), transparent 32%),
          radial-gradient(circle at bottom left, rgba(34, 197, 94, 0.12), transparent 34%),
          linear-gradient(135deg, #f8fffc, #f8fafc 68%);
      }

      .delivery-label {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        margin-bottom: 0.5rem;
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #0f766e;
      }

      .delivery-title {
        margin: 0;
        font-size: clamp(1.8rem, 2vw, 2.5rem);
        line-height: 1.05;
      }

      .delivery-subtitle {
        margin: 0.75rem 0 0;
        max-width: 56rem;
        color: #475569;
      }

      .delivery-hero-actions,
      .delivery-chip-row,
      .delivery-detail-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
      }

      .delivery-metrics {
        display: grid;
        gap: 1rem;
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .delivery-metric-card {
        position: relative;
        overflow: hidden;
        padding: 1.2rem 1.25rem;
      }

      .delivery-metric-card::after {
        content: '';
        position: absolute;
        inset: auto -1.5rem -1.5rem auto;
        width: 5rem;
        height: 5rem;
        border-radius: 999px;
        opacity: 0.08;
        background: currentColor;
      }

      .accent-queue {
        color: #0f766e;
      }
      .accent-draft {
        color: #2563eb;
      }
      .accent-dispatched {
        color: #d97706;
      }
      .accent-delivered {
        color: #15803d;
      }

      .delivery-metric-label,
      .delivery-metric-hint,
      .delivery-detail-label,
      .delivery-note-row-subtitle,
      .delivery-sale-subtitle {
        color: #64748b;
      }

      .delivery-metric-label {
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-weight: 700;
      }

      .delivery-metric-value {
        margin-top: 0.45rem;
        font-size: 2rem;
        font-weight: 800;
        color: #0f172a;
      }

      .delivery-panel {
        padding: 1.25rem;
      }

      .delivery-filter-grid,
      .delivery-editor-grid {
        display: grid;
        gap: 0.9rem;
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }

      .delivery-filter-field {
        display: grid;
        gap: 0.45rem;
        min-width: 0;
        color: #334155;
        font-size: 0.86rem;
        font-weight: 600;
      }

      .delivery-filter-actions {
        display: flex;
        align-items: end;
        justify-content: end;
      }

      .delivery-filter-span {
        grid-column: span 3;
      }

      .delivery-inline-banner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-top: 1rem;
        padding: 1rem 1.1rem;
        border-radius: 1.25rem;
        border: 1px solid #bfdbfe;
        background: linear-gradient(135deg, #eff6ff, #f8fafc);
      }

      .delivery-split {
        display: grid;
        gap: 1rem;
        grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
      }

      .delivery-stack {
        display: grid;
        gap: 1rem;
        align-content: start;
      }

      .delivery-section-head,
      .delivery-sale-heading,
      .delivery-detail-head,
      .delivery-lines-head {
        display: flex;
        align-items: start;
        justify-content: space-between;
        gap: 1rem;
      }

      .delivery-section-title {
        margin: 0.2rem 0 0;
        font-size: 1.05rem;
        font-weight: 800;
        color: #0f172a;
      }

      .delivery-state-card {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        min-height: 7rem;
        margin-top: 1rem;
        border-radius: 1.25rem;
        border: 1px dashed #cbd5e1;
        background: #f8fafc;
        color: #64748b;
        text-align: center;
        padding: 1.2rem;
      }

      .delivery-state-error {
        border-style: solid;
        border-color: #fecaca;
        background: #fef2f2;
        color: #b91c1c;
      }

      .delivery-queue-list,
      .delivery-notes-list,
      .delivery-line-list {
        display: grid;
        gap: 0.85rem;
        margin-top: 1rem;
      }

      .delivery-sale-card,
      .delivery-note-row,
      .delivery-detail-card,
      .delivery-lines-card {
        border-radius: 1.25rem;
        border: 1px solid #e2e8f0;
        background: #fff;
      }

      .delivery-sale-card {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 1rem;
        padding: 1rem;
      }

      .delivery-sale-card-selected {
        border-color: #0f766e;
        box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.08);
      }

      .delivery-sale-title,
      .delivery-note-row-title,
      .delivery-detail-title {
        font-weight: 800;
        color: #0f172a;
      }

      .delivery-sale-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.8rem;
        margin-top: 0.55rem;
        font-size: 0.76rem;
        color: #64748b;
      }

      .delivery-sale-message {
        margin-top: 0.7rem;
        padding: 0.7rem 0.85rem;
        border-radius: 1rem;
        font-size: 0.84rem;
        border: 1px solid transparent;
      }

      .delivery-tone-emerald {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #166534;
      }

      .delivery-tone-blue {
        background: #eff6ff;
        border-color: #bfdbfe;
        color: #1d4ed8;
      }

      .delivery-tone-amber {
        background: #fffbeb;
        border-color: #fde68a;
        color: #b45309;
      }

      .delivery-tone-rose {
        background: #fff1f2;
        border-color: #fecdd3;
        color: #be123c;
      }

      .delivery-sale-actions {
        display: flex;
        align-items: center;
      }

      .delivery-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.4rem;
        border: 1px solid #dbe4dc;
        border-radius: 999px;
        padding: 0.55rem 0.9rem;
        background: #f8fafc;
        color: #475569;
        font-size: 0.82rem;
        font-weight: 700;
      }

      .delivery-chip-active {
        border-color: #0f766e;
        background: linear-gradient(135deg, #0f766e, #14532d);
        color: #fff;
      }

      .delivery-chip-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 1.45rem;
        min-height: 1.45rem;
        border-radius: 999px;
        padding: 0 0.4rem;
        background: rgba(15, 23, 42, 0.08);
        color: inherit;
        font-size: 0.73rem;
        font-weight: 800;
      }

      .delivery-chip-active .delivery-chip-count {
        background: rgba(255, 255, 255, 0.16);
      }

      .delivery-note-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        text-align: left;
        padding: 0.9rem 1rem;
      }

      .delivery-note-row-selected {
        border-color: #0f766e;
        background: linear-gradient(135deg, rgba(240, 253, 250, 0.92), rgba(248, 250, 252, 0.98));
        box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.08);
      }

      .delivery-note-row-end {
        display: grid;
        justify-items: end;
        gap: 0.35rem;
      }

      .delivery-detail-card {
        margin-top: 1rem;
        padding: 1rem;
      }

      .delivery-detail-grid {
        display: grid;
        gap: 0.8rem;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        margin-top: 1rem;
        font-size: 0.9rem;
      }

      .delivery-detail-note {
        margin-top: 0.9rem;
        padding: 0.9rem 1rem;
        border-radius: 1rem;
        background: #f8fafc;
        color: #334155;
        font-size: 0.9rem;
      }

      .delivery-line-row,
      .delivery-line-editor {
        display: grid;
        align-items: center;
        gap: 0.8rem;
        grid-template-columns: minmax(0, 1fr) 8rem;
      }

      .delivery-editor-grid {
        margin-top: 1rem;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .delivery-textarea {
        min-height: 6rem;
        resize: vertical;
      }

      .delivery-textarea-sm {
        min-height: 4.25rem;
      }

      .delivery-field-error {
        color: #b91c1c;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .delivery-field-hint {
        color: #64748b;
        font-size: 0.74rem;
        font-weight: 500;
      }

      .delivery-lines-card {
        margin-top: 1rem;
        padding: 1rem;
      }

      .delivery-line-editor {
        margin-top: 0.85rem;
      }

      .delivery-editor-footer {
        position: sticky;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-top: 1rem;
        padding-top: 1rem;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0), #fff 32%);
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      @media (max-width: 1200px) {
        .delivery-split,
        .delivery-metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 900px) {
        .delivery-filter-grid,
        .delivery-editor-grid,
        .delivery-detail-grid,
        .delivery-metrics,
        .delivery-split {
          grid-template-columns: minmax(0, 1fr);
        }

        .delivery-filter-span {
          grid-column: auto;
        }

        .delivery-filter-actions {
          justify-content: stretch;
        }

        .delivery-sale-card,
        .delivery-line-editor {
          grid-template-columns: minmax(0, 1fr);
        }

        .delivery-inline-banner,
        .delivery-section-head,
        .delivery-detail-head,
        .delivery-lines-head,
        .delivery-editor-footer {
          align-items: stretch;
          flex-direction: column;
        }
      }
    `,
  ],
})
export class DeliveryNotesPageComponent {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  private readonly initialForm = (): DeliveryNoteForm => ({
    saleId: null,
    deliveryDate: new Date().toISOString().slice(0, 10),
    contactName: '',
    contactPhone: '',
    deliveryAddress: '',
    notes: '',
    lines: [],
  });

  private readonly allowedSaleStatuses = ['DRAFT', 'HOLD', 'PAID', 'CREDIT'];

  readonly noteSegments: Array<{ value: NoteFilter; label: string }> = [
    { value: 'ALL', label: this.t('delivery_notes.filters.all_notes') },
    { value: 'DRAFT', label: this.t('delivery_notes.status.pending') },
    { value: 'DISPATCHED', label: this.t('delivery_notes.status.in_transit') },
    { value: 'DELIVERED', label: this.t('delivery_notes.status.completed') },
    { value: 'CANCELLED', label: this.t('delivery_notes.status.cancelled') },
  ];

  sales = signal<FulfillmentSale[]>([]);
  notes = signal<DeliveryNote[]>([]);
  query = signal('');
  noteStatusFilter = signal<NoteFilter>('ALL');
  customerFilterId = signal<number | null>(null);
  customerFilterLabel = signal('');
  customerSelectFilter = signal('ALL');
  dateFilter = signal('');
  saleFilter = signal('ALL');
  selectedNoteId = signal<number | null>(null);
  selectedSaleId = signal<number | null>(null);
  editingNoteId = signal<number | null>(null);
  form = signal<DeliveryNoteForm>(this.initialForm());
  formErrors = signal<FormErrors>({ saleId: null, deliveryDate: null, lines: null });
  salesError = signal<string | null>(null);
  notesError = signal<string | null>(null);
  saveError = signal<string | null>(null);
  loadingSales = signal(false);
  loadingNotes = signal(false);
  saving = signal(false);
  statusSavingId = signal<number | null>(null);
  routePrefillActive = signal(false);
  private pendingSaleId: number | null = null;

  customerFilterOptions = computed(() => [
    ...new Map(
      [...this.notes(), ...this.sales()]
        .filter(row => row.customerId)
        .map(row => [
          String(row.customerId),
          {
            value: String(row.customerId),
            label: row.customerName || `Customer #${row.customerId}`,
          },
        ])
    ).values(),
  ]);

  saleFilterOptions = computed(() => [
    ...new Map(
      [
        ...this.notes().map(note => ({
          id: note.saleId,
          saleNumber: note.saleNumber || note.noteNumber,
        })),
        ...this.sales().map(sale => ({ id: sale.id, saleNumber: this.saleDocumentNumber(sale) })),
      ]
        .filter(row => row.id)
        .map(row => [
          String(row.id),
          { value: String(row.id), label: row.saleNumber || `SO-${row.id}` },
        ])
    ).values(),
  ]);

  eligibleSales = computed(() =>
    this.sales().filter(sale =>
      this.allowedSaleStatuses.includes(this.normalizeStatus(sale.status))
    )
  );

  filteredQueueSales = computed(() =>
    this.eligibleSales().filter(sale => this.matchesSearchFilters(sale))
  );

  filteredNotes = computed(() =>
    this.notes().filter(note => {
      if (
        this.noteStatusFilter() !== 'ALL' &&
        this.normalizeStatus(note.status) !== this.noteStatusFilter()
      )
        return false;
      return this.matchesSearchFilters(note);
    })
  );

  selectedNote = computed(
    () => this.notes().find(note => note.id === this.selectedNoteId()) || null
  );
  selectedSale = computed(() => this.sales().find(sale => sale.id === this.form().saleId) || null);
  isRefreshing = computed(() => this.loadingSales() || this.loadingNotes());

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      const saleId = Number(params.get('saleId') || 0);
      const customerId = Number(params.get('customerId') || 0);
      this.pendingSaleId = saleId > 0 ? saleId : null;
      this.query.set(params.get('q') || '');
      this.customerFilterId.set(customerId > 0 ? customerId : null);
      this.customerFilterLabel.set(params.get('customer') || '');
      this.routePrefillActive.set(customerId > 0 || saleId > 0);
      this.selectedSaleId.set(saleId > 0 ? saleId : null);
      if (customerId > 0) {
        this.customerSelectFilter.set(String(customerId));
      }
    });
    this.loadAll();
  }

  t(key: string): string {
    return this.i18n.t(key);
  }

  loadAll(): void {
    const previousNoteId = this.selectedNoteId();
    const previousSaleId = this.form().saleId || this.selectedSaleId();
    this.loadingSales.set(true);
    this.loadingNotes.set(true);
    this.salesError.set(null);
    this.notesError.set(null);
    forkJoin({
      sales: this.api.get<FulfillmentSale[]>('/api/pos/sales'),
      notes: this.api.get<DeliveryNote[]>('/api/delivery-notes'),
    }).subscribe({
      next: ({ sales, notes }) => {
        this.sales.set((sales || []).map(sale => this.normalizeSale(sale)));
        this.notes.set((notes || []).map(note => this.normalizeNote(note)));
        this.restoreSelection(previousSaleId, previousNoteId);
      },
      error: err => {
        const message = err?.error?.message || this.t('delivery_notes.load_failed');
        this.salesError.set(message);
        this.notesError.set(message);
      },
      complete: () => {
        this.loadingSales.set(false);
        this.loadingNotes.set(false);
      },
    });
  }

  clearFilters(): void {
    this.query.set('');
    this.noteStatusFilter.set('ALL');
    this.customerFilterId.set(null);
    this.customerFilterLabel.set('');
    this.customerSelectFilter.set('ALL');
    this.dateFilter.set('');
    this.saleFilter.set('ALL');
    this.routePrefillActive.set(false);
  }

  updateQuery(value: string): void {
    this.query.set(value || '');
  }

  updateNoteStatusFilter(value: NoteFilter): void {
    this.noteStatusFilter.set(value);
  }

  updateCustomerSelectFilter(value: string): void {
    this.customerSelectFilter.set(value);
  }

  updateDateFilter(value: string): void {
    this.dateFilter.set(value);
  }

  updateSaleFilter(value: string): void {
    this.saleFilter.set(value);
  }

  selectNote(note: DeliveryNote): void {
    this.selectedNoteId.set(note.id);
    if (!this.editingNoteId()) {
      this.selectedSaleId.set(note.saleId);
    }
  }

  prepareDeliveryFromSale(sale: FulfillmentSale): void {
    if (this.hasActiveNoteForSale(sale.id)) {
      this.toast.error(this.t('delivery_notes.error_duplicate_active_note'));
      return;
    }
    this.editingNoteId.set(null);
    this.selectSale(sale.id, true);
  }

  selectSale(id: number | null, scroll = false): void {
    const saleId = Number(id || 0);
    if (!saleId) {
      this.selectedSaleId.set(null);
      this.form.set({ ...this.initialForm() });
      this.formErrors.set({ saleId: null, deliveryDate: null, lines: null });
      this.saveError.set(null);
      return;
    }
    const sale = this.sales().find(item => item.id === saleId);
    if (!sale) {
      return;
    }
    const current = this.form();
    this.selectedSaleId.set(sale.id);
    this.form.set({
      saleId: sale.id,
      deliveryDate:
        current.deliveryDate ||
        this.dateKey(this.displayDeliveryDate(sale)) ||
        new Date().toISOString().slice(0, 10),
      contactName: current.contactName || sale.customerName || '',
      contactPhone: current.contactPhone || '',
      deliveryAddress: current.deliveryAddress || '',
      notes: current.notes || '',
      lines: sale.lines.map(line => ({
        saleLineId: line.id,
        productNameEn: line.productNameEn,
        orderedQuantity: Number(line.quantity || 0),
        quantity: Number(line.quantity || 0),
        error: null,
      })),
    });
    this.formErrors.set({ saleId: null, deliveryDate: null, lines: null });
    this.saveError.set(null);
    if (scroll) {
      this.scrollToEditor();
    }
  }

  updateFormField<K extends keyof DeliveryNoteForm>(field: K, value: DeliveryNoteForm[K]): void {
    this.form.set({ ...this.form(), [field]: value });
    this.saveError.set(null);
    if (field === 'deliveryDate' || field === 'saleId') {
      this.formErrors.set({ ...this.formErrors(), [field]: null });
    }
  }

  updateLine(index: number, value: string | number): void {
    const numericValue = Number(value);
    const form = this.form();
    const lines = form.lines.map((line, i) => {
      if (i !== index) return line;
      const error =
        !Number.isFinite(numericValue) || numericValue <= 0
          ? this.t('delivery_notes.error_invalid_qty')
          : numericValue > line.orderedQuantity
            ? this.t('delivery_notes.error_qty_exceeds')
            : null;
      return { ...line, quantity: Number.isFinite(numericValue) ? numericValue : 0, error };
    });
    this.form.set({ ...form, lines });
    this.formErrors.set({ ...this.formErrors(), lines: null });
    this.saveError.set(null);
  }

  save(): void {
    this.saveError.set(null);
    if (!this.validateForm()) {
      return;
    }

    const form = this.form();
    const payload = {
      saleId: Number(form.saleId),
      deliveryDate: form.deliveryDate,
      contactName: form.contactName.trim(),
      contactPhone: form.contactPhone.trim(),
      deliveryAddress: form.deliveryAddress.trim(),
      notes: form.notes.trim(),
      lines: form.lines.map(line => ({
        saleLineId: Number(line.saleLineId),
        quantity: Number(line.quantity),
      })),
    };

    this.saving.set(true);
    const request = this.editingNoteId()
      ? this.api.put<DeliveryNote>(`/api/delivery-notes/${this.editingNoteId()}/details`, payload)
      : this.api.post<DeliveryNote>('/api/delivery-notes', payload);

    request.subscribe({
      next: note => {
        this.toast.success(
          this.editingNoteId()
            ? this.t('delivery_notes.success_updated')
            : this.t('delivery_notes.success_created')
        );
        const normalized = this.normalizeNote(note);
        this.selectedNoteId.set(normalized.id);
        this.selectedSaleId.set(normalized.saleId);
        this.resetForm();
        this.selectedNoteId.set(normalized.id);
        this.loadAll();
      },
      error: err => {
        const message =
          err?.error?.message ||
          (this.editingNoteId()
            ? this.t('delivery_notes.error_update')
            : this.t('delivery_notes.error_create'));
        this.saveError.set(message);
        this.toast.error(message);
      },
      complete: () => this.saving.set(false),
    });
  }

  updateStatus(id: number, status: DeliveryStatus): void {
    this.statusSavingId.set(id);
    this.api.put<DeliveryNote>(`/api/delivery-notes/${id}`, { status }).subscribe({
      next: note => {
        this.toast.success(this.deliveryStatusUpdateMessage(status));
        this.selectedNoteId.set(note.id);
        this.loadAll();
      },
      error: err => this.toast.error(err?.error?.message || this.t('delivery_notes.error_update')),
      complete: () => this.statusSavingId.set(null),
    });
  }

  editSelectedNote(): void {
    const note = this.selectedNote();
    if (!note || this.normalizeStatus(note.status) !== 'DRAFT') {
      return;
    }
    this.openNote(note);
    this.scrollToEditor();
  }

  openNote(note: DeliveryNote): void {
    this.editingNoteId.set(note.id);
    this.selectedNoteId.set(note.id);
    this.selectedSaleId.set(note.saleId);
    const sale = this.sales().find(item => item.id === note.saleId);
    this.form.set({
      saleId: note.saleId,
      deliveryDate: note.deliveryDate || new Date().toISOString().slice(0, 10),
      contactName: note.contactName || '',
      contactPhone: note.contactPhone || '',
      deliveryAddress: note.deliveryAddress || '',
      notes: note.notes || '',
      lines: (note.lines || []).map(line => {
        const orderedQuantity =
          sale?.lines.find(saleLine => saleLine.id === line.saleLineId)?.quantity ??
          Number(line.quantity || 0);
        return {
          saleLineId: Number(line.saleLineId),
          productNameEn: line.productNameEn,
          orderedQuantity: Number(orderedQuantity),
          quantity: Number(line.quantity || 0),
          error: null,
        };
      }),
    });
    this.formErrors.set({ saleId: null, deliveryDate: null, lines: null });
    this.saveError.set(null);
  }

  resetForm(): void {
    this.form.set(this.initialForm());
    this.formErrors.set({ saleId: null, deliveryDate: null, lines: null });
    this.saveError.set(null);
    this.editingNoteId.set(null);
  }

  scrollToEditor(): void {
    document
      .getElementById('delivery-editor')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  exportNotes(): void {
    const rows = [
      [
        this.t('delivery_notes.columns.dn_no'),
        this.t('delivery_notes.columns.sales_order'),
        this.t('delivery_notes.columns.customer'),
        this.t('delivery_notes.columns.date'),
        this.t('delivery_notes.columns.status'),
      ],
      ...this.filteredNotes().map(note => [
        note.noteNumber,
        note.saleNumber || this.saleLabel(note.saleId),
        note.customerName || this.t('delivery_notes.walk_in'),
        note.deliveryDate,
        this.deliveryStatusListLabel(note.status),
      ]),
    ];
    const csv = rows
      .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'delivery-notes.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  printList(): void {
    window.print();
  }

  statusCount(status: DeliveryStatus): number {
    return this.notes().filter(
      note => this.normalizeStatus(note.status) === this.normalizeStatus(status)
    ).length;
  }

  segmentCount(filter: NoteFilter): number {
    return filter === 'ALL' ? this.notes().length : this.statusCount(filter);
  }

  hasActiveNoteForSale(saleId: number): boolean {
    return this.notes().some(
      note =>
        note.saleId === saleId &&
        ['DRAFT', 'DISPATCHED'].includes(this.normalizeStatus(note.status))
    );
  }

  canCancelSelectedNote(): boolean {
    const status = this.normalizeStatus(this.selectedNote()?.status);
    return status === 'DRAFT' || status === 'DISPATCHED';
  }

  canSubmit(): boolean {
    const form = this.form();
    return !!form.saleId && !!form.deliveryDate && form.lines.length > 0;
  }

  saleDocumentNumber(sale: FulfillmentSale | null | undefined): string {
    if (!sale) return this.t('delivery_notes.select_sale');
    return sale.invoiceNumber || sale.saleNumber || `SO-${sale.id}`;
  }

  saleLabel(saleId: number | null): string {
    if (!saleId) return this.t('delivery_notes.select_sale');
    const sale = this.sales().find(item => item.id === saleId);
    return this.saleDocumentNumber(sale || { id: saleId, status: 'DRAFT', lines: [] });
  }

  currentNoteNumber(): string {
    return this.selectedNote()?.noteNumber || `DN-${this.editingNoteId()}`;
  }

  displayDeliveryDate(
    row:
      | { deliveryDate?: string | null; orderDate?: string | null; createdAt?: string | null }
      | null
      | undefined
  ): string | null {
    return row?.deliveryDate || row?.orderDate || row?.createdAt || null;
  }

  contactNameHint(): string {
    return this.form().contactName.trim()
      ? this.t('delivery_notes.contact_ready')
      : this.t('delivery_notes.contact_missing_hint');
  }

  contactPhoneHint(): string {
    return this.form().contactPhone.trim()
      ? this.t('delivery_notes.phone_ready')
      : this.t('delivery_notes.phone_missing_hint');
  }

  addressHint(): string {
    return this.form().deliveryAddress.trim()
      ? this.t('delivery_notes.address_ready')
      : this.t('delivery_notes.address_missing_hint');
  }

  saleStatusLabel(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'DRAFT':
        return this.t('delivery_notes.sale_status.draft');
      case 'HOLD':
        return this.t('delivery_notes.sale_status.hold');
      case 'PAID':
        return this.t('delivery_notes.sale_status.paid');
      case 'CREDIT':
        return this.t('delivery_notes.sale_status.credit');
      case 'VOID':
        return this.t('delivery_notes.sale_status.void');
      case 'REFUNDED':
        return this.t('delivery_notes.sale_status.refunded');
      case 'CANCELLED':
        return this.t('delivery_notes.status.cancelled');
      default:
        return String(status || this.t('delivery_notes.unknown'));
    }
  }

  saleStatusMessage(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'DRAFT':
        return this.t('delivery_notes.status_message.draft');
      case 'HOLD':
        return this.t('delivery_notes.status_message.hold');
      case 'PAID':
        return this.t('delivery_notes.status_message.paid');
      case 'CREDIT':
        return this.t('delivery_notes.status_message.credit');
      default:
        return this.t('delivery_notes.status_message.blocked');
    }
  }

  saleReadinessLabel(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'PAID':
        return this.t('delivery_notes.readiness.ready');
      case 'HOLD':
        return this.t('delivery_notes.readiness.confirmed');
      case 'CREDIT':
        return this.t('delivery_notes.readiness.credit');
      case 'DRAFT':
        return this.t('delivery_notes.readiness.review');
      default:
        return this.t('delivery_notes.readiness.blocked');
    }
  }

  saleReadinessTone(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'PAID':
        return 'delivery-tone-emerald';
      case 'HOLD':
        return 'delivery-tone-blue';
      case 'CREDIT':
        return 'delivery-tone-amber';
      case 'DRAFT':
        return 'delivery-tone-blue';
      default:
        return 'delivery-tone-rose';
    }
  }

  saleReadinessBannerClass(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'PAID':
        return 'delivery-tone-emerald';
      case 'HOLD':
        return 'delivery-tone-blue';
      case 'CREDIT':
        return 'delivery-tone-amber';
      case 'DRAFT':
        return 'delivery-tone-blue';
      default:
        return 'delivery-tone-rose';
    }
  }

  saleStatusPillClass(status: SaleStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'PAID':
        return 'pos-pill-success';
      case 'CREDIT':
        return 'pos-pill-warning';
      case 'HOLD':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'DRAFT':
        return 'pos-pill-muted';
      default:
        return 'pos-pill-danger';
    }
  }

  deliveryStatusPillClass(status: DeliveryStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'DRAFT':
        return 'bg-sky-100 text-sky-700 border-sky-200';
      case 'DISPATCHED':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'DELIVERED':
        return 'pos-pill-success';
      case 'CANCELLED':
        return 'pos-pill-danger';
      default:
        return 'pos-pill-muted';
    }
  }

  deliveryStatusListLabel(status: DeliveryStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'DRAFT':
        return this.t('delivery_notes.status.pending');
      case 'DISPATCHED':
        return this.t('delivery_notes.status.in_transit');
      case 'DELIVERED':
        return this.t('delivery_notes.status.completed');
      case 'CANCELLED':
        return this.t('delivery_notes.status.cancelled');
      default:
        return String(status || this.t('delivery_notes.unknown'));
    }
  }

  deliveryStatusUpdateMessage(status: DeliveryStatus | null | undefined): string {
    switch (this.normalizeStatus(status)) {
      case 'DISPATCHED':
        return this.t('delivery_notes.success_dispatched');
      case 'DELIVERED':
        return this.t('delivery_notes.success_delivered');
      case 'CANCELLED':
        return this.t('delivery_notes.success_cancelled');
      default:
        return this.t('delivery_notes.success_updated');
    }
  }

  trackBySaleId = (_: number, sale: FulfillmentSale) => sale.id;
  trackByNoteId = (_: number, note: DeliveryNote) => note.id;

  private validateForm(): boolean {
    const form = this.form();
    const saleIdError = form.saleId ? null : this.t('delivery_notes.error_select_sale');
    const deliveryDateError = form.deliveryDate
      ? null
      : this.t('delivery_notes.error_delivery_date');
    const normalizedLines = form.lines.map(line => {
      let error: string | null = null;
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        error = this.t('delivery_notes.error_invalid_qty');
      } else if (line.quantity > line.orderedQuantity) {
        error = this.t('delivery_notes.error_qty_exceeds');
      }
      return { ...line, error };
    });
    const validLines = normalizedLines.filter(line => !line.error && line.quantity > 0);
    const linesError = validLines.length ? null : this.t('delivery_notes.error_add_line');
    this.form.set({ ...form, lines: normalizedLines });
    this.formErrors.set({
      saleId: saleIdError,
      deliveryDate: deliveryDateError,
      lines: linesError,
    });
    const valid = !saleIdError && !deliveryDateError && !linesError;
    if (!valid) {
      const message = saleIdError || deliveryDateError || linesError;
      if (message) {
        this.toast.error(message);
      }
    }
    return valid;
  }

  private restoreSelection(previousSaleId: number | null, previousNoteId: number | null): void {
    if (this.pendingSaleId) {
      this.selectSale(this.pendingSaleId);
      this.pendingSaleId = null;
      return;
    }
    if (this.editingNoteId()) {
      const note = this.notes().find(item => item.id === this.editingNoteId());
      if (note) {
        this.openNote(note);
        return;
      }
      this.editingNoteId.set(null);
    }
    if (previousNoteId && this.notes().some(note => note.id === previousNoteId)) {
      this.selectedNoteId.set(previousNoteId);
    } else if (!this.selectedNoteId() && this.notes().length) {
      this.selectedNoteId.set(this.notes()[0].id);
    }
    if (previousSaleId && this.sales().some(sale => sale.id === previousSaleId)) {
      this.selectedSaleId.set(previousSaleId);
      if (this.form().saleId === previousSaleId && !this.editingNoteId()) {
        this.selectSale(previousSaleId);
      }
    }
  }

  private matchesSearchFilters(row: FulfillmentSale | DeliveryNote): boolean {
    const query = this.query().trim().toLowerCase();
    const customerId = this.customerFilterId();
    const customerSelect = this.customerSelectFilter();
    const date = this.dateFilter();
    const saleId = this.saleFilter();
    const rowSaleId = 'saleId' in row ? row.saleId : row.id;
    if (customerId && Number(row.customerId || 0) !== customerId) return false;
    if (customerSelect !== 'ALL' && String(row.customerId || '') !== customerSelect) return false;
    if (date && this.dateKey(this.displayDeliveryDate(row as any)) !== date) return false;
    if (saleId !== 'ALL' && String(rowSaleId || '') !== saleId) return false;
    if (!query) return true;
    const haystack = [
      'noteNumber' in row ? row.noteNumber : null,
      'saleNumber' in row ? row.saleNumber : null,
      'invoiceNumber' in row ? row.invoiceNumber : null,
      row.customerName,
      'contactName' in row ? row.contactName : null,
      'deliveryAddress' in row ? row.deliveryAddress : null,
      row.status,
      rowSaleId,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  }

  private dateKey(value: string | null): string {
    if (!value) return '';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value).slice(0, 10);
    }
    return parsed.toISOString().slice(0, 10);
  }

  private normalizeStatus(status: string | null | undefined): string {
    return String(status || '')
      .trim()
      .toUpperCase();
  }

  private normalizeSale(sale: FulfillmentSale): FulfillmentSale {
    return {
      ...sale,
      lines: (sale.lines || []).map(line => ({
        ...line,
        quantity: Number(line.quantity || 0),
      })),
    };
  }

  private normalizeNote(note: DeliveryNote): DeliveryNote {
    return {
      ...note,
      lines: (note.lines || []).map(line => ({
        ...line,
        quantity: Number(line.quantity || 0),
      })),
    };
  }
}
