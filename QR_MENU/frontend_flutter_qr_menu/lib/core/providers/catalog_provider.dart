import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/category.dart';
import '../models/product.dart';
import 'services_providers.dart';

/// Categories + products are global to the restaurant (no table token
/// needed) and loaded once per app session, then filtered/searched
/// entirely client-side — see the product spec's menu screen requirements.
class CatalogData {
  const CatalogData({required this.categories, required this.products});

  final List<Category> categories;
  final List<Product> products;

  List<Product> productsFor(int? categoryId) => categoryId == null
      ? products
      : products.where((p) => p.categoryId == categoryId).toList();
}

final catalogProvider = FutureProvider<CatalogData>((ref) async {
  final api = ref.watch(qrMenuApiProvider);
  final results = await Future.wait([api.getCategories(), api.getProducts()]);
  return CatalogData(
    categories: results[0] as List<Category>,
    products: results[1] as List<Product>,
  );
});

/// Free-text search query typed into the menu search field.
final menuSearchQueryProvider = StateProvider<String>((ref) => '');

/// Currently selected category chip; `null` means "All".
final selectedCategoryIdProvider = StateProvider<int?>((ref) => null);

/// The product list after applying the search query and category filter —
/// pure client-side derivation over [catalogProvider]'s data.
final filteredProductsProvider = Provider<List<Product>>((ref) {
  final catalog = ref.watch(catalogProvider).value;
  if (catalog == null) return const [];
  final query = ref.watch(menuSearchQueryProvider).trim().toLowerCase();
  final categoryId = ref.watch(selectedCategoryIdProvider);

  return catalog.productsFor(categoryId).where((p) {
    if (query.isEmpty) return true;
    return p.nameEn.toLowerCase().contains(query) ||
        p.nameKm.toLowerCase().contains(query) ||
        (p.description?.toLowerCase().contains(query) ?? false);
  }).toList();
});
