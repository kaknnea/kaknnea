import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../models/product_models.dart';

// Author: khetsothea
// Date: 2026-02-15
// Error handling: Let ApiService exceptions propagate to callers so the UI
// can choose how to present errors (show retry, fallback, etc.). Do not
// silently swallow network or parsing errors here.
class ProductService {
  ProductService(this._apiService);
  final ApiService _apiService;

  Future<List<Category>> getCategories() async {
    final response = await _apiService.get<List<dynamic>>('/api/categories');
    return response.map((final json) => Category.fromJson(json)).toList();
  }

  Future<List<Product>> getProducts({
    final String? query,
    final int? categoryId,
    final int page = 0,
    final int size = 100,
  }) async {
    final params = <String, dynamic>{
      'page': page.toString(),
      'size': size.toString(),
    };

    if (query != null && query.isNotEmpty) {
      params['q'] = query;
    }

    if (categoryId != null) {
      params['categoryId'] = categoryId.toString();
    }

    final response = await _apiService.get<Map<String, dynamic>>(
      '/api/products',
      queryParameters: params,
    );

    final content = response['content'] as List<dynamic>? ?? <dynamic>[];
    return content.map((final json) => Product.fromJson(json)).toList();
  }

  Future<List<Product>> getPopularProducts({final int limit = 10}) async {
    final response = await _apiService.get<List<dynamic>>(
      '/api/products',
      queryParameters: <String, dynamic>{
        'page': '0',
        'size': limit.toString(),
        'sort': 'soldCount,desc',
      },
    );
    return response.map((final json) => Product.fromJson(json)).toList();
  }

  Future<List<Product>> getLowStockProducts() async {
    final response = await _apiService.get<Map<String, dynamic>>(
      '/api/products',
      queryParameters: <String, dynamic>{
        'page': '0',
        'size': '100',
      },
    );

    final products = (response['content'] as List<dynamic>? ?? <dynamic>[])
        .map((final json) => Product.fromJson(json))
        .toList();

    return products
        .where((final Product product) => (product.stock ?? 0) < 10)
        .toList();
  }
}

// Provider
final Provider<ProductService> productServiceProvider =
    Provider<ProductService>(
  (final Ref<ProductService> ref) => ProductService(apiService),
);
