// Short-term: silence non-critical analyzer rules to keep onboarding focused.
// Remove or tighten these ignores later when polishing providers.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   omit_local_variable_types, avoid_catches_without_on_clauses, directives_ordering

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/cart_service.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';

// Cart items provider
final StateNotifierProvider<CartNotifier, AsyncValue<List<CartItem>>>
    cartItemsProvider =
    StateNotifierProvider<CartNotifier, AsyncValue<List<CartItem>>>(
        (final Ref ref) {
  final cartService = ref.watch(cartServiceProvider);
  return CartNotifier(cartService);
});

class CartNotifier extends StateNotifier<AsyncValue<List<CartItem>>> {
  CartNotifier(this._cartService) : super(const AsyncValue.loading()) {
    _loadCart();
  }
  final CartService _cartService;

  Future<void> _loadCart() async {
    try {
      final items = await _cartService.getCartItems();
      state = AsyncValue.data(items);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> addToCart(
    final Product product, {
    final int qty = 1,
    final String? note,
  }) async {
    try {
      final currentItems = state.value ?? <CartItem>[];
      final newItem =
          await _cartService.addToCart(product, qty: qty, note: note);
      state = AsyncValue.data(<CartItem>[...currentItems, newItem]);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> updateItem(
    final String itemId, {
    final int? qty,
    final double? discount,
    final String? note,
  }) async {
    try {
      await _cartService.updateCartItem(
        itemId,
        qty: qty,
        discount: discount,
        note: note,
      );
      await _loadCart(); // Reload to get updated data
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> removeItem(final String itemId) async {
    try {
      await _cartService.removeFromCart(itemId);
      final currentItems = state.value ?? <CartItem>[];
      state = AsyncValue.data(
        currentItems.where((final CartItem item) => item.id != itemId).toList(),
      );
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> clearCart() async {
    try {
      await _cartService.clearCart();
      state = const AsyncValue.data(<CartItem>[]);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

// Cart calculations providers
final Provider<double> cartSubtotalProvider = Provider<double>((final Ref ref) {
  final cartService = ref.watch(cartServiceProvider);
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (final List<CartItem> items) => cartService.calculateSubtotal(items),
    orElse: () => 0.0,
  );
});

final ProviderFamily<double, double> cartTaxProvider =
    Provider.family<double, double>((final Ref ref, final double taxRate) {
  final cartService = ref.watch(cartServiceProvider);
  final subtotal = ref.watch(cartSubtotalProvider);
  return cartService.calculateTax(subtotal, taxRate);
});

// cartTotalProvider accepts a map with keys 'taxRate' and 'discount'
final ProviderFamily<double, Map<String, double>> cartTotalProvider =
    Provider.family<double, Map<String, double>>(
        (final Ref ref, final Map<String, double> params) {
  final cartService = ref.watch(cartServiceProvider);
  final subtotal = ref.watch(cartSubtotalProvider);
  final taxRate = params['taxRate'] ?? 0.0;
  final discount = params['discount'] ?? 0.0;
  final tax = ref.watch(cartTaxProvider(taxRate));
  return cartService.calculateTotal(subtotal, tax, discount);
});

final Provider<int> cartItemCountProvider = Provider<int>((final Ref ref) {
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (final List<CartItem> items) =>
        items.fold(0, (final int sum, final CartItem item) => sum + item.qty),
    orElse: () => 0,
  );
});

final Provider<int> cartUniqueItemCountProvider =
    Provider<int>((final Ref ref) {
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (final List<CartItem> items) => items.length,
    orElse: () => 0,
  );
});

// Quantity for a specific product in the cart (by product id)
final ProviderFamily<int, int> cartQtyForProductProvider =
    Provider.family<int, int>((final Ref ref, final int productId) {
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (final List<CartItem> items) {
      for (final item in items) {
        if (item.product.id == productId) return item.qty;
      }
      return 0;
    },
    orElse: () => 0,
  );
});

// Held orders provider
final StateNotifierProvider<HeldOrdersNotifier, AsyncValue<List<HeldOrder>>>
    heldOrdersProvider =
    StateNotifierProvider<HeldOrdersNotifier, AsyncValue<List<HeldOrder>>>(
  (final Ref ref) => HeldOrdersNotifier(),
);

class HeldOrdersNotifier extends StateNotifier<AsyncValue<List<HeldOrder>>> {
  HeldOrdersNotifier() : super(const AsyncValue.data(<HeldOrder>[]));

  void addHeldOrder(final HeldOrder order) {
    final currentOrders = state.value ?? <HeldOrder>[];
    state = AsyncValue.data(<HeldOrder>[...currentOrders, order]);
  }

  void removeHeldOrder(final int orderId) {
    final currentOrders = state.value ?? <HeldOrder>[];
    state = AsyncValue.data(
      currentOrders
          .where((final HeldOrder order) => order.id != orderId)
          .toList(),
    );
  }

  void updateHeldOrder(final HeldOrder updatedOrder) {
    final currentOrders = state.value ?? <HeldOrder>[];
    final index = currentOrders
        .indexWhere((final HeldOrder order) => order.id == updatedOrder.id);
    if (index != -1) {
      currentOrders[index] = updatedOrder;
      state = AsyncValue.data(<HeldOrder>[...currentOrders]);
    }
  }
}
