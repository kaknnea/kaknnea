import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/product_models.dart';
import '../services/product_service.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/providers/
/// product_provider.dart` — COPY/ADAPT NEARLY EXACTLY (`addProduct`/
/// `updateProduct`/`deleteProduct` dropped — admin CRUD, out of this
/// task's Day 4-10 scope; everything a cashier-facing product grid needs —
/// load/search/filter/paginate — is unchanged).
class ProductState {
  final List<Product> products;
  final bool isLoading;
  final bool isLoadingMore;
  final bool hasMore;
  final int currentPage;
  final int totalCount;
  final String? error;

  const ProductState({
    this.products = const [],
    this.isLoading = false,
    this.isLoadingMore = false,
    this.hasMore = true,
    this.currentPage = 0,
    this.totalCount = 0,
    this.error,
  });

  ProductState copyWith({
    List<Product>? products,
    bool? isLoading,
    bool? isLoadingMore,
    bool? hasMore,
    int? currentPage,
    int? totalCount,
    String? error,
  }) {
    return ProductState(
      products: products ?? this.products,
      isLoading: isLoading ?? this.isLoading,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      hasMore: hasMore ?? this.hasMore,
      currentPage: currentPage ?? this.currentPage,
      totalCount: totalCount ?? this.totalCount,
      error: error ?? this.error,
    );
  }
}

final productsProvider =
    StateNotifierProvider<ProductNotifier, ProductState>((ref) {
  final service = ref.watch(productServiceProvider);
  return ProductNotifier(service);
});

class ProductNotifier extends StateNotifier<ProductState> {
  final ProductService _service;

  /// Page size of the register's product grid ([loadProducts] with
  /// `paged: true`): a small first page so the grid appears fast, then more
  /// as the cashier scrolls near the bottom. 24 divides evenly into 2, 3, 4
  /// and 6 columns, so a page never ends on a ragged row.
  static const int gridPageSize = 24;

  /// Page size for every other screen ([loadProducts] without `paged`):
  /// those want the whole matching set (they loop [loadMore] until
  /// [ProductState.hasMore] is false), so fewer, bigger requests suit them.
  static const int _bulkPageSize = 48;

  /// Most a paged [refresh] re-fetches in one request when the grid has
  /// scrolled far — kept under the backend's 500-item page cap.
  static const int _maxRefreshSize = 20 * gridPageSize;

  String? _currentQuery;
  int? _currentCategoryId;
  bool _paged = false;

  // Bumped on every loadProducts() call. loadProducts and loadMore capture
  // it before their network await and discard their result if it no longer
  // matches by the time the response comes back — otherwise overlapping
  // calls (e.g. one per keystroke while searching, with no debounce/
  // cancellation upstream) race on this shared state: a stale loadMore can
  // append pages onto a list a newer loadProducts already reset, and the
  // two keep leapfrogging hasMore/currentPage, so products never converges
  // and instead grows without bound across a session.
  int _requestId = 0;

  ProductNotifier(this._service) : super(const ProductState(isLoading: true));

  List<Product> get currentProducts => state.products;

  int get _pageSize => _paged ? gridPageSize : _bulkPageSize;

  /// One page of the current query/category. The unfiltered "All" view of a
  /// paged load asks the catalog endpoint for just that slice; filtered
  /// views (and every non-paged load) go through [ProductService.getProducts].
  Future<List<Product>> _fetch({required int page, required int size}) {
    if (_paged && _currentQuery == null && _currentCategoryId == null) {
      return _service.getCatalogPage(page: page, size: size);
    }
    return _service.getProducts(
      query: _currentQuery,
      categoryId: _currentCategoryId,
      page: page,
      size: size,
    );
  }

  /// Whether another page may follow a fetch that asked for [requested]
  /// products and got [returned].
  ///
  /// Only a paged request can have a next page. An unpaged unfiltered load
  /// already returned the ENTIRE catalog (ApiProductService hits the
  /// unpaginated /api/products/pos-catalog and ignores page/size), so
  /// comparing its length with the page size would keep hasMore true
  /// forever once the catalog outgrows it, and loadMore() would re-fetch
  /// the whole catalog in an endless loop.
  ///
  /// For a paged request: exactly [requested] means a full page, so there
  /// may be more; FEWER means that was the last page (this is how a
  /// catalog smaller than a page ends up with no more loading); MORE means
  /// the server ignored page/size — an older backend — and already sent
  /// everything, so there is nothing further to fetch either.
  bool _moreAfter(int returned, int requested) {
    final pagedRequest =
        _paged || _currentQuery != null || _currentCategoryId != null;
    return pagedRequest && returned == requested;
  }

