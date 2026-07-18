import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';
import '../models/product_models.dart';
import 'product_card.dart';

/// High-performance product grid with:
/// - Fixed 4 columns (Loyverse-style)
/// - Infinite scroll pagination (load-more)
/// - Automatic keep-alive for smooth scrolling
/// - Scroll controller for load-more detection
class ProductGrid extends StatefulWidget {
  final List<Product> products;
  final bool hasMore;
  final bool isLoadingMore;
  final VoidCallback onLoadMore;
  final void Function(Product)? onProductTap;
  final void Function(Product)? onProductLongPress;
  final void Function(Product)? onDelete;

  const ProductGrid({
    super.key,
    required this.products,
    this.hasMore = false,
    this.isLoadingMore = false,
    required this.onLoadMore,
    this.onProductTap,
    this.onProductLongPress,
    this.onDelete,
  });

  @override
  State<ProductGrid> createState() => _ProductGridState();
}

class _ProductGridState extends State<ProductGrid> {
  final ScrollController _scrollController = ScrollController();

  static const int _fixedColumns = 4;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  /// Triggers loadMore when scrolled within 200px of the bottom.
  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final maxScroll = _scrollController.position.maxScrollExtent;
    final currentScroll = _scrollController.position.pixels;
    if (currentScroll >= maxScroll - 200 &&
        widget.hasMore &&
        !widget.isLoadingMore) {
      widget.onLoadMore();
    }
  }

  @override
  Widget build(BuildContext context) {
    final itemCount = widget.products.length;
    // Add one extra item for the loading indicator when paginating
    final totalCount = widget.hasMore ? itemCount + 1 : itemCount;

    return Container(
      color: PosTheme.backgroundPage,
      child: GridView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        // Cache extent so off-screen items aren't rebuilt from scratch
        cacheExtent: 500,
        // Keep grid children alive during scrolling
        addAutomaticKeepAlives: true,
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: _fixedColumns,
          crossAxisSpacing: 10,
          mainAxisSpacing: 10,
          childAspectRatio: 0.95,
        ),
        itemCount: totalCount,
        itemBuilder: (context, index) {
          // Last item is the loading indicator
          if (index >= itemCount) {
            return const _LoadMoreIndicator();
          }

          final product = widget.products[index];
          // Use ValueKey for stable widget identity during rebuilds
          return ProductCard(
            key: ValueKey('product_${product.id}_${product.stock}'),
            product: product,
            onTap: widget.onProductTap,
            onLongPress: widget.onProductLongPress,
            onQuickAdd: widget.onProductTap,
            onDelete: widget.onDelete,
          );
        },
      ),
    );
  }
}

/// Compact loading indicator shown at the bottom of the grid when loading more.
class _LoadMoreIndicator extends StatelessWidget {
  const _LoadMoreIndicator();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: PosTheme.backgroundPage,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
      ),
      child: const Center(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: SizedBox(
            width: 24,
            height: 24,
            child: CircularProgressIndicator(
              strokeWidth: 2.5,
              color: PosTheme.primaryGreen,
            ),
          ),
        ),
      ),
    );
  }
}
