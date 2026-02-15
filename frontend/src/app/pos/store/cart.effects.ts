/**
 * Cart Store Effects
 * Handles side effects for cart operations (API calls, etc.)
 */

import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { of } from 'rxjs';
import * as CartActions from './cart.actions';
import { CartService } from '../services/cart.service';

@Injectable()
export class CartEffects {
  constructor(
    private actions$: Actions,
    private cartService: CartService
  ) {}

  loadCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.loadCart),
      switchMap((action) =>
        this.cartService.getCart(action.cartId).pipe(
          map((cart) => CartActions.loadCartSuccess({ cart })),
          catchError((error) =>
            of(CartActions.loadCartFailure({ error: error.message }))
          )
        )
      )
    )
  );

  createCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.createCart),
      switchMap((action) =>
        this.cartService.createCart(action.request).pipe(
          map((cart) => CartActions.createCartSuccess({ cart })),
          catchError((error) =>
            of(CartActions.createCartFailure({ error: error.message }))
          )
        )
      )
    )
  );

  addItemToCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.addItemToCart),
      switchMap((action) =>
        this.cartService
          .addItemToCart(action.cartId, action.request)
          .pipe(
            map((cartItem) =>
              CartActions.addItemToCartSuccess({ cartItem })
            ),
            catchError((error) =>
              of(CartActions.addItemToCartFailure({ error: error.message }))
            )
          )
      )
    )
  );

  updateCartItem$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.updateCartItem),
      switchMap((action) =>
        this.cartService
          .updateCartItem(action.cartId, action.itemId, action.request)
          .pipe(
            map((cartItem) =>
              CartActions.updateCartItemSuccess({ cartItem })
            ),
            catchError((error) =>
              of(CartActions.updateCartItemFailure({ error: error.message }))
            )
          )
      )
    )
  );

  removeItemFromCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.removeItemFromCart),
      switchMap((action) =>
        this.cartService.removeItemFromCart(action.cartId, action.itemId).pipe(
          map(() =>
            CartActions.removeItemFromCartSuccess({ itemId: action.itemId })
          ),
          catchError((error) =>
            of(CartActions.removeItemFromCartFailure({ error: error.message }))
          )
        )
      )
    )
  );

  clearCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.clearCart),
      switchMap((action) =>
        this.cartService.clearCart(action.cartId).pipe(
          map(() => CartActions.clearCartSuccess()),
          catchError((error) =>
            of(CartActions.clearCartFailure({ error: error.message }))
          )
        )
      )
    )
  );

  checkoutCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CartActions.checkoutCart),
      switchMap((action) =>
        this.cartService.checkoutCart(action.cartId).pipe(
          map((response) =>
            CartActions.checkoutCartSuccess({ response })
          ),
          catchError((error) =>
            of(CartActions.checkoutCartFailure({ error: error.message }))
          )
        )
      )
    )
  );

  // Optionally show success messages or navigate after successful operations
  checkoutSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CartActions.checkoutCartSuccess),
        tap(() => {
          // Could dispatch a message action or navigate to order confirmation
          console.log('Cart checked out successfully');
        })
      ),
    { dispatch: false }
  );
}
