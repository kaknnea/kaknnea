import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SaleService } from '../../pos/services/sale.service';
import { ShiftService } from '../../pos/services/shift.service';
import { ProductService } from '../../pos/services/product.service';
import { ApiService } from '../../core/services/api.service';
import { authSignal } from '../../core/auth/auth.store';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.css'],
})
export class DashboardPageComponent implements OnInit {
  private saleService = inject(SaleService);
  private shiftService = inject(ShiftService);
  private productService = inject(ProductService);
  private apiService = inject(ApiService);

  // Reactive signals
  todaysSales = signal(0);
  todaysTransactions = signal(0);
  totalCustomers = signal(0);
  lowStockItems = signal(0);
  recentSales = signal<any[]>([]);
  popularProducts = signal<any[]>([]);
  currentShift = signal<any>(null);

  // UI state
  currentDate = new Date();

  ngOnInit() {
    this.loadDashboardData();
  }

  private loadDashboardData() {
    // Load total customers
    this.apiService.get('/api/customers').subscribe((customers: any) => {
      this.totalCustomers.set(customers.totalElements || 0);
    });

    // Load today's sales and transactions
    this.saleService.getTodaysSales().subscribe((salesData: any) => {
      this.todaysSales.set(salesData.total || 0);
      this.todaysTransactions.set(salesData.count || 0);
    });

    // Load recent sales
    this.saleService.getRecentSales(5).subscribe((sales: any) => {
      this.recentSales.set(sales.content || []);
    });

    // Load popular products
    this.productService.getPopularProducts(5).subscribe((products: any) => {
      this.popularProducts.set(products || []);
    });

    // Load current shift
    this.shiftService.getCurrentShift().subscribe((shift: any) => {
      this.currentShift.set(shift);
    });

    // Load low stock items
    this.productService.getLowStockItems().subscribe((items: any) => {
      this.lowStockItems.set(items.length || 0);
    });
  }

  // User and greeting methods
  getCurrentUserName(): string {
    const user = authSignal();
    return user?.user?.fullName || 'User';
  }

  getGreetingMessage(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  // Sales trend methods
  getSalesTrendClass(): string {
    // Mock trend - in real app, compare with yesterday
    return 'positive';
  }

  getSalesTrendIcon(): string {
    return '↗️';
  }

  getSalesTrendValue(): string {
    return '12.5';
  }

  // Shift methods
  getShiftStatusClass(): string {
    const shift = this.currentShift();
    if (!shift) return 'status-inactive';
    return shift.status === 'OPEN' ? 'status-active' : 'status-inactive';
  }

  getShiftStatusText(): string {
    const shift = this.currentShift();
    if (!shift) return 'No Shift';
    return shift.status === 'OPEN' ? 'Active' : 'Closed';
  }

  getShiftDuration(): string {
    const shift = this.currentShift();
    if (!shift || !shift.openedAt) return '0h 0m';

    const openedAt = new Date(shift.openedAt);
    const now = new Date();
    const diffMs = now.getTime() - openedAt.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    return `${diffHours}h ${diffMinutes}m`;
  }

  getShiftProgress(): number {
    // Mock progress - in real app, calculate based on target hours
    return 65;
  }

  getExpectedCash(): number {
    const shift = this.currentShift();
    if (!shift) return 0;
    return (shift.openingCash || 0) + (shift.salesTotal || 0);
  }

  // Sale methods
  getSaleTypeEmoji(sale: any): string {
    switch (sale.orderMode) {
      case 'DINE_IN': return '🍽️';
      case 'TAKEAWAY': return '📦';
      case 'DELIVERY': return '🚗';
      default: return '🛒';
    }
  }

  getOrderModeText(mode: string): string {
    switch (mode) {
      case 'DINE_IN': return 'Dine-in';
      case 'TAKEAWAY': return 'Takeaway';
      case 'DELIVERY': return 'Delivery';
      default: return 'Sale';
    }
  }

  getPaymentMethodIcon(method: string): string {
    switch (method?.toLowerCase()) {
      case 'cash': return '💵';
      case 'card': return '💳';
      case 'qr': return '📱';
      default: return '💰';
    }
  }

  // Product methods
  trackByProductId(index: number, product: any): any {
    return product.id;
  }

  trackBySaleId(index: number, sale: any): any {
    return sale.id;
  }
}