import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';
import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';

class CartService {
  CartService();
  final Uuid _uuid = const Uuid();

  Future<List<CartItem>> getCartItems() async {
    final prefs = await SharedPreferences.getInstance();
    final cartJson = prefs.getString(AppConfig.cartKey);
    if (cartJson != null) {
      final cartData = json.decode(cartJson) as List<dynamic>;
      return cartData.map((final item) => CartItem.fromJson(item)).toList();
    }
    return <CartItem>[];
  }

  Future<void> saveCartItems(final List<CartItem> items) async {
    final prefs = await SharedPreferences.getInstance();
    final cartJson =
        json.encode(items.map((final CartItem item) => item.toJson()).toList());
    await prefs.setString(AppConfig.cartKey, cartJson);
  }

  Future<CartItem> addToCart(
    final Product product, {
    final int qty = 1,
    final String? note,
  }) async {
    final items = await getCartItems();

    // Check if product already exists in cart
    final existingIndex = items
        .indexWhere((final CartItem item) => item.product.id == product.id);

    if (existingIndex != -1) {
      // Update quantity of existing item
      final existingItem = items[existingIndex];
      final updatedItem = CartItem(
        id: existingItem.id,
        product: product,
        qty: existingItem.qty + qty,
        discount: existingItem.discount,
        unitPrice: existingItem.unitPrice,
        note: note ?? existingItem.note,
        modifiers: existingItem.modifiers,
        addedAt: existingItem.addedAt,
      );
      items[existingIndex] = updatedItem;
    } else {
      // Add new item
      final newItem = CartItem(
        id: _uuid.v4(),
        product: product,
        qty: qty,
        note: note,
        addedAt: DateTime.now().millisecondsSinceEpoch,
      );
      items.add(newItem);
    }

    await saveCartItems(items);
    return items.last;
  }

  Future<void> updateCartItem(
    final String itemId, {
    final int? qty,
    final double? discount,
    final String? note,
  }) async {
    final items = await getCartItems();
    final index = items.indexWhere((final CartItem item) => item.id == itemId);

    if (index != -1) {
      final existingItem = items[index];
      final updatedItem = CartItem(
        id: existingItem.id,
        product: existingItem.product,
        qty: qty ?? existingItem.qty,
        discount: discount ?? existingItem.discount,
        unitPrice: existingItem.unitPrice,
        note: note ?? existingItem.note,
        modifiers: existingItem.modifiers,
        addedAt: existingItem.addedAt,
      );
      items[index] = updatedItem;
      await saveCartItems(items);
    }
  }

  Future<void> removeFromCart(final String itemId) async {
    final items = await getCartItems();
    items.removeWhere((final CartItem item) => item.id == itemId);
    await saveCartItems(items);
  }

  Future<void> clearCart() async {
    await saveCartItems(<CartItem>[]);
  }

  double calculateSubtotal(final List<CartItem> items) => items.fold(
        0,
        (final double sum, final CartItem item) => sum + item.totalPrice,
      );

  double calculateTax(final double subtotal, final double taxRate) =>
      subtotal * taxRate;

  double calculateTotal(
    final double subtotal,
    final double tax,
    final double discount,
  ) =>
      subtotal + tax - discount;
}

// Provider
final Provider<CartService> cartServiceProvider =
    Provider<CartService>((final Ref<CartService> ref) => CartService());
