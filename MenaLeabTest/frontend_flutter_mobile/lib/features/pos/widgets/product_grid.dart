import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:skeletonizer/skeletonizer.dart';

import '../../../core/config/pos_theme.dart';
import '../models/product_models.dart';
import '../services/settings_service.dart';
import 'product_card.dart';

/// Matches `mobile_pos_settings_screen.dart`'s own default so the grid
/// looks identical to before this setting was connected until an admin
/// actually changes it. Shared by [_ProductGridState] and
/// [ProductGridSkeleton] so the skeleton's layout always matches the real
/// grid it's standing in for.
const int _defaultColumns = 5;

/// Resolves the grid delegate both [ProductGrid] and [ProductGridSkeleton]
/// render with, from the same `posSettingsProvider` values — see
/// `_ProductGridState._gridDelegateFor`'s original doc comment (now here)
/// for why `productGridColumns` is a density knob, not a literal column
/// count, and why LIST uses a 1.5 aspect ratio rather than source's 3.2.
SliverGridDelegate _gridDelegateFor(String layout, int configuredColumns) {
  if (layout == 'LIST') {
    return const SliverGridDelegateWithFixedCrossAxisCount(
      crossAxisCount: 1,
      mainAxisSpacing: 8,
      childAspectRatio: 1.5,
    );
  }
  final columns = configuredColumns.clamp(1, 12);
  final density = layout == 'COMPACT' ? 1.25 : 1.0;
  final maxExtent = (800 / (columns * density)).clamp(90.0, 220.0);
  return SliverGridDelegateWithMaxCrossAxisExtent(
    maxCrossAxisExtent: maxExtent,
    crossAxisSpacing: 10,
    mainAxisSpacing: 10,
    childAspectRatio: 0.78,
  );
}

/// Defensive, never-throwing parsing shared by [_ProductGridState] and
/// [ProductGridSkeleton] — a bad/missing/differently-typed value from the
/// backend must fall back to the previous hardcoded layout, never break the
/// grid's render.
({String layout, int columns}) _resolveGridSettings(
  Map<String, dynamic>? posSettings,
) {
  final rawLayout = posSettings?['saleScreenLayout'];
  final layout = rawLayout is String ? rawLayout : 'GRID';
  final rawColumns = posSettings?['productGridColumns'];
  final columns = switch (rawColumns) {
    num n => n.toInt(),
    String s => int.tryParse(s) ?? _defaultColumns,
    _ => _defaultColumns,
  };
  return (layout: layout, columns: columns);
}

/// Ported from `frontend-flutter-pos/lib/features/pos/widgets/
/// product_grid.dart` — ADAPTED, not a byte-for-byte port. Two real
/// differences from source, both explained here and in DAY_06.md section
/// 10:
///
/// 1. **Column count**: source reads `productGridColumns` from
///    `posSettingsProvider` and uses it AS a literal
///    `SliverGridDelegateWithFixedCrossAxisCount.crossAxisCount` — fine for
///    a desktop viewport, but a phone in portrait can't fit anywhere near
///    the typical 4-6 columns an admin configures with a wide screen in
///    mind. CONNECTED (this session): still reads the same setting via the
///    same `posSettingsProvider`, but treats `productGridColumns` as a
///    DENSITY knob rather than a literal count — it scales
///    `SliverGridDelegateWithMaxCrossAxisExtent`'s target card width, so
///    raising the setting still shrinks cards / fits more per row and
///    lowering it still grows cards, on every device, without reintroducing
///    the "5 tiny unusable cards on a phone" problem a literal column count
///    would. `saleScreenLayout` is honored too: `LIST` switches to a real
///    single-column list (wide, short rows); `COMPACT` keeps the responsive
///    grid but with shorter cards; `GRID` (default) is unchanged from
///    before this connection — at the settings screen's own default of 5
///    columns, the resulting extent is exactly today's previous hardcoded
///    160px, so nothing visually changes until an admin actually adjusts
///    the setting.
/// 2. **Tap wiring**: source's `ProductGrid` calls
///    `ref.read(cartProvider.notifier).addItemFromProduct(p)` DIRECTLY
///    inside its own `onTap`/`onQuickAdd` — `cartProvider` doesn't exist
///    in `frontend_flutter_mobile` yet (Day 7 scope). This port instead
///    requires the caller to supply `onProductTap`/`onProductQuickAdd`
///    callbacks (bubbled up to `PosRegisterScreen`), and `cartQty` is
///    always 0 for now. Day 7 should either (a) wire the real
///    `cartProvider` calls directly into this widget to match source
///    exactly, restoring parity, or (b) keep the callback shape and wire
///    it from `PosRegisterScreen` instead — either is a reasonable choice
///    for Day 7 to make, but the callback-shape workaround here must not
///    be mistaken for finished cart integration.
class ProductGrid extends ConsumerStatefulWidget {
  final List<Product> products;
  final bool hasMore;
  final bool isLoadingMore;
  final VoidCallback onLoadMore;
  final void Function(Product) onProductTap;
  final void Function(Product)? onProductLongPress;
  final void Function(Product) onProductQuickAdd;
  final int Function(Product product)? cartQtyFor;

