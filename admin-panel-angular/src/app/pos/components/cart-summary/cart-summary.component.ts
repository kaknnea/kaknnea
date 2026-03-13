/**
 * Cart Summary Component
 * Displays totals and checkout button
 */

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Cart } from '../../models/cart.model';

@Component({
  selector: 'app-cart-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cart-summary.component.html',
  styleUrls: ['./cart-summary.component.css']
})
export class CartSummaryComponent {
  @Input() cart!: Cart | null;
  @Output() clearCart = new EventEmitter<void>();
  @Output() checkout = new EventEmitter<void>();

  // Computed properties for summary
  get subtotal(): number {
    if (!this.cart || !this.cart.items) return 0;
    return this.cart.items.reduce((sum, item) => {
      return sum + (item.unitPrice * item.quantity);
    }, 0);
  }

  get totalDiscount(): number {
    if (!this.cart || !this.cart.items) return 0;
    return this.cart.items.reduce((sum, item) => {
      return sum + item.discountAmount;
    }, 0);
  }

  get tax(): number {
    // Assuming 10% tax on subtotal
    return this.subtotal * 0.1;
  }

  get total(): number {
    return this.cart?.totalAmount || 0;
  }

  get itemCount(): number {
    return this.cart?.itemCount || 0;
  }

  get isEmptyCart(): boolean {
    return !this.cart || this.cart.items.length === 0;
  }

  onCheckout(): void {
    if (!this.isEmptyCart) {
      this.checkout.emit();
    }
  }

  onClear(): void {
    this.clearCart.emit();
  }
}
