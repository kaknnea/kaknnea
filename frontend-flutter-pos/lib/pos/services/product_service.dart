import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/services/api_service.dart';
import '../models/product_models.dart';

class ProductService {
  final ApiService _apiService;

  ProductService(this._apiService);

  Future<List<Category>> getCategories() async {
    final response = await _apiService.get<List<dynamic>>('/categories');
    return response.map((json) => Category.fromJson(json)).toList();
  }

  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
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
      '/products',
      queryParameters: params,
    );

    final content = response['content'] as List<dynamic>? ?? [];
    return content.map((json) => Product.fromJson(json)).toList();
  }

  Future<List<Product>> getPopularProducts({int limit = 10}) async {
    final response = await _apiService.get<List<dynamic>>(
      '/products',
      queryParameters: {
        'page': '0',
        'size': limit.toString(),
        'sort': 'soldCount,desc',
      },
    );
    return response.map((json) => Product.fromJson(json)).toList();
  }

  Future<List<Product>> getLowStockProducts() async {
    final response = await _apiService.get<Map<String, dynamic>>(
      '/products',
      queryParameters: {
        'page': '0',
        'size': '100',
      },
    );

    final products = (response['content'] as List<dynamic>? ?? [])
        .map((json) => Product.fromJson(json))
        .toList();

    return products.where((product) => (product.stock ?? 0) < 10).toList();
  }
}

// Provider
final productServiceProvider = Provider<ProductService>((ref) {
  return ProductService(apiService);
});
