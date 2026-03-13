/**
 * Cart Store Reducer
 * Manages cart state updates in response to actions
 */

import { createReducer, on } from '@ngrx/store';
import { CartState, Cart } from '../models/cart.model';
import * as CartActions from './cart.actions';

export const initialCartState: CartState = {
  activeCart: null,
  carts: [],
  cartItems: [],
  selectedCart: null,
  loading: false,
  error: null
};

export const cartReducer = createReducer(
  initialCartState,

  // Load Cart
  on(CartActions.loadCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.loadCartSuccess, (state, { cart }) => ({
    ...state,
    selectedCart: cart,
    loading: false,
    error: null
  })),

  on(CartActions.loadCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Create Cart
  on(CartActions.createCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.createCartSuccess, (state, { cart }) => ({
    ...state,
    activeCart: cart,
    carts: [cart, ...state.carts],
    loading: false,
    error: null
  })),

  on(CartActions.createCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Add Item to Cart
  on(CartActions.addItemToCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.addItemToCartSuccess, (state, { cartItem }) => {
    if (!state.activeCart) return state;

    const updatedItems = state.activeCart.items.some(
      (item) => item.id === cartItem.id
    )
      ? state.activeCart.items.map((item) =>
        item.id === cartItem.id ? cartItem : item
      )
      : [...state.activeCart.items, cartItem];

    const updatedCart = {
      ...state.activeCart,
      items: updatedItems,
      itemCount: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: updatedItems.reduce((sum, item) => sum + item.totalPrice, 0)
    };

    return {
      ...state,
      activeCart: updatedCart,
      cartItems: updatedItems,
      loading: false,
      error: null
    };
  }),

  on(CartActions.addItemToCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Update Cart Item
  on(CartActions.updateCartItem, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.updateCartItemSuccess, (state, { cartItem }) => {
    if (!state.activeCart) return state;

    const updatedItems = state.activeCart.items.map((item) =>
      item.id === cartItem.id ? cartItem : item
    );

    const updatedCart = {
      ...state.activeCart,
      items: updatedItems,
      itemCount: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: updatedItems.reduce((sum, item) => sum + item.totalPrice, 0)
    };

    return {
      ...state,
      activeCart: updatedCart,
      cartItems: updatedItems,
      loading: false,
      error: null
    };
  }),

  on(CartActions.updateCartItemFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Remove Item from Cart
  on(CartActions.removeItemFromCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.removeItemFromCartSuccess, (state, { itemId }) => {
    if (!state.activeCart) return state;

    const updatedItems = state.activeCart.items.filter(
      (item) => item.id !== itemId
    );

    const updatedCart = {
      ...state.activeCart,
      items: updatedItems,
      itemCount: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: updatedItems.reduce((sum, item) => sum + item.totalPrice, 0)
    };

    return {
      ...state,
      activeCart: updatedCart,
      cartItems: updatedItems,
      loading: false,
      error: null
    };
  }),

  on(CartActions.removeItemFromCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Clear Cart
  on(CartActions.clearCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.clearCartSuccess, (state) => {
    if (!state.activeCart) return state;

    const clearedCart = {
      ...state.activeCart,
      items: [],
      itemCount: 0,
      totalAmount: 0
    };

    return {
      ...state,
      activeCart: clearedCart,
      cartItems: [],
      loading: false,
      error: null
    };
  }),

  on(CartActions.clearCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Checkout
  on(CartActions.checkoutCart, (state) => ({
    ...state,
    loading: true,
    error: null
  })),

  on(CartActions.checkoutCartSuccess, (state, { response }) => ({
    ...state,
    activeCart: null,
    cartItems: [],
    carts: state.carts.filter((cart) => cart.id !== response.cartId),
    loading: false,
    error: null
  })),

  on(CartActions.checkoutCartFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error
  })),

  // Set Active Cart
  on(CartActions.setActiveCart, (state, { cart }: { cart: Cart | null }) => ({
    ...state,
    activeCart: cart,
    cartItems: cart?.items || [],
    error: null
  })),

  // Reset Cart
  on(CartActions.resetCart, () => initialCartState)
);
