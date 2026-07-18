import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/money.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';
import '../services/cart_service.dart';
import 'product_provider.dart';

/// State for the shopping cart.
class CartState {
  Map<String, dynamic> toJson() => {
        'items': items.map((e) => e.toJson()).toList(),
        'discount': discount,
        'discountType': discountType.index,
        'loyalty': loyalty,
        'loading': loading,
      };

  static CartState fromJson(Map<String, dynamic> json) {
    return CartState(
      items: (json['items'] as List<dynamic>?)
              ?.map((e) => CartItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      discount: (json['discount'] as num?)?.toDouble() ?? 0,
      discountType: DiscountType.values[json['discountType'] ?? 0],
      loyalty: (json['loyalty'] as num?)?.toDouble() ?? 0,
      loading: json['loading'] as bool? ?? false,
    );
  }

  CartState({
    required this.items,
    this.discount = 0,
    this.discountType = DiscountType.fixed,
    this.loyalty = 0,
    this.loading = false,
  });

  factory CartState.initial() => CartState(items: <CartItem>[]);

  final List<CartItem> items;
  final double discount;
  final DiscountType discountType;
  final double loyalty;
  final bool loading;

  CartState copyWith({
    List<CartItem>? items,
    double? discount,
    DiscountType? discountType,
    double? loyalty,
    bool? loading,
  }) {
    return CartState(
      items: items ?? this.items,
      discount: discount ?? this.discount,
      discountType: discountType ?? this.discountType,
      loyalty: loyalty ?? this.loyalty,
      loading: loading ?? this.loading,
    );
  }

  /// Cart subtotal in integer minor units (avoids float accumulation).
  int get _subtotalMinor => items.fold<int>(
        0,
        (int sum, CartItem item) =>
            sum + Money.lineTotalMinor(item.product.price, item.qty),
      );

  /// Discount in integer minor units, never more than the subtotal.
  int get _discountMinor {
    final int raw = discountType == DiscountType.fixed
        ? Money.toMinor(discount)
        : Money.percentOfMinor(_subtotalMinor, discount);
    return raw.clamp(0, _subtotalMinor);
  }

  double get total => Money.toMajor(_subtotalMinor);

  double get discountAmount => Money.toMajor(_discountMinor);

  double get finalTotal {
    final int net = (_subtotalMinor - _discountMinor - Money.toMinor(loyalty))
        .clamp(0, _subtotalMinor);
    return Money.toMajor(net);
  }
}

/// Notifier responsible for loading/modifying the cart.
class CartNotifier extends StateNotifier<CartState> {
  static const _cartPrefsKey = 'cart_state_v2';

