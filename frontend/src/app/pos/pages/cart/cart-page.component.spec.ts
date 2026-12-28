/**
 * Cart Page Component Unit Tests
 * Covers rendering states, mobile layout, and interaction behaviour.
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { CartPageComponent } from './cart-page.component';
import { CartService } from '../../services/cart.service';
import { Cart, CartItem, CartStatus } from '../../models/cart.model';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

// ─── Shared fixtures ──────────────────────────────────────────────────────────

const mockItem: CartItem = {
  id: 1,
  productId: 100,
  productNameEn: 'Espresso',
  productNameKm: 'កាហ្វេ',
  productSku: 'ESP-001',
  quantity: 2,
  unitPrice: 3.50,
  discountAmount: 0,
  totalPrice: 7.00,
  subtotal: 7.00,
};

const mockCart: Cart = {
  id: 1,
  customerId: 1,
  customerNameEn: 'Walk-in Customer',
  customerNameKm: 'អតិថិជន',
  status: CartStatus.ACTIVE,
  totalAmount: 7.00,
  itemCount: 2,
  items: [mockItem],
};

// ─── Mock service ─────────────────────────────────────────────────────────────

class MockCartService {
  removeItemFromCart = jasmine.createSpy('removeItemFromCart').and.returnValue(of({}));
  updateCartItem = jasmine.createSpy('updateCartItem').and.returnValue(of(mockItem));
  clearCart = jasmine.createSpy('clearCart').and.returnValue(of({}));
  checkoutCart = jasmine.createSpy('checkoutCart').and.returnValue(of({ success: true }));
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('CartPageComponent', () => {
  let component: CartPageComponent;
  let fixture: ComponentFixture<CartPageComponent>;
  let cartService: MockCartService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [CartPageComponent],
    providers: [{ provide: CartService, useClass: MockCartService }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
}).compileComponents();

    fixture = TestBed.createComponent(CartPageComponent);
    component = fixture.componentInstance;
    cartService = TestBed.inject(CartService) as unknown as MockCartService;
    fixture.detectChanges();
  });

  // ── Creation ────────────────────────────────────────────────────────────────

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ── Empty state ─────────────────────────────────────────────────────────────

  it('should show empty-cart state when currentCart is null', () => {
    component.currentCart = null;
    fixture.detectChanges();
    const empty = fixture.nativeElement.querySelector('.empty-cart-card');
    expect(empty).toBeTruthy();
  });

  it('should show empty-cart state when cart has no items', () => {
    component.currentCart = { ...mockCart, items: [] };
    fixture.detectChanges();
    const empty = fixture.nativeElement.querySelector('.empty-cart-card');
    expect(empty).toBeTruthy();
  });

  it('should NOT show cart content grid when cart is empty', () => {
    component.currentCart = null;
    fixture.detectChanges();
    const grid = fixture.nativeElement.querySelector('.cart-content-grid');
    expect(grid).toBeFalsy();
  });

  // ── Loading state ───────────────────────────────────────────────────────────

  it('should show loading state when isLoading is true', () => {
    component.isLoading = true;
    fixture.detectChanges();
    const spinner = fixture.nativeElement.querySelector('.loading-card');
    expect(spinner).toBeTruthy();
  });

  it('should hide loading card when isLoading is false', () => {
    component.isLoading = false;
    fixture.detectChanges();
    const spinner = fixture.nativeElement.querySelector('.loading-card');
    expect(spinner).toBeFalsy();
  });

  // ── Error state ─────────────────────────────────────────────────────────────

  it('should show error card when errorMessage is set', () => {
    component.errorMessage = 'Something went wrong';
    fixture.detectChanges();
    const errorCard = fixture.nativeElement.querySelector('.error-card');
    expect(errorCard).toBeTruthy();
    expect(errorCard.textContent).toContain('Something went wrong');
  });

  it('should NOT show error card when errorMessage is null', () => {
    component.errorMessage = null;
    fixture.detectChanges();
    const errorCard = fixture.nativeElement.querySelector('.error-card');
    expect(errorCard).toBeFalsy();
  });

  // ── Cart content ────────────────────────────────────────────────────────────

  it('should render cart content grid when cart has items', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    const grid = fixture.nativeElement.querySelector('.cart-content-grid');
    expect(grid).toBeTruthy();
  });

  it('should display customer name in order details', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    const infoCard = fixture.nativeElement.querySelector('.info-card');
    expect(infoCard.textContent).toContain('Walk-in Customer');
  });

  it('should display cart status badge', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('.status-badge');
    expect(badge).toBeTruthy();
    expect(badge.textContent.trim()).toBe('ACTIVE');
  });

  it('should display item count in items card header', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    const count = fixture.nativeElement.querySelector('.item-count');
    expect(count.textContent).toContain('1 items');
  });

  // ── No duplicate action buttons ─────────────────────────────────────────────

  it('should render exactly one set of action buttons (no duplicates)', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    // The old quick-actions buttons are removed; only app-cart-summary renders them
    const quickActions = fixture.nativeElement.querySelector('.quick-actions');
    expect(quickActions).toBeFalsy();
  });

  it('should contain app-cart-summary in the summary card', () => {
    component.currentCart = mockCart;
    fixture.detectChanges();
    const summaryComponent = fixture.nativeElement.querySelector('app-cart-summary');
    expect(summaryComponent).toBeTruthy();
  });

  // ── Mobile layout ───────────────────────────────────────────────────────────

  it('should not overflow horizontally on a 375px mobile viewport', () => {
    component.currentCart = mockCart;
    fixture.nativeElement.style.width = '375px';
    fixture.nativeElement.style.overflow = 'hidden';
    fixture.detectChanges();
    const scrollWidth = fixture.nativeElement.scrollWidth;
    const clientWidth = fixture.nativeElement.clientWidth;
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1); // 1px tolerance
  });

  it('should not overflow horizontally on a 320px mobile viewport', () => {
    component.currentCart = mockCart;
    fixture.nativeElement.style.width = '320px';
    fixture.nativeElement.style.overflow = 'hidden';
    fixture.detectChanges();
    expect(fixture.nativeElement.scrollWidth).toBeLessThanOrEqual(
      fixture.nativeElement.clientWidth + 1
    );
  });

  // ── trackByItemId ───────────────────────────────────────────────────────────

  it('trackByItemId should return item.id', () => {
    const result = component.trackByItemId(0, mockItem);
    expect(result).toBe(1);
  });

  it('trackByItemId should handle item with no id', () => {
    const itemNoId = { ...mockItem, id: undefined };
    const result = component.trackByItemId(0, itemNoId);
    expect(result).toBeUndefined();
  });

  // ── onRemoveItem ────────────────────────────────────────────────────────────

  it('onRemoveItem should call cartService.removeItemFromCart', () => {
    component.currentCart = mockCart;
    component.onRemoveItem(1);
    expect(cartService.removeItemFromCart).toHaveBeenCalledWith(1, 1);
  });

  it('onRemoveItem should filter out the removed item on success', () => {
    component.currentCart = { ...mockCart, items: [mockItem] };
    component.onRemoveItem(1);
    expect(component.currentCart!.items.length).toBe(0);
  });

  it('onRemoveItem should set errorMessage on failure', () => {
    cartService.removeItemFromCart.and.returnValue(
      throwError(() => new Error('Network error'))
    );
    component.currentCart = mockCart;
    component.onRemoveItem(1);
    expect(component.errorMessage).toBe('Network error');
    expect(component.isLoading).toBeFalse();
  });

  it('onRemoveItem should do nothing when currentCart is null', () => {
    component.currentCart = null;
    component.onRemoveItem(1);
    expect(cartService.removeItemFromCart).not.toHaveBeenCalled();
  });

  // ── onUpdateQuantity ────────────────────────────────────────────────────────

  it('onUpdateQuantity should call cartService.updateCartItem', () => {
    component.currentCart = mockCart;
    component.onUpdateQuantity(1, 5);
    expect(cartService.updateCartItem).toHaveBeenCalledWith(1, 1, { quantity: 5 });
  });

  it('onUpdateQuantity should update item quantity on success', () => {
    const updatedItem = { ...mockItem, quantity: 5, totalPrice: 17.50 };
    cartService.updateCartItem.and.returnValue(of(updatedItem));
    component.currentCart = { ...mockCart, items: [{ ...mockItem }] };
    component.onUpdateQuantity(1, 5);
    expect(component.currentCart!.items[0].quantity).toBe(5);
  });

  it('onUpdateQuantity should set errorMessage on failure', () => {
    cartService.updateCartItem.and.returnValue(
      throwError(() => new Error('Update failed'))
    );
    component.currentCart = mockCart;
    component.onUpdateQuantity(1, 5);
    expect(component.errorMessage).toBe('Update failed');
    expect(component.isLoading).toBeFalse();
  });

  // ── onCheckout ──────────────────────────────────────────────────────────────

  it('onCheckout should call cartService.checkoutCart', () => {
    component.currentCart = mockCart;
    component.onCheckout();
    expect(cartService.checkoutCart).toHaveBeenCalledWith(1);
  });

  it('onCheckout should clear currentCart on success', () => {
    component.currentCart = mockCart;
    component.onCheckout();
    expect(component.currentCart).toBeNull();
  });

  it('onCheckout should set errorMessage on failure', () => {
    cartService.checkoutCart.and.returnValue(
      throwError(() => new Error('Checkout failed'))
    );
    component.currentCart = mockCart;
    component.onCheckout();
    expect(component.errorMessage).toBe('Checkout failed');
    expect(component.isLoading).toBeFalse();
  });

  it('onCheckout should do nothing when currentCart is null', () => {
    component.currentCart = null;
    component.onCheckout();
    expect(cartService.checkoutCart).not.toHaveBeenCalled();
  });

  // ── Cleanup ─────────────────────────────────────────────────────────────────

  it('should complete destroy$ on ngOnDestroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');
    component.ngOnDestroy();
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });
});
