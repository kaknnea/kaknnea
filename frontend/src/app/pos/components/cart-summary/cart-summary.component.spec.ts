/**
 * Cart Summary Component Unit Tests
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CartSummaryComponent } from './cart-summary.component';
import { Cart, CartItem, CartStatus } from '../../models/cart.model';

describe('CartSummaryComponent', () => {
  let component: CartSummaryComponent;
  let fixture: ComponentFixture<CartSummaryComponent>;

  const mockCartItems: CartItem[] = [
    {
      id: 1,
      productId: 100,
      productNameEn: 'Product A',
      productNameKm: 'ផលិតផល ក',
      productSku: 'PROD-001',
      quantity: 2,
      unitPrice: 10,
      discountAmount: 0,
      totalPrice: 20,
      subtotal: 20
    },
    {
      id: 2,
      productId: 101,
      productNameEn: 'Product B',
      productNameKm: 'ផលិតផល ខ',
      productSku: 'PROD-002',
      quantity: 1,
      unitPrice: 15,
      discountAmount: 5,
      totalPrice: 10,
      subtotal: 15
    }
  ];

  const mockCart: Cart = {
    id: 1,
    customerId: 1,
    customerNameEn: 'John Doe',
    customerNameKm: 'ចន ដូ',
    status: CartStatus.ACTIVE,
    totalAmount: 30,
    itemCount: 3,
    items: mockCartItems
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartSummaryComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CartSummaryComponent);
    component = fixture.componentInstance;
    component.cart = mockCart;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should calculate subtotal correctly', () => {
    const subtotal = component.subtotal;
    expect(subtotal).toBe(35); // (10*2) + (15*1)
  });

  it('should calculate total discount correctly', () => {
    const discount = component.totalDiscount;
    expect(discount).toBe(5); // 5 from Product B
  });

  it('should calculate tax at 10%', () => {
    const tax = component.tax;
    expect(tax).toBe(3.5); // 35 * 0.1
  });

  it('should return cart total', () => {
    const total = component.total;
    expect(total).toBe(30);
  });

  it('should return item count', () => {
    const count = component.itemCount;
    expect(count).toBe(3);
  });

  it('should identify empty cart', () => {
    component.cart = null;
    expect(component.isEmptyCart).toBe(true);
  });

  it('should identify non-empty cart', () => {
    expect(component.isEmptyCart).toBe(false);
  });

  it('should emit checkout event', (done) => {
    component.checkout.subscribe(() => {
      expect(true).toBe(true);
      done();
    });
    component.onCheckout();
  });

  it('should not emit checkout for empty cart', (done) => {
    component.cart = null;
    let emitted = false;
    component.checkout.subscribe(() => {
      emitted = true;
    });
    component.onCheckout();
    
    setTimeout(() => {
      expect(emitted).toBe(false);
      done();
    }, 100);
  });

  it('should emit clearCart event', (done) => {
    component.clearCart.subscribe(() => {
      expect(true).toBe(true);
      done();
    });
    component.onClear();
  });
});
