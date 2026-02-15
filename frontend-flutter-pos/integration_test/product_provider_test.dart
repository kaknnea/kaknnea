import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/pos/providers/product_provider.dart';
// Adjust these imports to match your actual file structure
import 'package:frontend_flutter_pos/pos/models/product_models.dart';
import 'package:frontend_flutter_pos/pos/services/product_service.dart';
import 'package:frontend_flutter_pos/core/services/api_service.dart';
// import 'package:frontend_flutter_pos/pos/repositories/product_repository.dart';

// 1. Create a Fake Repository/Service to avoid complex mocking
// This simulates the backend response
class FakeProductRepository {
  Future<List<Product>> getProducts() async => <Product>[
        const Product(
          id: 1,
          sku: 'SKU-1',
          barcode: '111111',
          nameEn: 'Coca Cola',
          nameKm: 'កូកា-កូឡា',
          price: 1.5,
        ),
        const Product(
          id: 2,
          sku: 'SKU-2',
          barcode: '222222',
          nameEn: 'Pepsi',
          nameKm: 'ប៉ាប់ស៊ី',
          price: 1.5,
        ),
        const Product(
          id: 3,
          sku: 'SKU-3',
          barcode: '333333',
          nameEn: 'Angkor Beer',
          nameKm: 'អង្គរ',
          price: 2,
          categoryId: 2,
        ),
        const Product(
          id: 4,
          sku: 'SKU-4',
          barcode: '444444',
          nameEn: 'Water',
          nameKm: 'ទឹក',
          price: 0.5,
          categoryId: 1,
        ),
      ];
}

// Fake ProductService to avoid network calls in tests
class FakeProductService extends ProductService {
  FakeProductService() : super(apiService);

  @override
  Future<List<Product>> getProducts({
    final String? query,
    final int? categoryId,
    final int page = 0,
    final int size = 100,
  }) async {
    final all = await FakeProductRepository().getProducts();
    var filtered = all;
    if (categoryId != null) {
      filtered = filtered
          .where((final Product p) => p.categoryId == categoryId)
          .toList();
    }
    if (query != null && query.isNotEmpty) {
      final q = query.toLowerCase();
      filtered = filtered
          .where(
            (final Product p) =>
                p.nameEn.toLowerCase().contains(q) ||
                p.nameKm.toLowerCase().contains(q),
          )
          .toList();
    }
    return filtered;
  }

  @override
  Future<List<Category>> getCategories() async => <Category>[];

  @override
  Future<List<Product>> getPopularProducts({final int limit = 10}) async =>
      (await FakeProductRepository().getProducts()).take(limit).toList();

  @override
  Future<List<Product>> getLowStockProducts() async =>
      (await FakeProductRepository().getProducts())
          .where((final Product p) => (p.stock ?? 0) < 10)
          .toList();
}

void main() {
  group('ProductProvider Search Logic', () {
    late ProviderContainer container;
    late FakeProductRepository fakeRepository;

    setUp(() {
      fakeRepository = FakeProductRepository();
      container = ProviderContainer(
        overrides: <Override>[
          // Override the product service provider to use our Fake service
          productServiceProvider.overrideWithValue(FakeProductService()),

          // If you can't override the repo easily, you might need to mock the service
          // or ensure ProductProvider accepts the repo in constructor for testing.
        ],
      );
    });

    tearDown(() {
      container.dispose();
    });

    test('searchProducts should filter by name (case insensitive)', () async {
      final notifier = container.read(productsProvider.notifier);

      // 1. Load initial data
      // We assume loadProducts populates the internal list
      await notifier.loadProducts();

      // 2. Perform Search
      await notifier.searchProducts('cola');

      // 3. Verify State
      final state = container.read(productsProvider);

      expect(state.hasValue, true);
      expect(state.value!.length, 1);
      expect(state.value!.first.nameEn, 'Coca Cola');
    });

    test('searchProducts should return all products when query is empty',
        () async {
      final notifier = container.read(productsProvider.notifier);
      await notifier.loadProducts();

      // Search then clear
      await notifier.searchProducts('cola');
      await notifier.searchProducts('');

      expect(container.read(productsProvider).value!.length, 4);
    });
  });
}
