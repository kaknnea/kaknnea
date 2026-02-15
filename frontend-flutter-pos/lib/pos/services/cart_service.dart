import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';
import '../../core/services/api_service.dart';
import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';

class CartService {
  final ApiService _apiService;
  final Uuid _uuid = const Uuid();

  CartService(this._apiService);

  Future<List<CartItem>> getCartItems() async {
    final prefs = await SharedPreferences.getInstance();
    final cartJson = prefs.getString(AppConfig.cartKey);
    if (cartJson != null) {
      final cartData = json.decode(cartJson) as List<dynamic>;
      return cartData.map((item) => CartItem.fromJson(item)).toList();
    }
    return [];
  }

  Future<void> saveCartItems(List<CartItem> items) async {
    final prefs = await SharedPreferences.getInstance();
    final cartJson = json.encode(items.map((item) => item.toJson()).toList());
    await prefs.setString(AppConfig.cartKey, cartJson);
  }

  Future<CartItem> addToCart(Product product,
      {int qty = 1, String? note}) async {
    final items = await getCartItems();

    // Check if product already exists in cart
    final existingIndex =
        items.indexWhere((item) => item.product.id == product.id);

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

  Future<void> updateCartItem(String itemId,
      {int? qty, double? discount, String? note}) async {
    final items = await getCartItems();
    final index = items.indexWhere((item) => item.id == itemId);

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

  Future<void> removeFromCart(String itemId) async {
    final items = await getCartItems();
    items.removeWhere((item) => item.id == itemId);
    await saveCartItems(items);
  }

  Future<void> clearCart() async {
    await saveCartItems([]);
  }

  double calculateSubtotal(List<CartItem> items) {
    return items.fold(0, (sum, item) => sum + item.totalPrice);
  }

  double calculateTax(double subtotal, double taxRate) {
    return subtotal * taxRate;
  }

  double calculateTotal(double subtotal, double tax, double discount) {
    return subtotal + tax - discount;
  }
}

// Provider
final cartServiceProvider = Provider<CartService>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return CartService(apiService);
});
