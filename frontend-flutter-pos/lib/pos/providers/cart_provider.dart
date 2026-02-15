import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/cart_service.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';

// Cart items provider
final cartItemsProvider =
    StateNotifierProvider<CartNotifier, AsyncValue<List<CartItem>>>((ref) {
  final cartService = ref.watch(cartServiceProvider);
  return CartNotifier(cartService);
});

class CartNotifier extends StateNotifier<AsyncValue<List<CartItem>>> {
  final CartService _cartService;

  CartNotifier(this._cartService) : super(const AsyncValue.loading()) {
    _loadCart();
  }

  Future<void> _loadCart() async {
    try {
      final items = await _cartService.getCartItems();
      state = AsyncValue.data(items);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> addToCart(Product product, {int qty = 1, String? note}) async {
    try {
      final currentItems = state.value ?? [];
      final newItem =
          await _cartService.addToCart(product, qty: qty, note: note);
      state = AsyncValue.data([...currentItems, newItem]);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> updateItem(String itemId,
      {int? qty, double? discount, String? note}) async {
    try {
      await _cartService.updateCartItem(itemId,
          qty: qty, discount: discount, note: note);
      await _loadCart(); // Reload to get updated data
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> removeItem(String itemId) async {
    try {
      await _cartService.removeFromCart(itemId);
      final currentItems = state.value ?? [];
      state = AsyncValue.data(
          currentItems.where((item) => item.id != itemId).toList());
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> clearCart() async {
    try {
      await _cartService.clearCart();
      state = const AsyncValue.data([]);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

// Cart calculations providers
final cartSubtotalProvider = Provider<double>((ref) {
  final cartService = ref.watch(cartServiceProvider);
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (items) => cartService.calculateSubtotal(items),
    orElse: () => 0.0,
  );
});

final cartTaxProvider = Provider.family<double, double>((ref, taxRate) {
  final cartService = ref.watch(cartServiceProvider);
  final subtotal = ref.watch(cartSubtotalProvider);
  return cartService.calculateTax(subtotal, taxRate);
});

final cartTotalProvider =
    Provider.family<double, ({double taxRate, double discount})>((ref, params) {
  final cartService = ref.watch(cartServiceProvider);
  final subtotal = ref.watch(cartSubtotalProvider);
  final tax = ref.watch(cartTaxProvider(params.taxRate));
  return cartService.calculateTotal(subtotal, tax, params.discount);
});

final cartItemCountProvider = Provider<int>((ref) {
  final cartItems = ref.watch(cartItemsProvider);
  return cartItems.maybeWhen(
    data: (items) => items.fold(0, (sum, item) => sum + item.qty),
    orElse: () => 0,
  );
});

// Held orders provider
final heldOrdersProvider =
    StateNotifierProvider<HeldOrdersNotifier, AsyncValue<List<HeldOrder>>>(
        (ref) {
  return HeldOrdersNotifier();
});

class HeldOrdersNotifier extends StateNotifier<AsyncValue<List<HeldOrder>>> {
  HeldOrdersNotifier() : super(const AsyncValue.data([]));

  void addHeldOrder(HeldOrder order) {
    final currentOrders = state.value ?? [];
    state = AsyncValue.data([...currentOrders, order]);
  }

  void removeHeldOrder(int orderId) {
    final currentOrders = state.value ?? [];
    state = AsyncValue.data(
        currentOrders.where((order) => order.id != orderId).toList());
  }

  void updateHeldOrder(HeldOrder updatedOrder) {
    final currentOrders = state.value ?? [];
    final index =
        currentOrders.indexWhere((order) => order.id == updatedOrder.id);
    if (index != -1) {
      currentOrders[index] = updatedOrder;
      state = AsyncValue.data([...currentOrders]);
    }
  }
}
