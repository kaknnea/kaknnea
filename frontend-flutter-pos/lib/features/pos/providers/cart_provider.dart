import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/money.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';
import '../services/cart_service.dart';
import '../services/settings_service.dart';
import 'product_provider.dart';

/// State for the shopping cart.
class CartState {
  Map<String, dynamic> toJson() => {
        'items': items.map((e) => e.toJson()).toList(),
        'discount': discount,
        'discountType': discountType.index,
        'loyalty': loyalty,
        'loading': loading,
        'orderMode': orderMode.index,
        'taxRate': taxRate,
        'customerId': customerId,
        'tableId': tableId,
      };

  static CartState fromJson(Map<String, dynamic> json) {
    final itemsRaw = (json['items'] as List<dynamic>?)
            ?.map((e) => CartItem.fromJson(e as Map<String, dynamic>))
            .toList() ??
        [];
    return CartState(
      items: itemsRaw,
      discount: (json['discount'] as num?)?.toDouble() ?? 0,
      discountType: DiscountType.values[json['discountType'] ?? 0],
      loyalty: (json['loyalty'] as num?)?.toDouble() ?? 0,
      loading: json['loading'] as bool? ?? false,
      orderMode: OrderMode.values[json['orderMode'] ?? 0],
      taxRate: (json['taxRate'] as num?)?.toDouble() ?? 0.08,
      customerId: json['customerId'] as int?,
      tableId: json['tableId'] as int?,
    );
  }

  CartState({
    required this.items,
    this.discount = 0,
    this.discountType = DiscountType.fixed,
    this.loyalty = 0,
    this.loading = false,
    this.orderMode = OrderMode.dineIn,
    this.taxRate = 0.08,
    this.customerId,
    this.tableId,
  });

  factory CartState.initial() =>
      CartState(items: <CartItem>[], orderMode: OrderMode.dineIn);

  final List<CartItem> items;
  final double discount;
  final DiscountType discountType;
  final double loyalty;
  final bool loading;
  final OrderMode orderMode;
  final double taxRate;
  final int? customerId;
  final int? tableId;

  CartState copyWith({
    List<CartItem>? items,
    double? discount,
    DiscountType? discountType,
    double? loyalty,
    bool? loading,
    OrderMode? orderMode,
    double? taxRate,
    int? customerId,
    int? tableId,
  }) {
    return CartState(
      items: items ?? this.items,
      discount: discount ?? this.discount,
      discountType: discountType ?? this.discountType,
      loyalty: loyalty ?? this.loyalty,
      loading: loading ?? this.loading,
      orderMode: orderMode ?? this.orderMode,
      taxRate: taxRate ?? this.taxRate,
      customerId: customerId ?? this.customerId,
      tableId: tableId ?? this.tableId,
    );
  }

  /// Cart subtotal in integer minor units (avoids float accumulation).
  int get _subtotalMinor => items.fold<int>(
        0,
        (int sum, CartItem item) =>
            sum + Money.lineTotalMinor(item.product.price, item.qty),
      );

  /// Per-item discount amount in minor units.
  int get _itemDiscountsMinor => items.fold<int>(
        0,
        (int sum, CartItem item) =>
            sum + Money.toMinor((item.discountAmount ?? 0) * item.qty),
      );

  /// Cart-level discount in integer minor units, never more than the subtotal.
  int get _discountMinor {
    final int raw = discountType == DiscountType.fixed
        ? Money.toMinor(discount)
        : Money.percentOfMinor(_subtotalMinor, discount);
    return raw.clamp(0, _subtotalMinor);
  }

  /// Subtotal after per-item discounts.
  double get total => Money.toMajor(_subtotalMinor - _itemDiscountsMinor);

  double get discountAmount => Money.toMajor(_discountMinor);

  /// Tax amount calculated on the discounted subtotal.
  double get taxAmount => total * taxRate;

