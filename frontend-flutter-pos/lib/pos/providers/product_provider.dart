// Short-term: silence non-critical analyzer rules to keep onboarding focused.
// Remove or tighten these ignores later when polishing providers.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   omit_local_variable_types, avoid_catches_without_on_clauses, directives_ordering

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/product_service.dart';
import '../models/product_models.dart';

// Categories provider
final StateNotifierProvider<CategoriesNotifier, AsyncValue<List<Category>>>
    categoriesProvider =
    StateNotifierProvider<CategoriesNotifier, AsyncValue<List<Category>>>(
        (final Ref ref) {
  final productService = ref.watch(productServiceProvider);
  return CategoriesNotifier(productService);
});

class CategoriesNotifier extends StateNotifier<AsyncValue<List<Category>>> {
  CategoriesNotifier(this._productService) : super(const AsyncValue.loading()) {
    loadCategories();
  }
  final ProductService _productService;

  Future<void> loadCategories() async {
    state = const AsyncValue.loading();
    try {
      final categories = await _productService.getCategories();
      state = AsyncValue.data(categories);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

// Products provider
final StateNotifierProvider<ProductsNotifier, AsyncValue<List<Product>>>
    productsProvider =
    StateNotifierProvider<ProductsNotifier, AsyncValue<List<Product>>>(
        (final Ref ref) {
  final productService = ref.watch(productServiceProvider);
  return ProductsNotifier(productService);
});

class ProductsNotifier extends StateNotifier<AsyncValue<List<Product>>> {
  ProductsNotifier(this._productService)
      : super(const AsyncValue.data(<Product>[]));
  final ProductService _productService;

  Future<void> loadProducts({
    final String? query,
    final int? categoryId,
    final bool append = false,
  }) async {
    if (!append) {
      state = const AsyncValue.loading();
    }

    try {
      final products = await _productService.getProducts(
        query: query,
        categoryId: categoryId,
      );

      // Filter out products marked out of stock or with zero stock so UI
      // consumers receive only available items by default.
      final visibleProducts = products.where((final Product p) {
        if (p.outOfStock ?? false) return false;
        final manages = p.trackInventory ?? false;
        if (!manages)
          return true; // items that don't track inventory are available
        return (p.stock ?? 0) > 0;
      }).toList();

      if (append && state.hasValue) {
        final currentProducts = state.value!;
        state =
            AsyncValue.data(<Product>[...currentProducts, ...visibleProducts]);
      } else {
        state = AsyncValue.data(visibleProducts);
      }
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> searchProducts(final String query) async {
    await loadProducts(query: query);
  }

  Future<void> filterByCategory(final int categoryId) async {
    await loadProducts(categoryId: categoryId);
  }

  void clearProducts() {
    state = const AsyncValue.data(<Product>[]);
  }
}

// Popular products provider
final FutureProvider<List<Product>> popularProductsProvider =
    FutureProvider<List<Product>>((final Ref ref) async {
  final productService = ref.watch(productServiceProvider);
  return productService.getPopularProducts();
});

// Low stock products provider
final FutureProvider<List<Product>> lowStockProductsProvider =
    FutureProvider<List<Product>>((final Ref ref) async {
  final productService = ref.watch(productServiceProvider);
  return productService.getLowStockProducts();
});
