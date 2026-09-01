import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/waiter_product.dart';
import '../services/product_service.dart';

class ProductsNotifier extends StateNotifier<AsyncValue<List<WaiterProduct>>> {
  ProductsNotifier(this._ref) : super(const AsyncValue.loading()) {
    load();
  }

  final Ref _ref;

  Future<void> load() async {
    state = const AsyncValue.loading();
    try {
      final products = await _ref.read(productServiceProvider).listProducts();
      state = AsyncValue.data(products);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

final StateNotifierProvider<ProductsNotifier, AsyncValue<List<WaiterProduct>>>
    productsProvider =
    StateNotifierProvider<ProductsNotifier, AsyncValue<List<WaiterProduct>>>(
        (final Ref ref) => ProductsNotifier(ref));
