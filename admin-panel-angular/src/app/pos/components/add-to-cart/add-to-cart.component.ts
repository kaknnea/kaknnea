/**
 * Add to Cart Component
 * Button and dialog for adding products to shopping cart
 */

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';
import { AddItemRequest, Cart } from '../../models/cart.model';

@Component({
  selector: 'app-add-to-cart',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-to-cart.component.html',
  styleUrls: ['./add-to-cart.component.css']
})
export class AddToCartComponent {
  @Input() cartId!: number;
  @Input() productId!: number;
  @Input() productName!: string;
  @Input() price!: number;
  @Output() addedToCart = new EventEmitter<void>();

  quantity: number = 1;
  showDialog: boolean = false;
  errorMessage: string = '';
  isLoading: boolean = false;

  constructor(private cartService: CartService) {}

  openAddDialog(): void {
    this.quantity = 1;
    this.errorMessage = '';
    this.showDialog = true;
  }

  closeDialog(): void {
    this.showDialog = false;
    this.errorMessage = '';
  }

  onAddToCart(): void {
    if (this.quantity <= 0) {
      this.errorMessage = 'Quantity must be greater than 0';
      return;
    }

    if (this.quantity > 10000) {
      this.errorMessage = 'Quantity cannot exceed 10,000';
      return;
    }

    if (!this.cartId) {
      this.errorMessage = 'No active cart. Please create a cart first.';
      return;
    }

    this.isLoading = true;
    const request: AddItemRequest = {
      productId: this.productId,
      quantity: this.quantity
    };

    this.cartService.addItemToCart(this.cartId, request).subscribe({
      next: () => {
        this.closeDialog();
        this.addedToCart.emit();
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.message || 'Failed to add item to cart';
        this.isLoading = false;
      }
    });
  }

  incrementQuantity(): void {
    if (this.quantity < 10000) {
      this.quantity++;
    }
  }

  decrementQuantity(): void {
    if (this.quantity > 1) {
      this.quantity--;
    }
  }
}
