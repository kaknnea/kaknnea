/**
 * Cart Store Selectors
 * Selects data from cart state for components
 */

import { createFeatureSelector, createSelector } from '@ngrx/store';
import { CartState, Cart, CartItem } from '../models/cart.model';

export const selectCartState = createFeatureSelector<CartState>('cart');

export const selectActiveCart = createSelector(
  selectCartState,
  (state: CartState) => state.activeCart
);

export const selectCartItems = createSelector(
  selectCartState,
  (state: CartState) => state.cartItems
);

export const selectCartTotalAmount = createSelector(
  selectActiveCart,
  (cart: Cart | null) => cart?.totalAmount || 0
);

export const selectCartItemCount = createSelector(
  selectActiveCart,
  (cart: Cart | null) => cart?.itemCount || 0
);

export const selectCartLoading = createSelector(
  selectCartState,
  (state: CartState) => state.loading
);

export const selectCartError = createSelector(
  selectCartState,
  (state: CartState) => state.error
);

export const selectAllCarts = createSelector(
  selectCartState,
  (state: CartState) => state.carts
);

export const selectSelectedCart = createSelector(
  selectCartState,
  (state: CartState) => state.selectedCart
);

export const selectCartIsEmpty = createSelector(
  selectActiveCart,
  (cart: Cart | null) => !cart || cart.items.length === 0
);

export const selectCartHasItems = createSelector(
  selectActiveCart,
  (cart: Cart | null) => cart !== null && cart.items.length > 0
);

export const selectCartItemById = (itemId: number) =>
  createSelector(selectCartItems, (items: CartItem[]) =>
    items.find((item: CartItem) => item.id === itemId)
  );

export const selectCartSummary = createSelector(
  selectActiveCart,
  (cart: Cart | null) => ({
    totalAmount: cart?.totalAmount || 0,
    itemCount: cart?.itemCount || 0,
    itemsCount: cart?.items.length || 0,
    status: cart?.status || null
  })
);