  /// Loads cart from shared preferences on startup.
  Future<void> restoreCart() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final jsonStr = prefs.getString(_cartPrefsKey);
      if (jsonStr != null) {
        try {
          final decoded = json.decode(jsonStr) as Map<String, dynamic>;
          state = CartState.fromJson(decoded);
        } catch (_) {}
      }
    } catch (e) {
      debugPrint('Cart restore skipped: $e');
    }
  }

  /// Saves cart to shared preferences.
  Future<void> persistCart() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_cartPrefsKey, json.encode(state.toJson()));
    } catch (e) {
      debugPrint('Cart persist skipped: $e');
    }
  }

  /// Default constructor for CartNotifier.
  CartNotifier(this.service, this._ref) : super(CartState.initial()) {
    restoreCart();
  }

  /// The cart service.
  final CartService service;
  final Ref _ref;

  /// Loads the cart from the service.
  Future<void> loadCart() async {
    try {
      final List<CartItem> list = await service.getCartItems();
      state = state.copyWith(items: list);
    } catch (e) {
      debugPrint('Cart load failed: $e');
      state = state.copyWith(loading: false);
    }
  }

  /// Adds a new item to cart from a product. If the product is already in the
  /// cart, it increments the quantity.
  Future<void> addItemFromProduct(Product product) async {
    final existingItem = state.items.firstWhere(
      (item) => item.product.id == product.id,
      orElse: () => CartItem(
        id: '',
        product: product,
        qty: 0,
        addedAt: 0,
      ), // Empty item
    );

    if (existingItem.id.isNotEmpty) {
      await incrementItem(existingItem.id);
    } else {
      final newItem = CartItem(
        id: DateTime.now().microsecondsSinceEpoch.toString(),
        product: product,
        qty: 1,
        addedAt: DateTime.now().millisecondsSinceEpoch,
      );
      await addItem(newItem);
    }
  }

  /// Finds a product by its barcode and adds it to the cart.
  Future<void> addProductByBarcode(String barcode) async {
    final products = _ref.read(productsProvider).products;
    try {
      final product = products.firstWhere((p) => p.barcode == barcode);
      await addItemFromProduct(product);
    } catch (e) {
      // Product not found, handle error appropriately
      debugPrint('Product with barcode $barcode not found.');
    }
  }

  /// Adds an item to the cart.
  Future<void> addItem(final CartItem item) async {
    state = state.copyWith(loading: true);
    try {
      state = state.copyWith(items: [...state.items, item]);
      await service.saveCartItems(state.items);
      await persistCart();
    } catch (e) {
      debugPrint('Cart add failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// Removes an item from the cart.
  Future<void> removeItem(final String id) async {
    state = state.copyWith(loading: true);
    try {
      state = state.copyWith(
          items: state.items.where((element) => element.id != id).toList());
      await service.saveCartItems(state.items);
      await persistCart();
    } catch (e) {
      debugPrint('Cart remove failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// increment quantity of an existing item (or add if not present)
  Future<void> incrementItem(final String id) async {
    state = state.copyWith(loading: true);
    try {
      final int idx = state.items.indexWhere((final CartItem i) => i.id == id);
      if (idx >= 0) {
        final CartItem item = state.items[idx];
        final CartItem updated = item.copyWith(qty: item.qty + 1);
        final List<CartItem> list = <CartItem>[...state.items];
        list[idx] = updated;
        state = state.copyWith(items: list);
        await service.saveCartItems(state.items);
      }
    } catch (e) {
      debugPrint('Cart increment failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// decrement quantity, removing item if it reaches zero
  Future<void> decrementItem(final String id) async {
    state = state.copyWith(loading: true);
    try {
      final int idx = state.items.indexWhere((final CartItem i) => i.id == id);
      if (idx >= 0) {
        final CartItem item = state.items[idx];
        if (item.qty <= 1) {
          await removeItem(id);
        } else {
          final CartItem updated = item.copyWith(qty: item.qty - 1);
          final List<CartItem> list = <CartItem>[...state.items];
          list[idx] = updated;
          state = state.copyWith(items: list);
          await service.saveCartItems(state.items);
        }
        state = state.copyWith(loading: false);
      }
    } catch (e) {
      debugPrint('Cart decrement failed: $e');
      state = state.copyWith(loading: false);
    }
  }

  /// Set a specific quantity for an existing item (removes item if qty <= 0).
  Future<void> setItemQuantity(final String id, final int qty) async {
    state = state.copyWith(loading: true);
    try {
      final int idx = state.items.indexWhere((final CartItem i) => i.id == id);
      if (idx < 0) {
        return;
      }
      if (qty <= 0) {
        await removeItem(id);
        return;
      }
      final CartItem item = state.items[idx];
      final CartItem updated = item.copyWith(qty: qty);
      final List<CartItem> list = <CartItem>[...state.items];
      list[idx] = updated;
      state = state.copyWith(items: list);
      await service.saveCartItems(state.items);
      await persistCart();
    } catch (e) {
      debugPrint('Cart quantity update failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// Update the note attached to a cart item.
  Future<void> setItemNote(final String id, final String? note) async {
    state = state.copyWith(loading: true);
    try {
      final int idx = state.items.indexWhere((final CartItem i) => i.id == id);
      if (idx < 0) {
        return;
      }
      final CartItem item = state.items[idx];
      final CartItem updated = item.copyWith(note: note);
      final List<CartItem> list = <CartItem>[...state.items];
      list[idx] = updated;
      state = state.copyWith(items: list);
      await service.saveCartItems(state.items);
      await persistCart();
    } catch (e) {
      debugPrint('Cart note update failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// Clears the cart.
  Future<void> clear() async {
    state = state.copyWith(loading: true);
    try {
      state = CartState.initial();
      await service.clearCart();
      await persistCart();
    } catch (e) {
      debugPrint('Cart clear failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// Apply a discount (amount or percent).
  void applyDiscount(final double amount,
      {DiscountType type = DiscountType.fixed}) {
    state = state.copyWith(discount: amount, discountType: type);
    persistCart();
  }

  /// Remove any discount.
  void clearDiscount() {
    state = state.copyWith(discount: 0, discountType: DiscountType.fixed);
    persistCart();
  }

  /// Apply loyalty deduction.
  void applyLoyalty(final double amount) {
    state = state.copyWith(loyalty: amount);
  }

  /// Remove any loyalty deduction.
  void clearLoyalty() => state = state.copyWith(loyalty: 0);
}

/// Provider for the cart notifier.
final StateNotifierProvider<CartNotifier, CartState> cartProvider =
    StateNotifierProvider<CartNotifier, CartState>(
        (final StateNotifierProviderRef<CartNotifier, CartState> ref) {
  final CartService service = ref.read(cartServiceProvider);
  return CartNotifier(service, ref);
});
