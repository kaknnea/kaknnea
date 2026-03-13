/**
 * Cart Item Component
 * Displays individual cart items with quantity and price
 */

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartItem } from '../../models/cart.model';

@Component({
  selector: 'app-cart-item',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cart-item.component.html',
  styleUrls: ['./cart-item.component.css']
})
export class CartItemComponent {
  @Input() item!: CartItem;
  @Output() removeItem = new EventEmitter<number>();
  @Output() updateQuantity = new EventEmitter<number>();

  quantity: number = 0;

  ngOnInit(): void {
    this.quantity = this.item.quantity;
  }

  ngOnChanges(): void {
    this.quantity = this.item.quantity;
  }

  onQuantityChange(): void {
    if (this.quantity > 0 && this.quantity <= 10000) {
      this.updateQuantity.emit(this.quantity);
    }
  }

  onRemove(): void {
    if (this.item.id) {
      this.removeItem.emit(this.item.id);
    }
  }

  incrementQuantity(): void {
    if (this.quantity < 10000) {
      this.quantity++;
      this.onQuantityChange();
    }
  }

  decrementQuantity(): void {
    if (this.quantity > 1) {
      this.quantity--;
      this.onQuantityChange();
    }
  }

  getSubtotal(): number {
    return this.item.unitPrice * this.item.quantity;
  }

  getDiscount(): number {
    return this.item.discountAmount;
  }

  getTotal(): number {
    return this.item.totalPrice;
  }
}
