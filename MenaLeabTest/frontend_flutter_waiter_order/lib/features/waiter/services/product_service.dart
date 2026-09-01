import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/waiter_product.dart';

/// `GET /api/products` — the same staff product catalog endpoint the POS
/// app uses (permission `PERM_POS_SALE`, which the waiter's staff account
/// already has). Not the unauthenticated `/api/public/qr/products` —
/// that's for anonymous customers; this app is an authenticated staff app.
class ProductService {
  ProductService(this._apiService);
  final ApiService _apiService;

  /// Only active, sellable products — same filter the customer QR menu and
  /// POS product grid apply before showing something to order.
  Future<List<WaiterProduct>> listProducts() async {
    final data = await _apiService.get<Map<String, dynamic>>(
      '/api/products',
      queryParameters: const {'size': 200},
    );
    return (data['content'] as List<dynamic>)
        .cast<Map<String, dynamic>>()
        .where((final p) =>
            (p['active'] as bool? ?? false) && (p['sellable'] as bool? ?? false))
        .map(WaiterProduct.fromJson)
        .toList();
  }
}

final Provider<ProductService> productServiceProvider = Provider<ProductService>(
    (final Ref ref) => ProductService(ref.watch(apiServiceProvider)));