  /// Grand total: subtotal - cart discount + tax - loyalty
  double get finalTotal {
    final int subtotalAfterItemDiscounts = _subtotalMinor - _itemDiscountsMinor;
    final int net =
        (subtotalAfterItemDiscounts - _discountMinor - Money.toMinor(loyalty))
            .clamp(0, subtotalAfterItemDiscounts);
    final double netMajor = Money.toMajor(net);
    return netMajor + taxAmount;
  }

  /// Set a new tax rate (e.g. 0.10 for 10%).
  CartState withTaxRate(double rate) => copyWith(taxRate: rate.clamp(0, 1.0));
}

/// Notifier responsible for loading/modifying the cart.
class CartNotifier extends StateNotifier<CartState> {
  static const _cartPrefsKey = 'cart_state_v2';

  /// Restore cart from SharedPreferences. Called eagerly from constructor.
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
    // Eagerly restore cart from pre-warmed SharedPreferences.
    // This fires immediately and StateNotifier will update the state as soon
    // as SharedPreferences returns data, which is instant after pre-warming.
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
  /// cart, it increments the quantity (Loyverse-style direct tap).
  Future<void> addItemFromProduct(Product product) async {
    // Find existing item by product id (not string id which is ephemeral)
    final existingIdx =
        state.items.indexWhere((item) => item.product.id == product.id);

    if (existingIdx >= 0) {
      // Already in cart — increment quantity
      final existing = state.items[existingIdx];
      await incrementItem(existing.id);
    } else {
      // New item — generate unique id and add
      final newItem = CartItem(
        id: '${DateTime.now().microsecondsSinceEpoch}_${product.id}',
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

  /// Set the order mode (Dine-in / Takeaway / Delivery).
  void setOrderMode(OrderMode mode) {
    state = state.copyWith(orderMode: mode);
    persistCart();
  }

  /// Apply loyalty deduction.
  void applyLoyalty(final double amount) {
    state = state.copyWith(loyalty: amount);
  }

  /// Remove any loyalty deduction.
  void clearLoyalty() => state = state.copyWith(loyalty: 0);

  /// Set tax rate (decimal, e.g. 0.10 for 10%).
  void setTaxRate(double rate) {
    state = state.withTaxRate(rate);
    persistCart();
  }

  /// Set per-item discount amount (applied per unit).
  Future<void> setItemDiscount(String id, double amount) async {
    state = state.copyWith(loading: true);
    try {
      final idx = state.items.indexWhere((i) => i.id == id);
      if (idx < 0) return;
      final item = state.items[idx];
      final adjusted = amount.clamp(0.0, item.product.price);
      final updated = item.copyWith(discountAmount: adjusted);
      final list = [...state.items];
      list[idx] = updated;
      state = state.copyWith(items: list);
      await service.saveCartItems(state.items);
      await persistCart();
    } catch (e) {
      debugPrint('Cart item discount failed: $e');
    } finally {
      state = state.copyWith(loading: false);
    }
  }

  /// Set the customer for this cart.
  void setCustomer(int customerId) {
    state = state.copyWith(customerId: customerId);
    persistCart();
  }

  /// Set the table for dine-in orders.
  void setTable(int tableId) {
    state = state.copyWith(tableId: tableId);
    persistCart();
  }

  /// Sync the tax rate from backend settings into the cart state.
  /// Called on POS screen initialization.
  Future<void> syncTaxRate() async {
    try {
      final settingsService = _ref.read(settingsServiceProvider);
      final tax = await settingsService.getTax();
      final rate = (tax['taxRate'] as num?)?.toDouble() ?? 0.08;
      state = state.withTaxRate(rate);
      await persistCart();
    } catch (e) {
      debugPrint('Tax rate sync skipped: $e');
    }
  }
}

/// Provider for the cart notifier.
final StateNotifierProvider<CartNotifier, CartState> cartProvider =
    StateNotifierProvider<CartNotifier, CartState>(
        (final StateNotifierProviderRef<CartNotifier, CartState> ref) {
  final CartService service = ref.read(cartServiceProvider);
  return CartNotifier(service, ref);
});
