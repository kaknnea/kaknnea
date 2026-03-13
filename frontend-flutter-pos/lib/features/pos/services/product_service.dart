import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/product_models.dart';
import '../../../core/services/api_service.dart';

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

  Future<List<Category>> getCategories();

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
    final params = <String, dynamic>{
      'page': page,
      'size': size,
    };
    if (query != null && query.isNotEmpty) params['q'] = query;
    if (categoryId != null) params['categoryId'] = categoryId;

    final resp = await _api.get<Map<String, dynamic>>('/api/products',
        queryParameters: params);
    final items = (resp['content'] as List<dynamic>?) ?? [];
    return items
        .map((e) => Product.fromJson(e as Map<String, dynamic>))
        .toList();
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
    final resp = await _api.get<List<dynamic>>('/api/products/popular',
        queryParameters: {'limit': limit});
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => Product.fromJson(e))
        .toList();
  }

  @override
  Future<List<Product>> getLowStockProducts() async {
    final resp = await _api.get<List<dynamic>>('/api/products/low-stock');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => Product.fromJson(e))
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

/// Provider for ProductService that chooses API implementation.
final Provider<ProductService> productServiceProvider =
    Provider<ProductService>((ref) {
  final api = ref.watch(apiServiceProvider);
  return ApiProductService(api);
});
