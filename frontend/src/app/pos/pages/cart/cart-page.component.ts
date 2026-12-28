/**
 * Cart Page Component
 * Main shopping cart page showing all items and total
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Cart, CartItem, AddItemRequest, UpdateItemRequest } from '../../models/cart.model';
import { CartService } from '../../services/cart.service';
import { CartItemComponent } from '../../components/cart-item/cart-item.component';
import { CartSummaryComponent } from '../../components/cart-summary/cart-summary.component';

@Component({
    selector: 'app-cart-page',
    imports: [
        CommonModule,
        CartItemComponent,
        CartSummaryComponent
    ],
    templateUrl: './cart-page.component.html',
    styleUrls: ['./cart-page.component.css']
})
export class CartPageComponent implements OnInit, OnDestroy {
  cart$!: Observable<Cart>;
  loading$ = new Observable<boolean>();
  error$!: Observable<string | null>;

  currentCart: Cart | null = null;
  isLoading = false;
  errorMessage: string | null = null;

  private destroy$ = new Subject<void>();

  constructor(private cartService: CartService) {}

  ngOnInit(): void {
    // Load cart from route params or session
    // For now, show empty state
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onRemoveItem(itemId: number): void {
    if (this.currentCart) {
      this.isLoading = true;
      this.cartService
        .removeItemFromCart(this.currentCart.id!, itemId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            if (this.currentCart) {
              this.currentCart.items = this.currentCart.items.filter(
                (item) => item.id !== itemId
              );
            }
            this.isLoading = false;
          },
          error: (err) => {
            this.errorMessage = err.message;
            this.isLoading = false;
          }
        });
    }
  }

  onUpdateQuantity(itemId: number, quantity: number): void {
    if (this.currentCart) {
      this.isLoading = true;
      this.cartService
        .updateCartItem(this.currentCart.id!, itemId, { quantity })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (updatedItem) => {
            if (this.currentCart) {
              const item = this.currentCart.items.find((i) => i.id === itemId);
              if (item) {
                item.quantity = updatedItem.quantity;
                item.totalPrice = updatedItem.totalPrice;
              }
            }
            this.isLoading = false;
          },
          error: (err) => {
            this.errorMessage = err.message;
            this.isLoading = false;
          }
        });
    }
  }

  onClearCart(): void {
    if (this.currentCart && confirm('Are you sure you want to clear the cart?')) {
      this.isLoading = true;
      this.cartService
        .clearCart(this.currentCart.id!)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            if (this.currentCart) {
              this.currentCart.items = [];
            }
            this.isLoading = false;
          },
          error: (err) => {
            this.errorMessage = err.message;
            this.isLoading = false;
          }
        });
    }
  }

  onCheckout(): void {
    if (this.currentCart) {
      this.isLoading = true;
      this.cartService
        .checkoutCart(this.currentCart.id!)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.currentCart = null;
            this.isLoading = false;
            // Navigate to order confirmation or success page
          },
          error: (err) => {
            this.errorMessage = err.message;
            this.isLoading = false;
          }
        });
    }
  }

  trackByItemId(index: number, item: any): any {
    return item.id;
  }
}