  const ProductGrid({
    super.key,
    required this.products,
    this.hasMore = false,
    this.isLoadingMore = false,
    required this.onLoadMore,
    required this.onProductTap,
    this.onProductLongPress,
    required this.onProductQuickAdd,
    this.cartQtyFor,
  });

  @override
  ConsumerState<ProductGrid> createState() => _ProductGridState();
}

class _ProductGridState extends ConsumerState<ProductGrid> {
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _loadMoreIfShort();
  }

  @override
  void didUpdateWidget(covariant ProductGrid oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Only when the product list actually changed (a page arrived, or a
    // search/filter replaced it) — NOT on every isLoadingMore flip, or a
    // failing request would be retried in a tight loop.
    if (oldWidget.products.length != widget.products.length) {
      _loadMoreIfShort();
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  /// A page that doesn't overflow the viewport leaves nothing to scroll, so
  /// no scroll event would ever ask for the next one — a tablet, or a grid
  /// with many columns, shows a whole first page without scrolling. Check
  /// once layout is done and keep going, page after page, until the grid
  /// overflows (or there is nothing more to load).
  void _loadMoreIfShort() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _onScroll();
    });
  }

  /// Triggers loadMore when scrolled within 200px of the bottom — same
  /// threshold as `[OLD/SOURCE]`.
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
    final totalCount = widget.hasMore ? itemCount + 1 : itemCount;

    final posSettings = ref.watch(posSettingsProvider).valueOrNull;
    final (:layout, :columns) = _resolveGridSettings(posSettings);

    return Container(
      color: PosTheme.backgroundPageOf(context),
      child: GridView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
        cacheExtent: 500,
        addAutomaticKeepAlives: true,
        gridDelegate: _gridDelegateFor(layout, columns),
        itemCount: totalCount,
        itemBuilder: (context, index) {
          if (index >= itemCount) {
            return const _LoadMoreIndicator();
          }

          final product = widget.products[index];
          return ProductCard(
            key: ValueKey('product_${product.id}_${product.stock}'),
            product: product,
            cartQty: widget.cartQtyFor?.call(product) ?? 0,
            onTap: widget.onProductTap,
            onQuickAdd: widget.onProductQuickAdd,
            onLongPress: widget.onProductLongPress,
          );
        },
      ),
    );
  }
}

/// Compact loading indicator shown at the bottom of the grid when loading
/// more — byte-identical to `[OLD/SOURCE]`.
class _LoadMoreIndicator extends StatelessWidget {
  const _LoadMoreIndicator();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: PosTheme.backgroundPageOf(context),
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
      ),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(16),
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

/// Shimmering placeholder shown in place of [ProductGrid] while the initial
/// product fetch (`ProductState.isLoading`) is in flight — same grid
/// delegate as the real thing (via [_gridDelegateFor]/[_resolveGridSettings])
/// so there's no size/column jump the moment products arrive, just real
/// cards fading in where the bones were. Ported from `frontend-flutter-pos`'s
/// `ProductGridSkeleton`, adapted to this port's own grid-delegate shape
/// (density-knob `SliverGridDelegateWithMaxCrossAxisExtent`, not source's
/// literal `crossAxisCount`) and its vertical (not horizontal) `ProductCard`.
class ProductGridSkeleton extends ConsumerWidget {
  const ProductGridSkeleton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final posSettings = ref.watch(posSettingsProvider).valueOrNull;
    final (:layout, :columns) = _resolveGridSettings(posSettings);

    return Container(
      color: PosTheme.backgroundPageOf(context),
      child: Skeletonizer(
        enabled: true,
        child: GridView.builder(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: _gridDelegateFor(layout, columns),
          // Enough tiles to fill the screen without scrolling; extras are
          // simply clipped by the Container/Scaffold around this grid.
          itemCount: layout == 'LIST' ? 6 : 12,
          itemBuilder: (context, index) => const _SkeletonProductCard(),
        ),
      ),
    );
  }
}

/// Bone-shaped stand-in for [ProductCard] — image area, category accent
/// stripe, name line, price line — so [ProductGridSkeleton] reads as
/// "product cards loading" rather than a generic shimmer block.
class _SkeletonProductCard extends StatelessWidget {
  const _SkeletonProductCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.hardEdge,
      decoration: BoxDecoration(
        color: PosTheme.backgroundCardOf(context),
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColorOf(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Expanded(child: Bone()),
          Container(height: 3, color: PosTheme.dividerColorOf(context)),
          const Padding(
            padding: EdgeInsets.fromLTRB(10, 8, 10, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Bone.text(width: 90, fontSize: 15),
                SizedBox(height: 6),
                Bone.text(width: 50, fontSize: 15),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
