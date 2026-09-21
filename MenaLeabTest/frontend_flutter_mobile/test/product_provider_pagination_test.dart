import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/product_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/product_service.dart';

Product _p(int id) => Product(
  id: id,
  sku: 'SKU$id',
  barcode: 'BAR$id',
  nameEn: 'Item $id',
  nameKm: 'Item $id',
  cost: 1,
  price: 2,
  active: true,
  categoryId: 1,
);

List<Product> _range(int from, int count) => [
  for (var i = 0; i < count; i++) _p(from + i),
];

/// A product service whose every call is answered by the test, on demand —
/// so out-of-order responses (the search-typing race) can be forced.
class _ManualProductService extends ProductService {
  final List<
    ({
      String? query,
      int? categoryId,
      int page,
      Completer<List<Product>> reply,
    })
  >
  calls = [];

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) {
    final c = Completer<List<Product>>();
    calls.add((query: query, categoryId: categoryId, page: page, reply: c));
    return c.future;
  }

  @override
  Future<List<Category>> getCategories() async => const [];
}

/// Answers immediately like the real service: the UNFILTERED call returns the
/// whole catalog regardless of page/size (the pos-catalog endpoint); filtered
/// calls honour paging.
class _CatalogService extends ProductService {
  _CatalogService(this.catalog);
  final List<Product> catalog;
  int unfilteredCalls = 0;

  @override
  Future<List<Product>> getProducts({
    String? query,
    int? categoryId,
    int page = 0,
    int size = 100,
  }) async {
    if (query == null && categoryId == null) {
      unfilteredCalls++;
      return catalog; // whole catalog, ignores page/size
    }
    final matching = catalog.where((p) => p.nameEn.contains(query ?? '')).toList();
    final start = page * size;
    if (start >= matching.length) return const [];
    return matching.skip(start).take(size).toList();
  }

  @override
  Future<List<Category>> getCategories() async => const [];
}

void main() {
  group('pagination of the unfiltered catalog', () {
    test('a catalog LARGER than one page must not report hasMore — the '
        'endpoint returns everything at once, so loadMore would re-fetch the '
        'whole catalog forever', () async {
      final service = _CatalogService(_range(1, 200)); // > 48 page size
      final notifier = ProductNotifier(service);

      await notifier.loadProducts();

      expect(notifier.state.products, hasLength(200));
      expect(notifier.state.hasMore, isFalse);

      // Scrolling to the bottom is a no-op, not another 200-item fetch.
      await notifier.loadMore();
      expect(service.unfilteredCalls, 1);
      expect(notifier.state.products, hasLength(200));
    });

    test('a FILTERED search still paginates (hasMore true on a full page, '
        'false on the last)', () async {
      // 100 matches for "Item" -> pages of 48, 48, 4.
      final service = _CatalogService(_range(1, 100));
      final notifier = ProductNotifier(service);

      await notifier.loadProducts(query: 'Item');
      expect(notifier.state.products, hasLength(48));
      expect(notifier.state.hasMore, isTrue);

      await notifier.loadMore();
      expect(notifier.state.products, hasLength(96));
      expect(notifier.state.hasMore, isTrue);

      await notifier.loadMore();
      expect(notifier.state.products, hasLength(100));
      expect(notifier.state.hasMore, isFalse);
    });

    test('a category filter paginates too', () async {
      final service = _CatalogService(_range(1, 60));
      final notifier = ProductNotifier(service);

      await notifier.loadProducts(categoryId: 1);
      // The fake only pages query searches, so with a category and no query
      // it matches everything and pages by 48.
      expect(notifier.state.hasMore, isTrue);
    });

    test('loadMore never appends a product that is already in the list',
        () async {
      final service = _ManualProductService();
      final notifier = ProductNotifier(service);

      final first = notifier.loadProducts(query: 'a');
      service.calls.last.reply.complete(_range(1, 48));
      await first;

      final more = notifier.loadMore();
      // Page 2 overlaps page 1 by three items (e.g. rows shifted meanwhile).
      service.calls.last.reply.complete([..._range(46, 3), ..._range(49, 5)]);
      await more;

      final ids = notifier.state.products.map((p) => p.id).toList();
      expect(ids.toSet().length, ids.length, reason: 'no duplicates');
      expect(ids, hasLength(48 + 5), reason: '46,47,48 skipped; 49..53 added');
    });
  });

  group('stale responses (searching as you type)', () {
    test('an older search answering AFTER a newer one is discarded — the '
        'grid keeps the latest search, not the last response to arrive',
        () async {
      final service = _ManualProductService();
      final notifier = ProductNotifier(service);

      final first = notifier.loadProducts(query: 'c'); // typed "c"
      final second = notifier.loadProducts(query: 'co'); // then "co"

      // "co" answers first, then the stale "c" answer limps in late.
      service.calls[1].reply.complete([_p(2)]);
      await second;
      service.calls[0].reply.complete([_p(1), _p(3), _p(4)]);
      await first;

      expect(notifier.state.products.map((p) => p.id), [2]);
      expect(notifier.state.isLoading, isFalse);
    });

    test('a stale FAILURE does not overwrite the newer successful result '
        'with an error', () async {
      final service = _ManualProductService();
      final notifier = ProductNotifier(service);

      final first = notifier.loadProducts(query: 'c');
      final second = notifier.loadProducts(query: 'co');

      service.calls[1].reply.complete([_p(2)]);
      await second;
      service.calls[0].reply.completeError(Exception('timeout'));
      await first;

      expect(notifier.state.error, isNull);
      expect(notifier.state.products.map((p) => p.id), [2]);
    });

    test('a loadMore that was in flight when a new search started is '
        'discarded, and cannot leave pagination blocked', () async {
      final service = _ManualProductService();
      final notifier = ProductNotifier(service);

      // Page 1 of query "a" loads and there is more to fetch.
      final load = notifier.loadProducts(query: 'a');
      service.calls.last.reply.complete(_range(1, 48));
      await load;
      expect(notifier.state.hasMore, isTrue);

      // The user scrolls (loadMore starts)…
      final staleMore = notifier.loadMore();
      expect(notifier.state.isLoadingMore, isTrue);
      final staleReply = service.calls.last.reply;

      // …then changes the search before it answers.
      final newLoad = notifier.loadProducts(query: 'b');
      service.calls.last.reply.complete(_range(100, 48));
      await newLoad;
      // The old page-2 answer arrives late.
      staleReply.complete(_range(200, 48));
      await staleMore;

      // The new search's list is untouched by the stale page…
      expect(notifier.state.products.first.id, 100);
      expect(notifier.state.products, hasLength(48));
      // …and pagination is NOT wedged: the flag is clear and hasMore is
      // still true, so scrolling continues to work for the new search.
      expect(notifier.state.isLoadingMore, isFalse);
      expect(notifier.state.hasMore, isTrue);

      final more = notifier.loadMore();
      service.calls.last.reply.complete(_range(300, 5));
      await more;
      expect(notifier.state.products, hasLength(53));
    });
  });
}
