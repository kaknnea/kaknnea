import { Component, HostListener, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe, NgClass, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { authSignal } from '../../core/auth/auth.store';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { CurrencyService } from '../../core/services/currency.service';
import { I18nService } from '../../core/services/i18n.service';
import { ProductService } from '../services/product.service';

type TicketFilter = 'ALL' | 'DRAFT' | 'HOLD' | 'RESTAURANT' | 'RETAIL' | 'MINE' | 'UNASSIGNED';
type TicketActionType = 'rename' | 'move' | 'merge' | 'split' | 'transfer' | 'delete';

interface HeldTicketItemProduct {
  id: number;
  sku?: string;
  barcode?: string;
  nameEn?: string;
  nameKm?: string;
  price?: number;
}

interface HeldTicketItem {
  id: string;
  qty: number;
  discount: number;
  unitPrice: number;
  note?: string;
  product: HeldTicketItemProduct;
}

interface HeldTicket {
  id: number;
  code: string;
  status: string;
  total: number;
  createdAt: string;
  updatedAt: string;
  items: HeldTicketItem[];
  tableName?: string | null;
  storeId?: string | null;
  terminalId?: string | null;
  shiftId?: number | null;
  cashierId?: number | null;
  displayName?: string | null;
  comment?: string | null;
  assignedEmployeeId?: number | null;
  predefinedTicketId?: number | null;
  sourceType?: 'OPEN_TICKET' | 'SALE';
}

interface PredefinedTicket {
  id: number;
  storeId: string;
  terminalId?: string | null;
  name: string;
  sortOrder: number;
  active: boolean;
}

interface TicketActionState {
  type: TicketActionType;
  hold: HeldTicket;
}

@Component({
  selector: 'app-bills-page',
  imports: [CommonModule, FormsModule, NgClass, DatePipe, DecimalPipe, IconComponent, RouterLink],
  styles: [
    `
      /* ── Page layout ── */
      .bills-page {
        display: grid;
        gap: 1.25rem;
      }

      /* ── Hero ── */
      .bills-hero {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .bills-hero-text {
        flex: 1;
        min-width: 0;
      }
      .bills-hero-right {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.75rem;
      }
      .bills-hero-stats {
        display: flex;
        align-items: stretch;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .bills-hero-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      /* Stat chips */
      .bills-stat-chip {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        border-radius: 0.9rem;
        padding: 0.45rem 0.9rem;
        border: 1.5px solid transparent;
      }
      .bills-stat-label {
        font-size: 0.6rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.07em;
      }
      .bills-stat-val {
        font-size: 1.35rem;
        font-weight: 900;
        line-height: 1.1;
      }
      .bills-stat-value-chip {
        background: #f0fdf4;
        border-color: #bbf7d0;
      }
      .bills-stat-value-chip .bills-stat-label {
        color: #15803d;
      }
      .bills-stat-value-chip .bills-stat-val {
        color: #14532d;
      }
      .bills-stat-count-chip {
        background: #f8fafc;
        border-color: #e2e8f0;
      }
      .bills-stat-count-chip .bills-stat-label {
        color: #64748b;
      }
      .bills-stat-count-chip .bills-stat-val {
        color: #1e293b;
      }
      .bills-stat-restaurant-chip {
        background: #fffbeb;
        border-color: #fde68a;
      }
      .bills-stat-restaurant-chip .bills-stat-label {
        color: #92400e;
      }
      .bills-stat-restaurant-chip .bills-stat-val {
        color: #78350f;
      }
      .bills-stat-retail-chip {
        background: #f0f9ff;
        border-color: #bae6fd;
      }
      .bills-stat-retail-chip .bills-stat-label {
        color: #0369a1;
      }
      .bills-stat-retail-chip .bills-stat-val {
        color: #075985;
      }

      /* Sale History link (inline in subtitle) */
      .bills-salehistory-link {
        color: #16a34a;
        font-weight: 600;
        text-decoration: none;
        border-bottom: 1.5px solid #bbf7d0;
        transition:
          color 120ms,
          border-color 120ms;
      }
      .bills-salehistory-link:hover {
        color: #15803d;
        border-color: #15803d;
      }

      /* Sale History button in hero actions */
      .bills-salehistory-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        min-height: 2.6rem;
        padding: 0 1rem;
        font-size: 0.82rem;
        font-weight: 600;
        text-decoration: none;
        color: #0f172a;
      }
      .bills-salehistory-btn:hover {
        color: #16a34a;
      }

      /* ── Filter bar ── */
      .bills-filter-bar {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.75rem;
        align-items: center;
      }
      .bills-chips {
        display: flex;
        gap: 0.4rem;
        flex-wrap: wrap;
      }
      .bills-chip {
        padding: 0.45rem 0.9rem;
        border-radius: 2rem;
        font-size: 0.8rem;
        font-weight: 600;
        border: 1.5px solid #e2e8f0;
        background: #f8fafc;
        color: #475569;
        cursor: pointer;
        transition: all 120ms ease;
        white-space: nowrap;
      }
      .bills-chip:hover {
        background: #f1f5f9;
        border-color: #cbd5e1;
        color: #0f172a;
      }
      .bills-chip-active {
        background: linear-gradient(135deg, #16a34a, #15803d);
        border-color: transparent;
        color: #fff;
        box-shadow: 0 4px 12px rgba(21, 128, 61, 0.28);
      }
      .bills-chip-active:hover {
        background: linear-gradient(135deg, #15803d, #166534);
      }

      /* ── Cards grid ── */
      .bills-grid {
        display: grid;
        gap: 0.85rem;
      }

      .bills-card {
        background: #fff;
        border: 1.5px solid #e8f0ec;
        border-radius: 1.25rem;
        padding: 1.1rem 1.25rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        transition:
          box-shadow 160ms ease,
          border-color 160ms ease;
      }
      .bills-card:hover {
        border-color: #bbf7d0;
        box-shadow: 0 4px 16px rgba(21, 128, 61, 0.1);
      }

      /* Card header row */
      .bills-card-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }
      .bills-card-left {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
      }
      .bills-card-title-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }

      /* Type badge */
      .bills-type-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.2rem 0.6rem;
        border-radius: 2rem;
        font-size: 0.68rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .bills-type-restaurant {
        background: #fffbeb;
        color: #92400e;
        border: 1px solid #fde68a;
      }
      .bills-type-retail {
        background: #f0f9ff;
        color: #075985;
        border: 1px solid #bae6fd;
      }
      .bills-type-source {
        background: #f8fafc;
        color: #475569;
        border: 1px solid #e2e8f0;
      }
      .bills-status-hold {
        background: #fffbeb;
        color: #92400e;
        border: 1px solid #fde68a;
      }
      .bills-status-draft {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
      }

      .bills-card-name {
        font-size: 1rem;
        font-weight: 700;
        color: #0f172a;
      }
      .bills-card-time {
        font-size: 0.75rem;
        color: #94a3b8;
      }

      /* Age badge */
      .bills-age-badge {
        display: inline-flex;
        align-items: center;
        padding: 0.1rem 0.45rem;
        border-radius: 2rem;
        font-size: 0.68rem;
        font-weight: 700;
      }
      .bills-age-fresh {
        background: #f0fdf4;
        color: #15803d;
      }
      .bills-age-warn {
        background: #fffbeb;
        color: #b45309;
      }
      .bills-age-old {
        background: #fef2f2;
        color: #dc2626;
      }

      /* Amount block */
      .bills-card-amount {
        text-align: right;
        flex-shrink: 0;
      }
      .bills-amount-label {
        font-size: 0.65rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #94a3b8;
      }
      .bills-amount-value {
        font-size: 1.55rem;
        font-weight: 900;
        color: #0f172a;
        line-height: 1.15;
      }

      /* Info row */
      .bills-card-info {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
        margin-top: 0.45rem;
        font-size: 0.8rem;
        color: #475569;
      }
      .bills-card-info span {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }

      /* Item pills row */
      .bills-card-items {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        flex-wrap: wrap;
        margin-top: 0.55rem;
      }
      .bills-items-count {
        font-size: 0.75rem;
        color: #64748b;
        font-weight: 600;
        margin-right: 0.2rem;
      }
      .bills-item-pill {
        display: inline-flex;
        align-items: center;
        padding: 0.15rem 0.55rem;
        border-radius: 0.45rem;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        font-size: 0.72rem;
        color: #334155;
        font-weight: 600;
      }
      .bills-item-more {
        font-size: 0.72rem;
        color: #94a3b8;
      }

      /* Action row */
      .bills-card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-top: 0.9rem;
        padding-top: 0.75rem;
        border-top: 1px solid #f0f4f2;
      }
      .bills-footer-left {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .bills-store-info {
        font-size: 0.72rem;
        color: #94a3b8;
      }

      .bills-resume-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.55rem 1.1rem;
        font-size: 0.85rem;
      }
      .bills-more-btn {
        width: 2.2rem;
        height: 2.2rem;
        border-radius: 0.6rem;
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      /* Action dropdown menu */
      .bills-action-menu-wrap {
        position: relative;
      }
      .ticket-action-menu {
        position: absolute;
        right: 0;
        top: calc(100% + 0.45rem);
        z-index: 30;
        display: grid;
        gap: 0.15rem;
        min-width: 13rem;
        padding: 0.4rem;
        border-radius: 1rem;
        border: 1px solid rgba(39, 105, 92, 0.12);
        background: rgba(255, 255, 255, 0.99);
        box-shadow: 0 16px 40px rgba(20, 46, 38, 0.16);
        backdrop-filter: blur(8px);
      }
      .ticket-action-menu-item {
        width: 100%;
        text-align: left;
        border-radius: 0.7rem;
        padding: 0.65rem 0.9rem;
        font-size: 0.85rem;
        font-weight: 600;
        color: #1e293b;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        transition: background 100ms;
      }
      .ticket-action-menu-item:hover {
        background: #f0fdf4;
        color: #15803d;
      }
      .ticket-action-menu-item-danger {
        color: #dc2626;
      }
      .ticket-action-menu-item-danger:hover {
        background: #fef2f2;
        color: #b91c1c;
      }
      .ticket-action-menu-divider {
        height: 1px;
        background: #f0f4f2;
        margin: 0.25rem 0.4rem;
      }

      /* ── Loading ── */
      .bills-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 3rem 1rem;
        color: #94a3b8;
        font-size: 0.9rem;
      }
      .bills-spinner {
        width: 1.25rem;
        height: 1.25rem;
        border: 2.5px solid #e2e8f0;
        border-top-color: #16a34a;
        border-radius: 50%;
        animation: bills-spin 0.7s linear infinite;
      }
      @keyframes bills-spin {
        to {
          transform: rotate(360deg);
        }
      }

      /* ── Empty state ── */
      .bills-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 4rem 1.5rem;
        border: 2px dashed #d1fae5;
        border-radius: 1.5rem;
        background: #f9fefb;
        text-align: center;
      }
      .bills-empty-icon {
        width: 4rem;
        height: 4rem;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #dcfce7;
        border-radius: 1.25rem;
        color: #16a34a;
      }
      .bills-empty-title {
        font-size: 1.05rem;
        font-weight: 700;
        color: #1e293b;
      }
      .bills-empty-sub {
        font-size: 0.85rem;
        color: #64748b;
        max-width: 22rem;
        line-height: 1.55;
      }

      /* ── Modal split items ── */
      .bills-split-item {
        display: grid;
        gap: 0.5rem;
        grid-template-columns: minmax(0, 1fr) 7rem;
        align-items: center;
      }

      @media (max-width: 640px) {
        .bills-filter-bar {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <div class="bills-page">
      <!-- ── Hero ── -->
      <section class="pos-section bills-hero">
        <div class="bills-hero-text">
          <div class="pos-label">{{ t('draftsale.kicker') }}</div>
          <h1 class="pos-heading">{{ t('draftsale.title') }}</h1>
          <p class="pos-subtitle">
            {{ t('draftsale.subtitle_before_link') }}
            <a routerLink="/salehistory" class="bills-salehistory-link">{{
              t('draftsale.sale_history')
            }}</a
            >.
          </p>
        </div>
        <div class="bills-hero-right">
          <div class="bills-hero-stats">
            <div class="bills-stat-chip bills-stat-value-chip">
              <span class="bills-stat-label">{{ t('draftsale.stats.total_value') }}</span>
              <span class="bills-stat-val"
                >{{ currencySymbol() }}{{ totalHeldValue() | number: '1.0-0' }}</span
              >
            </div>
            @if (holds().length) {
              <div class="bills-stat-chip bills-stat-count-chip">
                <span class="bills-stat-label">{{ t('draftsale.stats.visible') }}</span>
                <span class="bills-stat-val">{{ filteredHolds().length }}</span>
              </div>
            }
            @if (draftCount() > 0) {
              <div class="bills-stat-chip bills-stat-count-chip">
                <span class="bills-stat-label">{{ t('draftsale.stats.draft') }}</span>
                <span class="bills-stat-val">{{ draftCount() }}</span>
              </div>
            }
            @if (holdCount() > 0) {
              <div class="bills-stat-chip bills-stat-count-chip">
                <span class="bills-stat-label">{{ t('draftsale.stats.hold') }}</span>
                <span class="bills-stat-val">{{ holdCount() }}</span>
              </div>
            }
            @if (restaurantCount() > 0) {
              <div class="bills-stat-chip bills-stat-restaurant-chip">
                <span class="bills-stat-label">{{ t('draftsale.stats.restaurant') }}</span>
                <span class="bills-stat-val">{{ restaurantCount() }}</span>
              </div>
            }
            @if (retailCount() > 0) {
              <div class="bills-stat-chip bills-stat-retail-chip">
                <span class="bills-stat-label">{{ t('draftsale.stats.retail') }}</span>
                <span class="bills-stat-val">{{ retailCount() }}</span>
              </div>
            }
          </div>
          <div class="bills-hero-actions">
            <a routerLink="/salehistory" class="pos-secondary-button bills-salehistory-btn">
              <app-icon name="receipt_long" size="0.9rem" ariaHidden="true"></app-icon>
              {{ t('draftsale.sale_history') }}
            </a>
            <button
              class="pos-secondary-button"
              style="min-height:2.6rem;padding:0 0.85rem"
              (click)="reload()"
              [disabled]="loading()"
              [title]="t('common.refresh')"
            >
              <app-icon name="refresh" size="1.1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
        </div>
      </section>

      <!-- ── Filter bar ── -->
      <section class="pos-section bills-filter-bar">
        <input
          class="pos-input"
          [ngModel]="query()"
          (ngModelChange)="query.set($event)"
          [placeholder]="t('draftsale.search_placeholder')"
        />
        <div class="bills-chips">
          @for (chip of filterChips; track chip) {
            <button
              class="bills-chip"
              [class.bills-chip-active]="activeFilter() === chip.id"
              (click)="activeFilter.set(chip.id)"
            >
              {{ filterChipLabel(chip.id) }}
            </button>
          }
        </div>
      </section>

      <!-- ── Loading ── -->
      @if (loading()) {
        <div class="pos-section bills-loading">
          <div class="bills-spinner"></div>
          {{ t('draftsale.loading') }}
        </div>
      }

      <!-- ── Cards grid ── -->
      @if (!loading()) {
        <section class="pos-section bills-grid">
          @for (hold of filteredHolds(); track hold) {
            <article class="bills-card">
              <!-- Header: type badge + name + amount -->
              <div class="bills-card-header">
                <div class="bills-card-left">
                  <div class="bills-card-title-row">
                    <span
                      class="bills-type-badge"
                      [class.bills-type-restaurant]="ticketMode(hold) === 'RESTAURANT'"
                      [class.bills-type-retail]="ticketMode(hold) === 'RETAIL'"
                    >
                      <app-icon
                        [name]="ticketMode(hold) === 'RESTAURANT' ? 'restaurant' : 'shopping_bag'"
                        size="0.7rem"
                        ariaHidden="true"
                      ></app-icon>
                      {{ ticketMode(hold) }}
                    </span>
                    <span class="bills-type-badge bills-type-source">
                      {{ ticketSourceLabel(hold) }}
                    </span>
                    <span
                      class="bills-type-badge"
                      [class.bills-status-draft]="ticketStatus(hold) === 'DRAFT'"
                      [class.bills-status-hold]="ticketStatus(hold) !== 'DRAFT'"
                    >
                      {{ ticketStatus(hold) }}
                    </span>
                    <span class="bills-card-name">{{ ticketLabel(hold) }}</span>
                  </div>
                  <div class="bills-card-info">
                    @if (hold.tableName) {
                      <span>
                        <app-icon
                          name="table_restaurant"
                          size="0.8rem"
                          ariaHidden="true"
                        ></app-icon>
                        {{ t('draftsale.table') }} {{ hold.tableName }}
                      </span>
                    }
                    @if (hold.comment) {
                      <span>{{ hold.comment }}</span>
                    }
                    @if (hold.assignedEmployeeId) {
                      <span>
                        <app-icon name="person" size="0.8rem" ariaHidden="true"></app-icon>
                        {{ t('draftsale.staff') }} #{{ hold.assignedEmployeeId }}
                      </span>
                    }
                    <span class="bills-card-time">{{
                      hold.updatedAt | date: 'MMM d • h:mm a'
                    }}</span>
                    <span class="bills-age-badge" [ngClass]="ticketAgeClass(hold)">{{
                      ticketAgeLabel(hold)
                    }}</span>
                  </div>
                </div>
                <div class="bills-card-amount">
                  <div class="bills-amount-label">{{ t('draftsale.total') }}</div>
                  <div class="bills-amount-value">
                    {{ currencySymbol() }}{{ numberValue(hold.total) | number: '1.0-0' }}
                  </div>
                </div>
              </div>
              <!-- Item pills -->
              @if (hold.items.length) {
                <div class="bills-card-items">
                  <span class="bills-items-count"
                    >{{ hold.items.length }}
                    {{
                      hold.items.length === 1
                        ? t('draftsale.item_singular')
                        : t('draftsale.item_plural')
                    }}:</span
                  >
                  @for (item of hold.items.slice(0, 4); track item) {
                    <span class="bills-item-pill">
                      {{
                        item.product.nameKm || item.product.nameEn || t('draftsale.item_fallback')
                      }}
                      ×{{ item.qty }}
                    </span>
                  }
                  @if (hold.items.length > 4) {
                    <span class="bills-item-more"
                      >+{{ hold.items.length - 4 }} {{ t('draftsale.more') }}</span
                    >
                  }
                </div>
              }
              <!-- Footer: store info + actions -->
              <div class="bills-card-footer">
                <div class="bills-footer-left">
                  @if (hold.storeId || hold.terminalId) {
                    <span class="bills-store-info">
                      @if (hold.storeId) {
                        <span>{{ t('common.store') }} {{ hold.storeId }}</span>
                      }
                      @if (hold.storeId && hold.terminalId) {
                        <span> · </span>
                      }
                      @if (hold.terminalId) {
                        <span>{{ t('draftsale.terminal') }} {{ hold.terminalId }}</span>
                      }
                    </span>
                  }
                </div>
                <div style="display:flex;align-items:center;gap:0.5rem">
                  <button class="pos-button bills-resume-btn" (click)="openHold(hold)">
                    <app-icon name="point_of_sale" size="0.95rem" ariaHidden="true"></app-icon>
                    {{ resumeLabel(hold) }}
                  </button>
                  <div class="bills-action-menu-wrap">
                    <button
                      class="pos-secondary-button bills-more-btn ticket-action-trigger"
                      [attr.data-ticket-id]="hold.id"
                      (click)="toggleTicketActionMenu(hold.id)"
                      [title]="t('common.more_options')"
                    >
                      <app-icon name="more_vert" size="1.05rem" ariaHidden="true"></app-icon>
                    </button>
                    @if (actionMenuTicketId() === hold.id) {
                      <div class="ticket-action-menu">
                        @if (supportsTicketAction(hold, 'rename')) {
                          <button
                            class="ticket-action-menu-item"
                            (click)="openActionModal('rename', hold)"
                          >
                            <app-icon name="edit" size="0.85rem" ariaHidden="true"></app-icon>
                            {{ t('draftsale.actions.rename') }}
                          </button>
                        }
                        @if (supportsTicketAction(hold, 'move')) {
                          <button
                            class="ticket-action-menu-item"
                            (click)="openActionModal('move', hold)"
                          >
                            <app-icon name="swap_horiz" size="0.85rem" ariaHidden="true"></app-icon>
                            {{ t('draftsale.actions.move') }}
                          </button>
                        }
                        @if (supportsTicketAction(hold, 'merge')) {
                          <button
                            class="ticket-action-menu-item"
                            (click)="openActionModal('merge', hold)"
                          >
                            <app-icon
                              name="import_export"
                              size="0.85rem"
                              ariaHidden="true"
                            ></app-icon>
                            {{ t('draftsale.actions.merge') }}
                          </button>
                        }
                        @if (supportsTicketAction(hold, 'split')) {
                          <button
                            class="ticket-action-menu-item"
                            (click)="openActionModal('split', hold)"
                          >
                            <app-icon name="straighten" size="0.85rem" ariaHidden="true"></app-icon>
                            {{ t('draftsale.actions.split') }}
                          </button>
                        }
                        @if (supportsTicketAction(hold, 'transfer')) {
                          <button
                            class="ticket-action-menu-item"
                            (click)="openActionModal('transfer', hold)"
                          >
                            <app-icon name="person_add" size="0.85rem" ariaHidden="true"></app-icon>
                            {{ t('draftsale.actions.transfer') }}
                          </button>
                        }
                        @if (showsDeleteDivider(hold)) {
                          <div class="ticket-action-menu-divider"></div>
                        }
                        @if (supportsTicketAction(hold, 'delete')) {
                          <button
                            class="ticket-action-menu-item ticket-action-menu-item-danger"
                            (click)="openActionModal('delete', hold)"
                          >
                            <app-icon name="delete" size="0.85rem" ariaHidden="true"></app-icon>
                            {{ deleteActionLabel(hold) }}
                          </button>
                        }
                      </div>
                    }
                  </div>
                </div>
              </div>
            </article>
          }
          <!-- Empty state -->
          @if (!filteredHolds().length) {
            <div class="bills-empty">
              <div class="bills-empty-icon">
                <app-icon name="receipt_long" size="2rem" ariaHidden="true"></app-icon>
              </div>
              <div class="bills-empty-title">{{ t('draftsale.empty_title') }}</div>
              <div class="bills-empty-sub">
                @if (activeFilter() === 'ALL') {
                  {{ t('draftsale.empty_all_before_link') }}
                  <a routerLink="/salehistory" class="bills-salehistory-link">{{
                    t('draftsale.sale_history')
                  }}</a
                  >.
                }
                @if (activeFilter() !== 'ALL') {
                  {{ t('draftsale.empty_filtered_before') }}
                  <strong>{{ filterChipLabel(activeFilter()) }}</strong>
                  {{ t('draftsale.empty_filtered_after') }}
                }
              </div>
            </div>
          }
        </section>
      }
    </div>

    <!-- ── Action modal ── -->
    @if (actionModal()) {
      <div class="pos-modal">
        <div class="pos-modal-card max-w-2xl">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="pos-label">{{ t('draftsale.ticket_action') }}</div>
              <div class="text-lg font-semibold" style="color:#0f172a">
                {{ actionModalTitle() }}
              </div>
              <div class="text-sm" style="color:#64748b">
                {{ actionModal()!.hold.displayName || actionModal()!.hold.code }}
              </div>
            </div>
            <button
              class="pos-secondary-button"
              style="min-height:2.4rem;padding:0 0.85rem"
              (click)="closeActionModal()"
            >
              <app-icon name="close" size="1rem" ariaHidden="true"></app-icon>
            </button>
          </div>
          @if (actionModal(); as modal) {
            <div style="margin-top:1.25rem;display:grid;gap:1rem">
              @if (modal.type === 'rename') {
                <div>
                  <label class="pos-label">{{ t('draftsale.labels.ticket_name') }}</label>
                  <input
                    class="pos-input"
                    style="margin-top:0.5rem"
                    [(ngModel)]="actionForm.name"
                    [placeholder]="t('draftsale.placeholders.ticket_name')"
                  />
                </div>
              }
              @if (modal.type === 'move') {
                <div>
                  <label class="pos-label">{{
                    t('draftsale.labels.predefined_ticket_slot')
                  }}</label>
                  <select
                    class="pos-input"
                    style="margin-top:0.5rem"
                    [(ngModel)]="actionForm.predefinedTicketId"
                  >
                    @for (slot of availablePredefinedTickets(modal.hold); track slot) {
                      <option [ngValue]="slot.id">{{ slot.name }} (#{{ slot.id }})</option>
                    }
                  </select>
                </div>
              }
              @if (modal.type === 'merge') {
                <div>
                  <label class="pos-label">{{ t('draftsale.labels.target_ticket') }}</label>
                  <select
                    class="pos-input"
                    style="margin-top:0.5rem"
                    [(ngModel)]="actionForm.targetTicketId"
                  >
                    @for (candidate of mergeCandidates(modal.hold); track candidate) {
                      <option [ngValue]="candidate.id">
                        {{ ticketLabel(candidate) }} · {{ currencySymbol()
                        }}{{ numberValue(candidate.total) | number: '1.0-0' }}
                      </option>
                    }
                  </select>
                </div>
              }
              @if (modal.type === 'split') {
                <div>
                  <label class="pos-label">{{ t('draftsale.labels.new_ticket_name') }}</label>
                  <input
                    class="pos-input"
                    style="margin-top:0.5rem;margin-bottom:0.75rem"
                    [(ngModel)]="actionForm.name"
                    [placeholder]="t('draftsale.placeholders.split_ticket')"
                  />
                  <div
                    style="border-radius:1rem;border:1.5px solid #e2e8f0;background:#f8fafc;padding:1rem"
                  >
                    <div
                      style="font-size:0.82rem;font-weight:700;color:#334155;margin-bottom:0.75rem"
                    >
                      {{ t('draftsale.labels.select_quantities_to_move') }}
                    </div>
                    <div style="display:grid;gap:0.65rem">
                      @for (item of modal.hold.items; track item) {
                        <div class="bills-split-item">
                          <div>
                            <div style="font-weight:600;color:#0f172a;font-size:0.88rem">
                              {{
                                item.product.nameKm ||
                                  item.product.nameEn ||
                                  t('draftsale.item_fallback')
                              }}
                            </div>
                            <div style="font-size:0.72rem;color:#94a3b8">
                              {{ t('draftsale.line') }} #{{ item.id }} · {{ t('draftsale.qty') }}
                              {{ item.qty }}
                            </div>
                          </div>
                          <input
                            class="pos-input"
                            type="number"
                            min="0"
                            [max]="item.qty"
                            [ngModel]="splitQty(item.id)"
                            (ngModelChange)="updateSplitQty(item.id, $event, item.qty)"
                          />
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }
              @if (modal.type === 'transfer') {
                <div>
                  <label class="pos-label">{{ t('draftsale.labels.assign_employee') }}</label>
                  <select
                    class="pos-input"
                    style="margin-top:0.5rem"
                    [(ngModel)]="actionForm.employeeId"
                  >
                    <option [ngValue]="null">— {{ t('draftsale.unassigned') }} —</option>
                    @for (user of staffUsers(); track user) {
                      <option [ngValue]="user.id">{{ user.fullName }} (#{{ user.id }})</option>
                    }
                  </select>
                </div>
              }
              @if (modal.type === 'delete') {
                <div
                  style="border-radius:0.85rem;border:1.5px solid #fecaca;background:#fff5f5;padding:1rem;font-size:0.85rem;color:#dc2626;display:flex;align-items:flex-start;gap:0.6rem"
                >
                  <app-icon name="warning" size="1rem" ariaHidden="true"></app-icon>
                  {{ deleteWarningText(modal.hold) }}
                </div>
              }
            </div>
          }
          <div style="margin-top:1.5rem;display:flex;justify-content:flex-end;gap:0.5rem">
            <button class="pos-secondary-button" (click)="closeActionModal()">
              {{ t('common.cancel') }}
            </button>
            <button class="pos-button" [disabled]="submittingAction()" (click)="submitAction()">
              {{ submittingAction() ? t('common.saving') : actionSubmitLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class BillsPageComponent implements OnDestroy {
  private readonly openTicketsApi = '/api/pos/open-tickets';

  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private currency_svc: CurrencyService = inject(CurrencyService);
  private i18n = inject(I18nService);
  private productService = inject(ProductService);
  readonly currencySymbol = this.currency_svc.symbol;

  authSignal = authSignal;
  loading = signal(false);
  holds = signal<HeldTicket[]>([]);
  predefinedTickets = signal<PredefinedTicket[]>([]);
  staffUsers = signal<any[]>([]);
  query = signal('');
  activeFilter = signal<TicketFilter>('ALL');
  actionMenuTicketId = signal<number | null>(null);
  actionModal = signal<TicketActionState | null>(null);
  submittingAction = signal(false);
  splitSelections = signal<Record<string, number>>({});
  actionForm: {
    name: string;
    predefinedTicketId: number | null;
    targetTicketId: number | null;
    employeeId: number | null;
  } = {
    name: '',
    predefinedTicketId: null,
    targetTicketId: null,
    employeeId: null,
  };

  filterChips: Array<{ id: TicketFilter; label: string }> = [
    { id: 'ALL', label: 'All' },
    { id: 'DRAFT', label: 'Draft' },
    { id: 'HOLD', label: 'Hold' },
    { id: 'RESTAURANT', label: 'Restaurant' },
    { id: 'RETAIL', label: 'Retail' },
    { id: 'MINE', label: 'Mine' },
    { id: 'UNASSIGNED', label: 'Unassigned' },
  ];

  totalHeldValue = computed(() => this.holds().reduce((s, h) => s + this.numberValue(h.total), 0));
  draftCount = computed(() => this.holds().filter(h => this.ticketStatus(h) === 'DRAFT').length);
  holdCount = computed(() => this.holds().filter(h => this.ticketStatus(h) === 'HOLD').length);
  restaurantCount = computed(
    () => this.holds().filter(h => this.ticketMode(h) === 'RESTAURANT').length
  );
  retailCount = computed(() => this.holds().filter(h => this.ticketMode(h) === 'RETAIL').length);

  filteredHolds = computed(() => {
    const term = this.query().trim().toLowerCase();
    return this.holds().filter(hold => {
      if (!this.matchesFilter(hold, this.activeFilter())) return false;
      if (!term) return true;
      const haystack = [
        hold.code,
        hold.displayName,
        hold.tableName,
        hold.comment,
        hold.storeId,
        hold.terminalId,
        hold.status,
        ...hold.items.map(
          item =>
            item.product.nameKm ||
            item.product.nameEn ||
            item.product.sku ||
            item.product.barcode ||
            ''
        ),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  });

  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.currency_svc.load();
    this.route.queryParamMap.subscribe(params => {
      const query = params.get('q');
      const filter = params.get('filter') as TicketFilter | null;
      this.query.set(query?.trim() || '');
      this.activeFilter.set(this.isTicketFilter(filter) ? filter : 'ALL');
    });
    this.reload();
    this.loadStaffUsers();
    this.refreshTimer = setInterval(() => this.silentRefresh(), 30_000);
  }

  ngOnDestroy() {
    if (this.refreshTimer !== null) clearInterval(this.refreshTimer);
  }

  private silentRefresh() {
    this.loadDraftCards().subscribe({
      next: holds => {
        this.holds.set(holds);
        this.loadPredefinedTickets(holds);
      },
      error: () => {
        /* silent — don't show toast on background refresh */
      },
    });
  }

  reload() {
    this.loading.set(true);
    this.loadDraftCards().subscribe({
      next: holds => {
        this.holds.set(holds);
        this.loadPredefinedTickets(holds);
        this.loading.set(false);
      },
      error: () => {
        this.holds.set([]);
        this.loading.set(false);
        this.toast.error(this.t('draftsale.toast.load_failed'));
      },
    });
  }

  private loadDraftCards() {
    return forkJoin({
      openTickets: this.api
        .get<HeldTicket[]>(this.openTicketsApi)
        .pipe(catchError(() => of([] as HeldTicket[]))),
      draftSales: this.api
        .get<any[]>('/api/pos/sales?status=DRAFT')
        .pipe(catchError(() => of([] as any[]))),
      heldSales: this.api
        .get<any[]>('/api/pos/sales?status=HOLD')
        .pipe(catchError(() => of([] as any[]))),
    }).pipe(
      map(({ openTickets, draftSales, heldSales }) =>
        this.mergeHeldTickets(
          (openTickets || []).map(ticket => ({ ...ticket, sourceType: 'OPEN_TICKET' as const })),
          [...(draftSales || []), ...(heldSales || [])].map(sale => this.mapSaleToHeldTicket(sale))
        )
      )
    );
  }

  private isTicketFilter(value: string | null): value is TicketFilter {
    return (
      value === 'ALL' ||
      value === 'DRAFT' ||
      value === 'HOLD' ||
      value === 'RESTAURANT' ||
      value === 'RETAIL' ||
      value === 'MINE' ||
      value === 'UNASSIGNED'
    );
  }

  openHold(hold: HeldTicket) {
    this.router.navigate(['/pos'], { queryParams: { holdId: hold.id } });
  }

  openActionModal(type: TicketActionType, hold: HeldTicket) {
    this.actionMenuTicketId.set(null);
    this.actionModal.set({ type, hold });
    this.submittingAction.set(false);
    this.splitSelections.set({});
    this.actionForm = {
      name: hold.displayName || hold.code || '',
      predefinedTicketId:
        hold.predefinedTicketId || this.availablePredefinedTickets(hold)[0]?.id || null,
      targetTicketId: this.mergeCandidates(hold)[0]?.id || null,
      employeeId: hold.assignedEmployeeId || null,
    };
    setTimeout(() =>
      this.focusFirstMenuItem(
        '.pos-modal-card button, .pos-modal-card input, .pos-modal-card select, .pos-modal-card textarea'
      )
    );
  }

  closeActionModal() {
    this.actionModal.set(null);
    this.submittingAction.set(false);
    this.splitSelections.set({});
  }

  toggleTicketActionMenu(ticketId: number) {
    const next = this.actionMenuTicketId() === ticketId ? null : ticketId;
    this.actionMenuTicketId.set(next);
    if (next !== null) {
      setTimeout(() => this.focusFirstMenuItem('.ticket-action-menu .ticket-action-menu-item'));
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (!target.closest('.ticket-action-menu') && !target.closest('.ticket-action-trigger')) {
      this.actionMenuTicketId.set(null);
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  onDocumentEscape(event: KeyboardEvent) {
    if (this.actionModal()) {
      this.closeActionModal();
      event.preventDefault();
      return;
    }
    if (this.actionMenuTicketId() !== null) {
      this.focusTicketTrigger(this.actionMenuTicketId()!);
      this.actionMenuTicketId.set(null);
      event.preventDefault();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentMenuNavigation(event: KeyboardEvent) {
    if (this.actionModal()) {
      if (event.key === 'Tab') {
        if (
          this.handleTabTrap(
            event,
            '.pos-modal-card button, .pos-modal-card input, .pos-modal-card select, .pos-modal-card textarea'
          )
        ) {
          return;
        }
      }
      return;
    }
    if (this.actionMenuTicketId() === null) {
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      return;
    }
    const items = this.getFocusableMenuItems('.ticket-action-menu .ticket-action-menu-item');
    if (!items.length) {
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    let index = items.findIndex(item => item === active);

    switch (event.key) {
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = items.length - 1;
        break;
      case 'ArrowUp':
        index = index <= 0 ? items.length - 1 : index - 1;
        break;
      default:
        index = index === -1 || index === items.length - 1 ? 0 : index + 1;
        break;
    }

    items[index]?.focus();
    event.preventDefault();
  }

  actionModalTitle() {
    const modal = this.actionModal();
    const type = modal?.type;
    switch (type) {
      case 'rename':
        return this.t('draftsale.actions.rename_ticket');
      case 'move':
        return this.t('draftsale.actions.move_ticket');
      case 'merge':
        return this.t('draftsale.actions.merge_ticket');
      case 'split':
        return this.t('draftsale.actions.split_ticket');
      case 'transfer':
        return this.t('draftsale.actions.transfer_ticket');
      case 'delete':
        return this.isOpenTicketRecord(modal!.hold)
          ? this.t('draftsale.actions.delete_ticket')
          : this.t('draftsale.actions.void_sale');
      default:
        return this.t('draftsale.ticket_action');
    }
  }

  actionSubmitLabel() {
    const modal = this.actionModal();
    const type = modal?.type;
    switch (type) {
      case 'rename':
        return this.t('draftsale.actions.save_name');
      case 'move':
        return this.t('draftsale.actions.move_ticket');
      case 'merge':
        return this.t('draftsale.actions.merge_ticket');
      case 'split':
        return this.t('draftsale.actions.create_split');
      case 'transfer':
        return this.t('draftsale.actions.assign_ticket');
      case 'delete':
        return this.isOpenTicketRecord(modal!.hold)
          ? this.t('draftsale.actions.delete_ticket')
          : this.t('draftsale.actions.void_sale');
      default:
        return this.t('common.save');
    }
  }

  splitQty(lineId: string) {
    return this.splitSelections()[lineId] || 0;
  }

  updateSplitQty(lineId: string, value: any, maxQty: number) {
    const parsed = Number(value);
    const safeQty = Number.isFinite(parsed) ? Math.min(Math.max(0, parsed), maxQty) : 0;
    this.splitSelections.set({ ...this.splitSelections(), [lineId]: safeQty });
  }

  submitAction() {
    const modal = this.actionModal();
    if (!modal || this.submittingAction()) return;

    switch (modal.type) {
      case 'rename':
        this.submitRename(modal.hold);
        return;
      case 'move':
        this.submitMove(modal.hold);
        return;
      case 'merge':
        this.submitMerge(modal.hold);
        return;
      case 'split':
        this.submitSplit(modal.hold);
        return;
      case 'transfer':
        this.submitTransfer(modal.hold);
        return;
      case 'delete':
        this.submitDelete(modal.hold);
        return;
      default:
        return;
    }
  }

  availablePredefinedTickets(hold: HeldTicket) {
    return this.predefinedTickets()
      .filter(ticket => ticket.active)
      .filter(ticket => ticket.storeId === hold.storeId || !hold.storeId);
  }

  mergeCandidates(hold: HeldTicket) {
    return this.holds().filter(candidate => candidate.id !== hold.id);
  }

  ticketMode(hold: HeldTicket): 'RESTAURANT' | 'RETAIL' {
    return hold.tableName || hold.predefinedTicketId ? 'RESTAURANT' : 'RETAIL';
  }

  ticketStatus(hold: HeldTicket): 'DRAFT' | 'HOLD' {
    return hold.status === 'HOLD' ? 'HOLD' : 'DRAFT';
  }

  ticketSourceLabel(hold: HeldTicket): string {
    return this.isOpenTicketRecord(hold) ? this.t('draftsale.ticket') : this.t('draftsale.sale');
  }

  ticketLabel(hold: HeldTicket): string {
    return hold.displayName || hold.code || `#${hold.id}`;
  }

  resumeLabel(hold: HeldTicket): string {
    return this.ticketStatus(hold) === 'HOLD'
      ? this.t('draftsale.actions.resume_hold')
      : this.t('draftsale.actions.resume_draft');
  }

  deleteActionLabel(hold: HeldTicket): string {
    return this.isOpenTicketRecord(hold)
      ? this.t('draftsale.actions.delete_ticket')
      : this.t('draftsale.actions.void_sale');
  }

  deleteWarningText(hold: HeldTicket): string {
    return this.isOpenTicketRecord(hold)
      ? this.t('draftsale.delete_warning_ticket')
      : this.t('draftsale.delete_warning_sale');
  }

  isOpenTicketRecord(hold: HeldTicket): boolean {
    return hold.sourceType !== 'SALE';
  }

  supportsTicketAction(hold: HeldTicket, action: TicketActionType): boolean {
    if (this.isOpenTicketRecord(hold)) {
      return true;
    }
    return action === 'delete';
  }

  showsDeleteDivider(hold: HeldTicket): boolean {
    return (
      this.supportsTicketAction(hold, 'delete') &&
      (this.supportsTicketAction(hold, 'rename') ||
        this.supportsTicketAction(hold, 'move') ||
        this.supportsTicketAction(hold, 'merge') ||
        this.supportsTicketAction(hold, 'split') ||
        this.supportsTicketAction(hold, 'transfer'))
    );
  }

  private mapSaleToHeldTicket(sale: any): HeldTicket {
    return {
      id: Number(sale.id),
      code: sale.invoiceNumber || sale.displayName || `#${sale.id}`,
      status: sale.status || 'DRAFT',
      total: this.numberValue(sale.grandTotal),
      createdAt: sale.createdAt || sale.orderDate || new Date().toISOString(),
      updatedAt: sale.endDate || sale.createdAt || sale.orderDate || new Date().toISOString(),
      items: (sale.lines || []).map((line: any, index: number) => ({
        id: String(line.id ?? `sale_${sale.id}_line_${index}`),
        qty: this.numberValue(line.quantity) || 1,
        discount: this.numberValue(line.lineDiscount),
        unitPrice: this.numberValue(line.unitPrice),
        note: line.note,
        product: {
          id: Number(line.productId ?? 0),
          sku: line.productSku ?? '',
          barcode: line.productBarcode ?? '',
          nameEn: line.productNameEn ?? '',
          nameKm: line.productNameKm ?? '',
          price: this.numberValue(line.unitPrice),
        },
      })),
      tableName: sale.tableNumber || null,
      shiftId: sale.shiftId ?? null,
      cashierId: null,
      displayName: sale.displayName || sale.invoiceNumber || null,
      comment: sale.note || null,
      sourceType: 'SALE',
    };
  }

  private mergeHeldTickets(openTickets: HeldTicket[], saleDrafts: HeldTicket[]): HeldTicket[] {
    const merged = new Map<number, HeldTicket>();
    for (const sale of saleDrafts) {
      merged.set(sale.id, sale);
    }
    for (const ticket of openTickets) {
      merged.set(ticket.id, {
        ...(merged.get(ticket.id) || {}),
        ...ticket,
      });
    }
    return Array.from(merged.values()).sort(
      (left, right) =>
        new Date(right.updatedAt || right.createdAt).getTime() -
        new Date(left.updatedAt || left.createdAt).getTime()
    );
  }

  numberValue(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  ticketAgeLabel(hold: HeldTicket): string {
    const ms = Date.now() - new Date(hold.updatedAt).getTime();
    const mins = Math.floor(ms / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} h`;
    return `${Math.floor(hrs / 24)} d`;
  }

  ticketAgeClass(hold: HeldTicket): string {
    const mins = Math.floor((Date.now() - new Date(hold.updatedAt).getTime()) / 60_000);
    if (mins >= 120) return 'bills-age-old';
    if (mins >= 60) return 'bills-age-warn';
    return 'bills-age-fresh';
  }

  private submitRename(hold: HeldTicket) {
    const name = this.actionForm.name.trim();
    if (!name) {
      this.toast.error(this.t('draftsale.toast.ticket_name_required'));
      return;
    }
    this.submittingAction.set(true);
    this.api
      .patch<HeldTicket>(
        `${this.openTicketsApi}/${hold.id}`,
        this.toUpsertRequest(hold, { displayName: name })
      )
      .subscribe({
        next: () => this.finishAction(this.t('draftsale.toast.ticket_renamed')),
        error: err => this.handleActionError(err, this.t('draftsale.toast.rename_failed')),
      });
  }

  private submitMove(hold: HeldTicket) {
    if (!this.actionForm.predefinedTicketId) {
      this.toast.error(this.t('draftsale.toast.select_predefined_slot'));
      return;
    }
    this.submittingAction.set(true);
    this.api
      .post(`${this.openTicketsApi}/${hold.id}/move`, {
        targetPredefinedTicketId: this.actionForm.predefinedTicketId,
      })
      .subscribe({
        next: () => this.finishAction(this.t('draftsale.toast.ticket_moved')),
        error: err => this.handleActionError(err, this.t('draftsale.toast.move_failed')),
      });
  }

  private submitMerge(hold: HeldTicket) {
    if (!this.actionForm.targetTicketId) {
      this.toast.error(this.t('draftsale.toast.select_target_ticket'));
      return;
    }
    this.submittingAction.set(true);
    this.api
      .post(`${this.openTicketsApi}/merge`, {
        targetTicketId: this.actionForm.targetTicketId,
        sourceTicketIds: [hold.id],
        idempotencyKey: `merge_${hold.id}_${this.actionForm.targetTicketId}_${Date.now()}`,
      })
      .subscribe({
        next: () => this.finishAction(this.t('draftsale.toast.ticket_merged')),
        error: err => this.handleActionError(err, this.t('draftsale.toast.merge_failed')),
      });
  }

  private submitSplit(hold: HeldTicket) {
    const name = this.actionForm.name.trim();
    const items = hold.items
      .map(item => ({ lineId: Number(item.id), qty: this.splitQty(item.id) }))
      .filter(item => Number.isFinite(item.lineId) && item.qty > 0);

    if (!name) {
      this.toast.error(this.t('draftsale.toast.split_name_required'));
      return;
    }
    if (!items.length) {
      this.toast.error(this.t('draftsale.toast.choose_split_qty'));
      return;
    }

    this.submittingAction.set(true);
    this.api
      .post(`${this.openTicketsApi}/${hold.id}/split`, {
        idempotencyKey: `split_${hold.id}_${Date.now()}`,
        targets: [{ newTicketName: name, items }],
      })
      .subscribe({
        next: () => this.finishAction(this.t('draftsale.toast.ticket_split')),
        error: err => this.handleActionError(err, this.t('draftsale.toast.split_failed')),
      });
  }

  private submitTransfer(hold: HeldTicket) {
    this.submittingAction.set(true);
    this.api
      .post(`${this.openTicketsApi}/${hold.id}/assign`, {
        assignedEmployeeId: this.actionForm.employeeId,
      })
      .subscribe({
        next: () => this.finishAction(this.t('draftsale.toast.ticket_transferred')),
        error: err => this.handleActionError(err, this.t('draftsale.toast.transfer_failed')),
      });
  }

  private submitDelete(hold: HeldTicket) {
    this.submittingAction.set(true);
    const request$ = this.isOpenTicketRecord(hold)
      ? this.api.delete(`${this.openTicketsApi}/${hold.id}`)
      : this.api.put(`/api/pos/sales/${hold.id}/void`, {
          reason: this.t('draftsale.toast.deleted_reason'),
        });
    request$.subscribe({
      next: () => {
        this.productService.notifyCatalogChanged();
        this.finishAction(this.t('draftsale.toast.ticket_deleted'));
      },
      error: err => this.handleActionError(err, this.t('draftsale.toast.delete_failed')),
    });
  }

  private finishAction(message: string) {
    this.toast.success(message);
    this.closeActionModal();
    this.reload();
  }

  private handleActionError(err: any, fallback: string) {
    this.submittingAction.set(false);
    this.toast.error(err?.error?.message || fallback);
  }

  t(key: string): string {
    return this.i18n.t(key);
  }

  filterChipLabel(filter: TicketFilter): string {
    const keyMap: Record<TicketFilter, string> = {
      ALL: 'common.all',
      DRAFT: 'draftsale.filters.draft',
      HOLD: 'draftsale.filters.hold',
      RESTAURANT: 'draftsale.filters.restaurant',
      RETAIL: 'draftsale.filters.retail',
      MINE: 'draftsale.filters.mine',
      UNASSIGNED: 'draftsale.filters.unassigned',
    };
    return this.t(keyMap[filter]);
  }

  private loadPredefinedTickets(holds: HeldTicket[]) {
    const storeId = holds.find(hold => hold.storeId)?.storeId;
    if (!storeId) {
      this.predefinedTickets.set([]);
      return;
    }
    this.api
      .get<PredefinedTicket[]>(`/api/pos/predefined-tickets?storeId=${encodeURIComponent(storeId)}`)
      .subscribe({
        next: res => this.predefinedTickets.set(res || []),
        error: () => this.predefinedTickets.set([]),
      });
  }

  private loadStaffUsers() {
    this.api.get<any[]>('/api/users').subscribe({
      next: res => this.staffUsers.set((res || []).filter(user => user.active !== false)),
      error: () => this.staffUsers.set([]),
    });
  }

  private focusFirstMenuItem(selector: string) {
    this.getFocusableMenuItems(selector)[0]?.focus();
  }

  private focusTicketTrigger(ticketId: number) {
    document
      .querySelector<HTMLElement>(`.ticket-action-trigger[data-ticket-id="${ticketId}"]`)
      ?.focus();
  }

  private getFocusableMenuItems(selector: string): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter(item => !item.hasAttribute('disabled'))
      .filter(item => item.tabIndex !== -1);
  }

  private handleTabTrap(event: KeyboardEvent, selector: string): boolean {
    const items = this.getFocusableMenuItems(selector);
    if (!items.length) {
      return false;
    }
    const active = document.activeElement as HTMLElement | null;
    const currentIndex = items.findIndex(item => item === active);

    if (event.shiftKey) {
      if (currentIndex <= 0) {
        items[items.length - 1]?.focus();
        event.preventDefault();
        return true;
      }
      return false;
    }

    if (currentIndex === -1 || currentIndex === items.length - 1) {
      items[0]?.focus();
      event.preventDefault();
      return true;
    }
    return false;
  }

  private matchesFilter(hold: HeldTicket, filter: TicketFilter): boolean {
    const currentUserId = this.authSignal().user?.id;
    switch (filter) {
      case 'DRAFT':
        return this.ticketStatus(hold) === 'DRAFT';
      case 'HOLD':
        return this.ticketStatus(hold) === 'HOLD';
      case 'RESTAURANT':
        return this.ticketMode(hold) === 'RESTAURANT';
      case 'RETAIL':
        return this.ticketMode(hold) === 'RETAIL';
      case 'UNASSIGNED':
        return !hold.assignedEmployeeId;
      case 'MINE':
        return (
          !!currentUserId &&
          (hold.cashierId === currentUserId || hold.assignedEmployeeId === currentUserId)
        );
      default:
        return true;
    }
  }

  private toUpsertRequest(
    hold: HeldTicket,
    overrides: Partial<{ displayName: string; comment: string }>
  ) {
    return {
      id: hold.id,
      status: hold.status,
      tableName: hold.tableName,
      storeId: hold.storeId,
      terminalId: hold.terminalId,
      shiftId: hold.shiftId,
      cashierId: hold.cashierId,
      displayName: overrides.displayName ?? hold.displayName,
      comment: overrides.comment ?? hold.comment,
      assignedEmployeeId: hold.assignedEmployeeId,
      predefinedTicketId: hold.predefinedTicketId,
      version: 0,
      items: hold.items.map(item => ({
        lineId: Number(item.id),
        qty: item.qty,
        unitPrice: item.unitPrice,
        discount: item.discount,
        note: item.note,
        product: {
          id: item.product.id,
          sku: item.product.sku,
          barcode: item.product.barcode,
          nameEn: item.product.nameEn,
          nameKm: item.product.nameKm,
          price: item.product.price,
        },
      })),
    };
  }
}
