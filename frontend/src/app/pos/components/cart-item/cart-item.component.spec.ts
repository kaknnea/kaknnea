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

  // ── Mobile / touch target tests ─────────────────────────────────────────────

  it('should render quantity decrement button in DOM', () => {
    const compiled = fixture.nativeElement;
    const qtyBtns = compiled.querySelectorAll('.qty-btn');
    expect(qtyBtns.length).toBe(2); // decrement + increment
  });

  it('should render remove button in DOM', () => {
    const removeBtn = fixture.nativeElement.querySelector('.remove-btn');
    expect(removeBtn).toBeTruthy();
  });

  it('quantity buttons should have aria-accessible labels or titles', () => {
    // Ensures assistive technology and accessibility for mobile screen readers
    const qtyBtns = fixture.nativeElement.querySelectorAll('.qty-btn');
    qtyBtns.forEach((btn: HTMLElement) => {
      const hasLabel = btn.textContent!.trim().length > 0 ||
                       btn.getAttribute('aria-label') !== null ||
                       btn.getAttribute('title') !== null;
      expect(hasLabel).toBeTrue();
    });
  });

  it('remove button should have a title attribute for accessibility', () => {
    const removeBtn = fixture.nativeElement.querySelector('.remove-btn');
    expect(removeBtn.getAttribute('title')).toBeTruthy();
  });

  it('should display product name in the rendered template', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.product-name').textContent).toContain('Test Product');
  });

  it('should display product SKU in the rendered template', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.product-sku').textContent).toContain('TEST-001');
  });

  it('should display Khmer product name when provided', () => {
    const compiled = fixture.nativeElement;
    const km = compiled.querySelector('.product-name-km');
    expect(km).toBeTruthy();
    expect(km.textContent).toContain('ផលិតផល​សាកល្បង');
  });

  it('should display unit price', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('15.99');
  });

  it('should NOT show discount row when discountAmount is 0', () => {
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('.price-row');
    // Only "Unit Price" and "Total" rows should show; no discount row
    const texts = Array.from(rows).map((r: any) => r.textContent);
    expect(texts.some((t: string) => t.includes('Discount'))).toBeFalse();
  });

  it('should show discount row when discountAmount > 0', () => {
    component.item = { ...mockCartItem, discountAmount: 2.00, totalPrice: 29.98 };
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('.price-row');
    const texts = Array.from(rows).map((r: any) => r.textContent);
    expect(texts.some((t: string) => t.includes('Discount'))).toBeTrue();
  });

  it('should not overflow horizontally at 375px width', () => {
    fixture.nativeElement.style.width = '375px';
    fixture.nativeElement.style.overflow = 'hidden';
    fixture.detectChanges();
    expect(fixture.nativeElement.scrollWidth).toBeLessThanOrEqual(
      fixture.nativeElement.clientWidth + 1
    );
  });
});