  /// Initial load (page 0). Resets pagination.
  ///
  /// [paged] is for the register's grid: load [gridPageSize] products now
  /// and the rest on demand through [loadMore]. Every other caller (stock
  /// screens, purchase/transfer orders, recipes, item management, …)
  /// leaves it off and, unfiltered, gets the whole catalog in one call as
  /// before.
  Future<void> loadProducts({
    String? query,
    int? categoryId,
    bool paged = false,
  }) async {
    final requestId = ++_requestId;
    _currentQuery = query;
    _currentCategoryId = categoryId;
    _paged = paged;
    final size = _pageSize;

    state = state.copyWith(
      isLoading: true,
      error: null,
      currentPage: 0,
      hasMore: true,
      // A loadMore still in flight is about to be discarded as stale (see
      // [_requestId]) and would never get to clear its own flag — reset it
      // here so a superseded load can't leave pagination blocked for good.
      isLoadingMore: false,
    );

    try {
      final list = await _fetch(page: 0, size: size);
      if (requestId != _requestId) return;
      state = state.copyWith(
        products: List.of(list),
        isLoading: false,
        hasMore: _moreAfter(list.length, size),
        currentPage: 0,
        totalCount: list.length,
      );
    } catch (e) {
      if (requestId != _requestId) return;
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  /// Loads the next page and appends products. Called on scroll-to-bottom.
  Future<void> loadMore() async {
    if (state.isLoadingMore || !state.hasMore) return;

    final requestId = _requestId;
    state = state.copyWith(isLoadingMore: true);
    final nextPage = state.currentPage + 1;
    final size = _pageSize;

    try {
      final list = await _fetch(page: nextPage, size: size);
      if (requestId != _requestId) return;
      final existingIds = state.products.map((p) => p.id).toSet();
      final updatedProducts = [
        ...state.products,
        ...list.where((p) => !existingIds.contains(p.id)),
      ];
      state = state.copyWith(
        products: updatedProducts,
        isLoadingMore: false,
        hasMore: _moreAfter(list.length, size),
        currentPage: nextPage,
        totalCount: updatedProducts.length,
      );
    } catch (e) {
      // A superseded load must not touch state a newer load now owns.
      if (requestId != _requestId) return;
      state = state.copyWith(isLoadingMore: false);
    }
  }

  /// Search helper. [paged]: see [loadProducts].
  Future<void> searchProducts(String query, {bool paged = false}) async {
    await loadProducts(query: query.isEmpty ? null : query, paged: paged);
  }

  /// Finds one exact barcode match without replacing the product grid state.
  Future<Product?> findByBarcode(String barcode) {
    return _service.findByBarcode(barcode);
  }

  /// Category filter helper. [paged]: see [loadProducts].
  Future<void> filterByCategory(int? categoryId, {bool paged = false}) async {
    await loadProducts(categoryId: categoryId, paged: paged);
  }

  /// Re-fetches the current products with the active search/filter.
  ///
  /// Fired by every `catalogUpdated` event and socket reconnect (and after
  /// every create/update/delete below), so on the register's paged grid it
  /// must not undo the cashier's scrolling: it re-fetches everything loaded
  /// so far in ONE request (rounded up to whole pages, capped at
  /// [_maxRefreshSize]) and does it silently — no `isLoading`, which would
  /// swap the grid for its skeleton and drop the scroll position.
  /// [ProductState.currentPage] is set to the last page covered so
  /// [loadMore] carries on from the right offset.
  Future<void> refresh() async {
    if (!_paged) {
      await loadProducts(query: _currentQuery, categoryId: _currentCategoryId);
      return;
    }

    // A load (the grid's first one, or a search/filter) may still be in
    // flight — at startup the socket connecting fires this right after the
    // grid's own first load. Bumping the id below discards that load's
    // answer, so THIS request has to finish the job: it fetches the same
    // thing (same query/category/mode), and must clear `isLoading`, or the
    // grid stays on its skeleton for good.
    final finishesALoad = state.isLoading;
    final requestId = ++_requestId;
    final pagesLoaded = max(1, (state.products.length / gridPageSize).ceil());
    final size = min(pagesLoaded * gridPageSize, _maxRefreshSize);
    try {
      final list = await _fetch(page: 0, size: size);
      if (requestId != _requestId) return;
      state = state.copyWith(
        products: List.of(list),
        isLoading: false,
        hasMore: _moreAfter(list.length, size),
        currentPage: size ~/ gridPageSize - 1,
        totalCount: list.length,
        // The bump above discarded any loadMore that was in flight.
        isLoadingMore: false,
      );
    } catch (e) {
      if (requestId != _requestId) return;
      // A silent refresh keeps what is on screen (the next catalog event
      // retries). But if it took over a load that was still spinning, that
      // load can no longer report — surface the failure so the screen shows
      // its error/retry state instead of loading forever.
      state = state.copyWith(
        isLoading: false,
        isLoadingMore: false,
        error: finishesALoad ? e.toString() : null,
      );
    }
  }

  /// Admin CRUD — added for the mobile Item Management screens (no desktop
  /// equivalent method names to mirror since desktop's `addProduct`/
  /// `updateProduct`/`deleteProduct` live on the same-named notifier
  /// methods; kept here rather than dropped, unlike the rest of this file's
  /// original "out of scope" note).
  Future<Product> createProduct(Product product) async {
    final created = await _service.createProduct(product);
    await refresh();
    return created;
  }

  Future<Product> updateProduct(Product product) async {
    final updated = await _service.updateProduct(product);
    await refresh();
    return updated;
  }

  Future<void> deleteProduct(int id) async {
    await _service.deleteProduct(id);
    await refresh();
  }
}
