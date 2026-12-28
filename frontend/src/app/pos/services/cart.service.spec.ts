/**
 * Cart Service Unit Tests
 */

import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CartService } from './cart.service';
import { Cart, CartItem, CartStatus, AddItemRequest, UpdateItemRequest } from '../models/cart.model';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CartService', () => {
  let service: CartService;
  let httpMock: HttpTestingController;
  const apiUrl = 'http://localhost:8080/api/carts';

  beforeEach(() => {
    TestBed.configureTestingModule({
    imports: [],
    providers: [CartService, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
});
    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('createCart', () => {
    it('should POST to /api/carts and return a new cart', (done) => {
      const request = { customerId: 1 };
      const mockCart: Cart = {
        id: 1,
        customerId: 1,
        customerNameEn: 'John Doe',
        customerNameKm: 'ចន ដូ',
        status: CartStatus.ACTIVE,
        totalAmount: 0,
        itemCount: 0,
        items: []
      };

      service.createCart(request).subscribe((cart) => {
        expect(cart).toEqual(mockCart);
        done();
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      req.flush(mockCart);
    });
  });

  describe('getCart', () => {
    it('should GET cart by ID', (done) => {
      const cartId = 1;
      const mockCart: Cart = {
        id: cartId,
        customerId: 1,
        customerNameEn: 'John Doe',
        customerNameKm: 'ចន ដូ',
        status: CartStatus.ACTIVE,
        totalAmount: 50,
        itemCount: 2,
        items: []
      };

      service.getCart(cartId).subscribe((cart) => {
        expect(cart.id).toBe(cartId);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockCart);
    });
  });

  describe('addItemToCart', () => {
    it('should POST item to cart', (done) => {
      const cartId = 1;
      const request: AddItemRequest = { productId: 100, quantity: 2 };
      const mockItem: CartItem = {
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
      };

      service.addItemToCart(cartId, request).subscribe((item) => {
        expect(item.quantity).toBe(2);
        expect(item.totalPrice).toBe(20);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}/items`);
      expect(req.request.method).toBe('POST');
      req.flush(mockItem);
    });
  });

  describe('updateCartItem', () => {
    it('should PUT updated item quantity', (done) => {
      const cartId = 1;
      const itemId = 1;
      const request: UpdateItemRequest = { quantity: 5 };
      const mockItem: CartItem = {
        id: itemId,
        productId: 100,
        productNameEn: 'Product A',
        productNameKm: 'ផលិតផល ក',
        productSku: 'PROD-001',
        quantity: 5,
        unitPrice: 10,
        discountAmount: 0,
        totalPrice: 50,
        subtotal: 50
      };

      service.updateCartItem(cartId, itemId, request).subscribe((item) => {
        expect(item.quantity).toBe(5);
        expect(item.totalPrice).toBe(50);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}/items/${itemId}`);
      expect(req.request.method).toBe('PUT');
      req.flush(mockItem);
    });
  });

  describe('removeItemFromCart', () => {
    it('should DELETE item from cart', (done) => {
      const cartId = 1;
      const itemId = 1;

      service.removeItemFromCart(cartId, itemId).subscribe(() => {
        expect(true).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}/items/${itemId}`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });
  });

  describe('clearCart', () => {
    it('should DELETE entire cart', (done) => {
      const cartId = 1;

      service.clearCart(cartId).subscribe(() => {
        expect(true).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });
  });

  describe('checkoutCart', () => {
    it('should POST checkout request', (done) => {
      const cartId = 1;
      const mockResponse = {
        cartId,
        status: CartStatus.COMPLETED,
        totalAmount: 100,
        itemCount: 5,
        completedAt: new Date().toISOString(),
        message: 'Cart checked out successfully'
      };

      service.checkoutCart(cartId).subscribe((response) => {
        expect(response.status).toBe(CartStatus.COMPLETED);
        done();
      });

      const req = httpMock.expectOne(`${apiUrl}/${cartId}/checkout`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('error handling', () => {
    it('should handle HTTP errors gracefully', (done) => {
      service.getCart(999).subscribe({
        error: (error) => {
          expect(error).toBeTruthy();
          done();
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.error(new ErrorEvent('Network error'), { status: 404 });
    });
  });
});
