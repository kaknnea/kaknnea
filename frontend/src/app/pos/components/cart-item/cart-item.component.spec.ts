/**
 * Cart Item Component Unit Tests
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CartItemComponent } from './cart-item.component';
import { CartItem } from '../../models/cart.model';

describe('CartItemComponent', () => {
  let component: CartItemComponent;
  let fixture: ComponentFixture<CartItemComponent>;

  const mockCartItem: CartItem = {
    id: 1,
    productId: 100,
    productNameEn: 'Test Product',
    productNameKm: 'ផលិតផល​សាកល្បង',
    productSku: 'TEST-001',
    quantity: 2,
    unitPrice: 15.99,
    discountAmount: 0,
    totalPrice: 31.98,
    subtotal: 31.98
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartItemComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CartItemComponent);
    component = fixture.componentInstance;
    component.item = mockCartItem;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display product information', () => {
    expect(component.item.productNameEn).toBe('Test Product');
    expect(component.item.productSku).toBe('TEST-001');
  });

  it('should initialize quantity from item', () => {
    expect(component.quantity).toBe(2);
  });

  it('should calculate subtotal correctly', () => {
    const subtotal = component.getSubtotal();
    expect(subtotal).toBe(31.98); // 15.99 * 2
  });

  it('should return discount amount', () => {
    const discount = component.getDiscount();
    expect(discount).toBe(0);
  });

  it('should return total price', () => {
    const total = component.getTotal();
    expect(total).toBe(31.98);
  });

  it('should increment quantity', () => {
    component.incrementQuantity();
    expect(component.quantity).toBe(3);
  });

  it('should decrement quantity', () => {
    component.decrementQuantity();
    expect(component.quantity).toBe(1);
  });

  it('should not decrement quantity below 1', () => {
    component.quantity = 1;
    component.decrementQuantity();
    expect(component.quantity).toBe(1);
  });

  it('should not increment quantity above 10000', () => {
    component.quantity = 10000;
    component.incrementQuantity();
    expect(component.quantity).toBe(10000);
  });

  it('should emit removeItem event with item ID', (done) => {
    component.removeItem.subscribe((itemId) => {
      expect(itemId).toBe(1);
      done();
    });
    component.onRemove();
  });

  it('should emit updateQuantity event', (done) => {
    component.quantity = 5;
    component.updateQuantity.subscribe((qty) => {
      expect(qty).toBe(5);
      done();
    });
    component.onQuantityChange();
  });

  it('should not emit updateQuantity for invalid quantity', (done) => {
    component.quantity = 0;
    let emitted = false;
    component.updateQuantity.subscribe(() => {
      emitted = true;
    });
    component.onQuantityChange();
    
    setTimeout(() => {
      expect(emitted).toBe(false);
      done();
    }, 100);
  });
});
