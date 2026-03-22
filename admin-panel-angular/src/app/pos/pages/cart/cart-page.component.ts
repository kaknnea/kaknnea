import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Cart } from '../../models/cart.model';
import { CartService } from '../../services/cart.service';
import { CartItemComponent } from '../../components/cart-item/cart-item.component';
import { CartSummaryComponent } from '../../components/cart-summary/cart-summary.component';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CommonModule, CartItemComponent, CartSummaryComponent],
  templateUrl: './cart-page.component.html',
  styleUrls: ['./cart-page.component.css']
})
export class CartPageComponent implements OnInit, OnDestroy {
  currentCart: Cart | null = null;
  isLoading = false;
  errorMessage: string | null = null;
  showClearConfirm = signal(false);

  private destroy$ = new Subject<void>();

  constructor(private cartService: CartService) {}

  ngOnInit(): void {}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onRemoveItem(itemId: number): void {
    if (!this.currentCart) return;
    this.isLoading = true;
    this.cartService
      .removeItemFromCart(this.currentCart.id!, itemId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          if (this.currentCart) {
            this.currentCart.items = this.currentCart.items.filter(item => item.id !== itemId);
          }
          this.isLoading = false;
        },
        error: (err) => {
          this.errorMessage = err.message;
          this.isLoading = false;
        }
      });
  }

  onUpdateQuantity(itemId: number, quantity: number): void {
    if (!this.currentCart) return;
    this.isLoading = true;
    this.cartService
      .updateCartItem(this.currentCart.id!, itemId, { quantity })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (updatedItem) => {
          if (this.currentCart) {
            const item = this.currentCart.items.find(i => i.id === itemId);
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

  onClearCart(): void {
    if (!this.currentCart) return;
    this.showClearConfirm.set(true);
  }

  confirmClearCart(): void {
    this.showClearConfirm.set(false);
    if (!this.currentCart) return;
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

  onCheckout(): void {
    if (!this.currentCart) return;
    this.isLoading = true;
    this.cartService
      .checkoutCart(this.currentCart.id!)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.currentCart = null;
          this.isLoading = false;
        },
        error: (err) => {
          this.errorMessage = err.message;
          this.isLoading = false;
        }
      });
  }

  trackByItemId(_: number, item: any): number {
    return item.id;
  }
}
