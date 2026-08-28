import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/product_models.dart';
import '../../../core/services/api_service.dart';

/// One server page of products plus the total match count, so callers can
/// build page-number UI without ever fetching more than one page at a time.
class ProductPageResult {
  final List<Product> items;
  final int totalCount;

  const ProductPageResult({required this.items, required this.totalCount});
}

/// Abstract service for product operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class ProductService {
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  });

  /// Always does true server-side pagination for exactly one page — unlike
  /// [getProducts], which for the POS grid's "no filter" case fetches the
  /// entire catalog in one unpaginated call by design. Use this for admin
  /// list views (e.g. item management) where the catalog can be large and
  /// eagerly loading every page up front is too slow on a poor connection.
  ///
  /// Default implementation delegates to [getProducts] and reports the
  /// returned page's length as the total (fine for small in-memory/test
  /// implementations); override this for a real network service so the
  /// total reflects the server's actual match count.
  Future<ProductPageResult> getProductsPage({
    String? query,
    int? categoryId,
    required int page,
    required int size,
  }) async {
    final items = await getProducts(
        query: query, categoryId: categoryId, page: page, size: size);
    return ProductPageResult(items: items, totalCount: items.length);
  }

  Future<List<Category>> getCategories();

  /// Looks up a product through the existing product-search flow, then requires
  /// an exact barcode match.
  ///
  /// The default implementation also lets demo/local product services support
  /// barcode scanning without adding a separate cart API.
  Future<Product?> findByBarcode(String barcode) async {
    final String normalizedBarcode = barcode.trim().toLowerCase();
    if (normalizedBarcode.isEmpty) {
      return null;
    }

    final List<Product> matches = await getProducts(
      query: normalizedBarcode,
      page: 0,
      size: 50,
    );

    for (final Product product in matches) {
      if (product.barcode.trim().toLowerCase() == normalizedBarcode) {
        return product;
      }
    }

    return null;
  }

  Future<List<Product>> getPopularProducts({int limit = 10});

  Future<List<Product>> getLowStockProducts();

  /// Creates a new product and returns the created entity (with id).
  Future<Product> createProduct(Product product);

  /// Updates an existing product; returns the updated entity.
  Future<Product> updateProduct(Product product);

  /// Deletes the product identified by [id].
  Future<void> deleteProduct(int id);
}

/// Concrete implementation of ProductService using API calls.
/// Matches backend Kaknnea REST API.
class ApiProductService extends ProductService {
  final ApiService _api;

  ApiProductService(this._api);

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) async {
    // For POS, use the dedicated pos-catalog endpoint (returns flat list)
    // which is optimized for the POS screen (no pagination wrapper).
    if (query == null && categoryId == null) {
      final resp = await _api.get<List<dynamic>>('/api/products/pos-catalog');
      return resp
          .cast<Map<String, dynamic>>()
          .map((e) => Product.fromJson(e))
          .toList();
    }

    // For filtered searches, use the paginated search endpoint.
    final params = <String, dynamic>{};
    if (query != null && query.isNotEmpty) params['q'] = query;
    if (categoryId != null) params['categoryId'] = categoryId;
    params['page'] = page;
    params['size'] = size;

    final resp = await _api.get<Map<String, dynamic>>('/api/products',
        queryParameters: params);
    final items = (resp['content'] as List<dynamic>?) ?? [];
    return items
        .map((e) => Product.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<ProductPageResult> getProductsPage({
    String? query,
    int? categoryId,
    required int page,
    required int size,
  }) async {
    final params = <String, dynamic>{'page': page, 'size': size};
    if (query != null && query.isNotEmpty) params['q'] = query;
    if (categoryId != null) params['categoryId'] = categoryId;

    final resp = await _api.get<Map<String, dynamic>>('/api/products',
        queryParameters: params);
    final items = (resp['content'] as List<dynamic>?) ?? [];
    return ProductPageResult(
      items: items
          .map((e) => Product.fromJson(e as Map<String, dynamic>))
          .toList(),
      totalCount: (resp['totalElements'] as num?)?.toInt() ?? items.length,
    );
  }

  @override
  Future<List<Category>> getCategories() async {
    final resp = await _api.get<List<dynamic>>('/api/categories');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => Category.fromJson(e))
        .toList();
  }

  @override
  Future<List<Product>> getPopularProducts({int limit = 10}) async {
    final resp = await _api.get<List<dynamic>>('/api/products/pos-catalog');
    final all = resp
        .cast<Map<String, dynamic>>()
        .map((e) => Product.fromJson(e))
        .toList();
    return all.take(limit).toList();
  }

  @override
  Future<List<Product>> getLowStockProducts() async {
    final resp = await _api.get<List<dynamic>>('/api/products/pos-catalog');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => Product.fromJson(e))
        .where((p) =>
            p.lowStock || (p.trackInventory && p.stock <= p.lowStockThreshold))
        .toList();
  }

  @override
  Future<Product> createProduct(Product product) async {
    final resp = await _api.post<Map<String, dynamic>>(
      '/api/products',
      data: product.toJson(),
    );
    return Product.fromJson(resp);
  }

  @override
  Future<Product> updateProduct(Product product) async {
    final resp = await _api.put<Map<String, dynamic>>(
      '/api/products/${product.id}',
      data: product.toJson(),
    );
    return Product.fromJson(resp);
  }

  @override
  Future<void> deleteProduct(int id) async {
    await _api.delete<void>('/api/products/$id');
  }
}

// Provider moved to demo_product_service.dart
