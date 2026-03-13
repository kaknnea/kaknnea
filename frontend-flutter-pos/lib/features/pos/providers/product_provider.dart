import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/product_models.dart';
import '../services/product_service.dart';

/// Holds an asynchronous list of products.
/// Using [AsyncValue] makes it easy for UI to react to loading/error states.
final productsProvider =
    StateNotifierProvider<ProductNotifier, AsyncValue<List<Product>>>((ref) {
  final service = ref.watch(productServiceProvider);
  return ProductNotifier(service);
});

class ProductNotifier extends StateNotifier<AsyncValue<List<Product>>> {
  final ProductService _service;

  ProductNotifier(this._service) : super(const AsyncValue.loading());

  /// Loads products from service; optional filters are passed through.
  Future<void> loadProducts({String? query, int? categoryId}) async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getProducts(
        query: query,
        categoryId: categoryId,
        page: 0,
        size: 100,
      );
      // always emit a fresh list instance so listeners rebuild even if
      // the underlying service returned the same object.
      state = AsyncValue.data(List.of(list));
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  /// Helper used by tests/UX to perform search.
  Future<void> searchProducts(String query) async {
    await loadProducts(query: query.isEmpty ? null : query);
  }

  /// Filters products by category ID.
  Future<void> filterByCategory(int? categoryId) async {
    await loadProducts(categoryId: categoryId);
  }

  /// Creates a new product via service and refreshes list when complete.
  Future<void> addProduct(Product product) async {
    try {
      state = const AsyncValue.loading();
      await _service.createProduct(product);
      await loadProducts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  /// Updates an existing product and reloads list.
  Future<void> updateProduct(Product product) async {
    try {
      state = const AsyncValue.loading();
      await _service.updateProduct(product);
      await loadProducts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  /// Deletes a product and refreshes the list.
  Future<void> deleteProduct(int id) async {
    try {
      state = const AsyncValue.loading();
      await _service.deleteProduct(id);
      await loadProducts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}
