/**
 * Cart Service
 * Provides HTTP communication with backend cart API
 */

import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  Cart,
  CartItem,
  CartCheckoutResponse,
  CreateCartRequest,
  AddItemRequest,
  UpdateItemRequest
} from '../models/cart.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly apiUrl = `${environment.apiUrl}/carts`;

  constructor(private http: HttpClient) {}

  /**
   * Create a new shopping cart
   */
  createCart(request: CreateCartRequest): Observable<Cart> {
    return this.http.post<Cart>(this.apiUrl, request).pipe(
      catchError((error) => this.handleError(error))
    );
  }

  /**
   * Get cart by ID
   */
  getCart(cartId: number): Observable<Cart> {
    return this.http.get<Cart>(`${this.apiUrl}/${cartId}`).pipe(
      catchError((error) => this.handleError(error))
    );
  }

  /**
   * Add item to cart
   */
  addItemToCart(
    cartId: number,
    request: AddItemRequest
  ): Observable<CartItem> {
    return this.http
      .post<CartItem>(`${this.apiUrl}/${cartId}/items`, request)
      .pipe(catchError((error) => this.handleError(error)));
  }

  /**
   * Update cart item quantity
   */
  updateCartItem(
    cartId: number,
    itemId: number,
    request: UpdateItemRequest
  ): Observable<CartItem> {
    return this.http
      .put<CartItem>(`${this.apiUrl}/${cartId}/items/${itemId}`, request)
      .pipe(catchError((error) => this.handleError(error)));
  }

  /**
   * Remove item from cart
   */
  removeItemFromCart(cartId: number, itemId: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${cartId}/items/${itemId}`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  /**
   * Clear all items from cart
   */
  clearCart(cartId: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiUrl}/${cartId}`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  /**
   * Checkout cart (complete purchase)
   */
  checkoutCart(cartId: number): Observable<CartCheckoutResponse> {
    return this.http
      .post<CartCheckoutResponse>(`${this.apiUrl}/${cartId}/checkout`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  /**
   * Handle HTTP errors
   */
  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';

    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = error.error.message;
    } else {
      // Server-side error
      errorMessage = error.error?.message || error.statusText || errorMessage;
    }

    console.error('Cart API Error:', errorMessage);
    return throwError(() => new Error(errorMessage));
  }
}
