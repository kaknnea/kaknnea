import { Component, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';
import { ShiftService } from '../services/shift.service';
import { SaleService, Sale } from '../services/sale.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-transactions-page',
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrls: ['./transactions-page.component.css'],
  template: `
    <div class="transactions-page-container">
      <!-- Header Section -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-info">
            <h1 class="page-title">📊 Transaction History</h1>
            <p class="page-subtitle">View and manage all sales transactions</p>
          </div>
          <div class="header-stats">
            <div class="stat-card">
              <div class="stat-icon">🧾</div>
              <div class="stat-info">
                <div class="stat-value">{{ filteredSales().length }}</div>
                <div class="stat-label">Total Transactions</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Search and Filters -->
        <div class="search-section">
          <div class="search-input-wrapper">
            <div class="search-icon">🔍</div>
            <input
              type="text"
              class="search-input"
              placeholder="Search by invoice number or cashier..."
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
            />
          </div>
          <div class="filter-buttons">
            <button class="filter-btn active">All</button>
            <button class="filter-btn">Today</button>
            <button class="filter-btn">This Week</button>
            <button class="filter-btn">This Month</button>
          </div>
        </div>
      </div>

      <!-- Transactions Grid -->
      @if (filteredSales().length > 0) {
        <div class="transactions-grid">
          @for (sale of filteredSales(); track trackBySaleId(i, sale); let i = $index) {
            <div class="transaction-card" [routerLink]="['/invoice', sale.id]">
              <div class="card-header">
                <div class="invoice-info">
                  <div class="invoice-number">{{ sale.invoiceNumber }}</div>
                  <div class="transaction-date">{{ sale.createdAt | date: 'short' }}</div>
                </div>
                <div class="status-badge" [ngClass]="getStatusClass(sale.status)">
                  <span class="status-icon">{{ getStatusIcon(sale.status) }}</span>
                  <span class="status-text">{{ sale.status }}</span>
                </div>
              </div>
              <div class="card-content">
                <div class="customer-info">
                  <div class="customer-label">Customer</div>
                  <div class="customer-name">{{ sale.customerName || 'Walk-in Customer' }}</div>
                </div>
                <div class="amount-section">
                  <div class="amount-row">
                    <span class="amount-label">Total:</span>
                    <span class="amount-value total">៛ {{ sale.grandTotal | number }}</span>
                  </div>
                  <div class="amount-row">
                    <span class="amount-label">Paid:</span>
                    <span class="amount-value paid">៛ {{ sale.paidAmount | number }}</span>
                  </div>
                  @if (sale.grandTotal - sale.paidAmount > 0) {
                    <div class="amount-row">
                      <span class="amount-label">Balance:</span>
                      <span class="amount-value balance"
                        >៛ {{ sale.grandTotal - sale.paidAmount | number }}</span
                      >
                    </div>
                  }
                </div>
              </div>
              <div class="card-actions">
                <button class="action-btn primary" [routerLink]="['/invoice', sale.id]">
                  <span class="btn-icon">🧾</span>
                  View Receipt
                </button>
                <button class="action-btn secondary">
                  <span class="btn-icon">📱</span>
                  Send Receipt
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Empty State -->
      @if (filteredSales().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">📊</div>
          <h3 class="empty-title">No transactions found</h3>
          <p class="empty-subtitle">Try adjusting your search or filter criteria</p>
          <button class="reset-btn" (click)="search.set('')">Clear Search</button>
        </div>
      }

      <!-- Receipt Preview Modal (if needed) -->
      @if (receipt()) {
        <div class="receipt-preview-modal">
          <div class="modal-content">
            <div class="modal-header">
              <h3>Receipt Preview</h3>
              <button class="close-btn" (click)="receipt.set(null)">×</button>
            </div>
            <div class="receipt-content">
              <div class="text-sm font-semibold">{{ receipt()?.businessName }}</div>
              <div class="mt-2 text-sm">Sale #{{ receipt()?.saleId }}</div>
              <div class="mt-2 text-sm">Total: {{ receipt()?.grandTotal }}</div>
              <div class="mt-2 text-xs text-slate-500">{{ receipt()?.footer }}</div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class TransactionsPageComponent {
  shiftService = inject(ShiftService);
  saleService = inject(SaleService);
  apiBase = (window as any).__env?.apiUrl || 'http://localhost:8080';
  receipt = signal<any>(null);
  saleId = signal('');
  search = signal('');

  constructor() {
    // Load all sales
    this.saleService.loadAll();
  }

  loadReceipt() {
    const id = this.saleId();
    if (!id) return;
    fetch(`/api/pos/sales/${id}/receipt`)
      .then(r => r.json())
      .then(res => this.receipt.set(res));
  }

  filteredSales = computed(() => {
    const q = this.search().toLowerCase();
    return this.saleService
      .sales()
      .filter(
        (sale: Sale) =>
          sale.invoiceNumber?.toLowerCase().includes(q) ||
          sale.cashierName?.toLowerCase().includes(q)
      );
  });

  getStatusClass(status: string): string {
    switch (status) {
      case 'PAID':
        return 'status-paid';
      case 'CREDIT':
        return 'status-credit';
      case 'VOID':
        return 'status-void';
      case 'REFUNDED':
        return 'status-refunded';
      default:
        return 'status-default';
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'PAID':
        return '✅';
      case 'CREDIT':
        return '⏳';
      case 'VOID':
        return '❌';
      case 'REFUNDED':
        return '↩️';
      default:
        return '📄';
    }
  }

  trackBySaleId(index: number, sale: Sale): any {
    return sale.id;
  }
}
