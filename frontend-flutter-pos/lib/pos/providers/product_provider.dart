import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/product_service.dart';
import '../models/product_models.dart';

// Categories provider
final categoriesProvider =
    StateNotifierProvider<CategoriesNotifier, AsyncValue<List<Category>>>(
        (ref) {
  final productService = ref.watch(productServiceProvider);
  return CategoriesNotifier(productService);
});

class CategoriesNotifier extends StateNotifier<AsyncValue<List<Category>>> {
  final ProductService _productService;

  CategoriesNotifier(this._productService) : super(const AsyncValue.loading()) {
    loadCategories();
  }

  Future<void> loadCategories() async {
    state = const AsyncValue.loading();
    try {
      final categories = await _productService.getCategories();
      state = AsyncValue.data(categories);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

// Products provider
final productsProvider =
    StateNotifierProvider<ProductsNotifier, AsyncValue<List<Product>>>((ref) {
  final productService = ref.watch(productServiceProvider);
  return ProductsNotifier(productService);
});

class ProductsNotifier extends StateNotifier<AsyncValue<List<Product>>> {
  final ProductService _productService;

  ProductsNotifier(this._productService) : super(const AsyncValue.data([]));

  Future<void> loadProducts({
    String? query,
    int? categoryId,
    bool append = false,
  }) async {
    if (!append) {
      state = const AsyncValue.loading();
    }

    try {
      final products = await _productService.getProducts(
        query: query,
        categoryId: categoryId,
      );

      if (append && state.hasValue) {
        final currentProducts = state.value!;
        state = AsyncValue.data([...currentProducts, ...products]);
      } else {
        state = AsyncValue.data(products);
      }
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> searchProducts(String query) async {
    await loadProducts(query: query);
  }

  Future<void> filterByCategory(int categoryId) async {
    await loadProducts(categoryId: categoryId);
  }

  void clearProducts() {
    state = const AsyncValue.data([]);
  }
}

// Popular products provider
final popularProductsProvider = FutureProvider<List<Product>>((ref) async {
  final productService = ref.watch(productServiceProvider);
  return productService.getPopularProducts();
});

// Low stock products provider
final lowStockProductsProvider = FutureProvider<List<Product>>((ref) async {
  final productService = ref.watch(productServiceProvider);
  return productService.getLowStockProducts();
});
