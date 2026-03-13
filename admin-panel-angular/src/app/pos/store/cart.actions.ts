/**
 * Cart Store Actions
 * NgRx actions for cart state management
 */

import { createAction, props } from '@ngrx/store';
import {
  Cart,
  CartItem,
  CartStatus,
  CreateCartRequest,
  AddItemRequest,
  UpdateItemRequest,
  CartCheckoutResponse
} from '../models/cart.model';

// Load Cart
export const loadCart = createAction(
  '[Cart] Load Cart',
  props<{ cartId: number }>()
);

export const loadCartSuccess = createAction(
  '[Cart] Load Cart Success',
  props<{ cart: Cart }>()
);

export const loadCartFailure = createAction(
  '[Cart] Load Cart Failure',
  props<{ error: string }>()
);

// Create Cart
export const createCart = createAction(
  '[Cart] Create Cart',
  props<{ request: CreateCartRequest }>()
);

export const createCartSuccess = createAction(
  '[Cart] Create Cart Success',
  props<{ cart: Cart }>()
);

export const createCartFailure = createAction(
  '[Cart] Create Cart Failure',
  props<{ error: string }>()
);

// Add Item to Cart
export const addItemToCart = createAction(
  '[Cart] Add Item to Cart',
  props<{ cartId: number; request: AddItemRequest }>()
);

export const addItemToCartSuccess = createAction(
  '[Cart] Add Item to Cart Success',
  props<{ cartItem: CartItem }>()
);

export const addItemToCartFailure = createAction(
  '[Cart] Add Item to Cart Failure',
  props<{ error: string }>()
);

// Update Cart Item
export const updateCartItem = createAction(
  '[Cart] Update Cart Item',
  props<{ cartId: number; itemId: number; request: UpdateItemRequest }>()
);

export const updateCartItemSuccess = createAction(
  '[Cart] Update Cart Item Success',
  props<{ cartItem: CartItem }>()
);

export const updateCartItemFailure = createAction(
  '[Cart] Update Cart Item Failure',
  props<{ error: string }>()
);

// Remove Item from Cart
export const removeItemFromCart = createAction(
  '[Cart] Remove Item from Cart',
  props<{ cartId: number; itemId: number }>()
);

export const removeItemFromCartSuccess = createAction(
  '[Cart] Remove Item from Cart Success',
  props<{ itemId: number }>()
);

export const removeItemFromCartFailure = createAction(
  '[Cart] Remove Item from Cart Failure',
  props<{ error: string }>()
);

// Clear Cart
export const clearCart = createAction(
  '[Cart] Clear Cart',
  props<{ cartId: number }>()
);

export const clearCartSuccess = createAction(
  '[Cart] Clear Cart Success'
);

export const clearCartFailure = createAction(
  '[Cart] Clear Cart Failure',
  props<{ error: string }>()
);

// Checkout
export const checkoutCart = createAction(
  '[Cart] Checkout Cart',
  props<{ cartId: number }>()
);

export const checkoutCartSuccess = createAction(
  '[Cart] Checkout Cart Success',
  props<{ response: CartCheckoutResponse }>()
);

export const checkoutCartFailure = createAction(
  '[Cart] Checkout Cart Failure',
  props<{ error: string }>()
);

// Set Active Cart
export const setActiveCart = createAction(
  '[Cart] Set Active Cart',
  props<{ cart: Cart | null }>()
);

// Reset Cart State
export const resetCart = createAction('[Cart] Reset Cart State');
