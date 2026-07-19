// POS screen — Loyverse-inspired clean layout
import 'package:flutter/foundation.dart' hide Category;
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/cart_provider.dart';
import '../providers/product_provider.dart';
import '../providers/category_provider.dart';
import '../models/product_models.dart';
import '../models/cart_models.dart';
import '../widgets/product_grid.dart';
import '../widgets/product_modifier_sheet.dart';
import '../widgets/cart_panel.dart';
import './_pos_drawer.dart';

/// Main POS screen with Loyverse-inspired design:
/// - Clean white header with store branding, search, notifications
/// - Horizontal category pills below header
/// - Product grid (main area, scrollable)
/// - Fixed cart sidebar (380px) on the left with totals and Charge button
class PosScreen extends ConsumerStatefulWidget {
  const PosScreen({super.key});

  @override
  ConsumerState<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends ConsumerState<PosScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() async {
      ref.read(productsProvider.notifier).loadProducts();
      // Sync tax rate from backend settings into the cart
      ref.read(cartProvider.notifier).syncTaxRate();
    });
  }

  @override
  Widget build(BuildContext context) {
    final prodState = ref.watch(productsProvider);
    final notifier = ref.read(productsProvider.notifier);

    Widget productArea;

    if (prodState.isLoading) {
      productArea = Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const CircularProgressIndicator(color: PosTheme.primaryGreen),
            const SizedBox(height: 16),
            Text(
              'Loading products...',
              style: TextStyle(
                color: PosTheme.textSecondary,
                fontSize: 14,
              ),
            ),
          ],
        ),
      );
    } else if (prodState.error != null) {
      productArea = Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: PosTheme.errorRed.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.cloud_off_rounded,
                  color: PosTheme.errorRed, size: 40),
            ),
            const SizedBox(height: 16),
            const Text(
              'Cannot connect to server',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w600,
                color: PosTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Using demo data instead',
              style: TextStyle(fontSize: 13, color: PosTheme.textSecondary),
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                OutlinedButton.icon(
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('Retry'),
                  onPressed: () => notifier.loadProducts(),
                ),
                const SizedBox(width: 12),
                OutlinedButton.icon(
                  icon: const Icon(Icons.settings, size: 18),
                  label: const Text('Settings'),
                  onPressed: () => Navigator.of(context).pushNamed('/settings'),
                ),
              ],
            ),
          ],
        ),
      );
    } else if (prodState.products.isEmpty) {
      productArea = Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inventory_2_outlined,
                size: 56, color: PosTheme.textHint),
            const SizedBox(height: 16),
            const Text(
              'No products available',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w500,
                color: PosTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Add products in Settings or connect the backend',
              style: TextStyle(fontSize: 13, color: PosTheme.textHint),
            ),
            const SizedBox(height: 20),
            OutlinedButton.icon(
              icon: const Icon(Icons.refresh, size: 18),
              label: const Text('Reload Products'),
              onPressed: () => notifier.loadProducts(),
            ),
          ],
        ),
      );
    } else {
      productArea = ProductGrid(
        products: prodState.products,
        hasMore: prodState.hasMore,
        isLoadingMore: prodState.isLoadingMore,
        onLoadMore: () => notifier.loadMore(),
        // Tap is handled directly by ProductGrid → addItemFromProduct
        // onProductTap: used as modifier sheet trigger via onQuickAdd
        onProductTap: (prod) async {
          final result = await showModalBottomSheet<CartItem>(
            context: context,
            isScrollControlled: true,
            shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.vertical(
                  top: Radius.circular(PosTheme.radiusLarge)),
            ),
            builder: (_) => ProductModifierSheet(product: prod),
          );
          if (result != null) {
            ref.read(cartProvider.notifier).addItem(result);
          }
        },
        // Long-press opens modifier sheet too (for mobile users)
        onProductLongPress: (prod) async {
          final result = await showModalBottomSheet<CartItem>(
            context: context,
            isScrollControlled: true,
            shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.vertical(
                  top: Radius.circular(PosTheme.radiusLarge)),
            ),
            builder: (_) => ProductModifierSheet(product: prod),
          );
          if (result != null) {
            ref.read(cartProvider.notifier).addItem(result);
          }
        },
      );
    }

    return Scaffold(
      appBar: _PosAppBar(),
      drawer: PosDrawer(),
      body: Row(
        children: [
          // ── Product area (left / main) ──
          Expanded(
            child: Column(
              children: [
                const _CategoryFilterBar(),
                Expanded(child: productArea),
              ],
            ),
          ),
          // ── Cart sidebar (fixed 380px, right side — Loyverse standard) ──
          Container(
            width: 380,
            decoration: const BoxDecoration(
              color: PosTheme.backgroundCard,
              border: Border(
                left: BorderSide(color: PosTheme.dividerColor),
              ),
            ),
            child: const CartPanel(),
          ),
        ],
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════
// App Bar — Loyverse-inspired clean top bar
// ═══════════════════════════════════════════════════════════════════
class _PosAppBar extends ConsumerStatefulWidget implements PreferredSizeWidget {
  @override
  ConsumerState<_PosAppBar> createState() => _PosAppBarState();

  @override
  Size get preferredSize => const Size.fromHeight(64);
}

class _PosAppBarState extends ConsumerState<_PosAppBar> {
  final TextEditingController _searchCtl = TextEditingController();
  Timer? _searchDebounce;

  @override
  void initState() {
    super.initState();
    _searchCtl.addListener(_onSearchChanged);
  }

  @override
  void dispose() {
    _searchCtl.removeListener(_onSearchChanged);
    _searchDebounce?.cancel();
    _searchCtl.dispose();
    super.dispose();
  }

  void _onSearchChanged() {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 300), () {
      final query = _searchCtl.text.trim();
      ref.read(productsProvider.notifier).searchProducts(query);
    });
  }

  @override
  Widget build(BuildContext context) {
    return AppBar(
      elevation: 0,
      backgroundColor: PosTheme.backgroundCard,
      toolbarHeight: 64,
      title: SizedBox(
        height: 64,
        child: Row(
          children: [
            // Store badge
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: PosTheme.primaryGreen,
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              child: const Icon(Icons.point_of_sale,
                  color: Colors.white, size: 22),
            ),
            const SizedBox(width: 12),
            const Text(
              'Kaknnea POS',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: PosTheme.textPrimary,
                fontSize: 18,
              ),
            ),
            const SizedBox(width: 20),
            // Search box (moved to left side)
            SizedBox(
              width: 280,
              child: TextField(
                controller: _searchCtl,
                decoration: InputDecoration(
                  hintText: 'Search products...',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  filled: true,
                  fillColor: PosTheme.backgroundPage,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                    borderSide: BorderSide.none,
                  ),
                  contentPadding: const EdgeInsets.symmetric(vertical: 0),
                  isDense: true,
                ),
                style: const TextStyle(fontSize: 14),
              ),
            ),
          ],
        ),
      ),
      actions: [
        IconButton(
          icon: const Icon(Icons.notifications_none,
              color: PosTheme.textSecondary),
          onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
                content: Text('Notifications coming soon'),
                duration: Duration(seconds: 1)),
          ),
        ),
        IconButton(
          icon: const Icon(Icons.settings_outlined,
              color: PosTheme.textSecondary),
          onPressed: () => Navigator.of(context).pushNamed('/settings'),
        ),
        if (kDebugMode)
          IconButton(
            key: const Key('simulate_scan'),
            icon: const Icon(Icons.bug_report, color: PosTheme.textSecondary),
            onPressed: () {
              final prods = ref.read(productsProvider).products;
              if (prods.isNotEmpty) {
                ref
                    .read(cartProvider.notifier)
                    .addProductByBarcode(prods.first.barcode);
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                      content: Text('Simulated scan ${prods.first.barcode}')),
                );
              }
            },
          ),
        const Padding(
          padding: EdgeInsets.only(right: 12, left: 4),
          child: CircleAvatar(
            backgroundColor: PosTheme.primaryGreen,
            radius: 16,
            child: Text('K',
                style: TextStyle(
                    color: Colors.white, fontWeight: FontWeight.w600)),
          ),
        ),
      ],
    );
  }
}

// ═══════════════════════════════════════════════════════════════════
// Category Filter Bar — Horizontal scrollable pills (Loyverse style)
// ═══════════════════════════════════════════════════════════════════
class _CategoryFilterBar extends ConsumerStatefulWidget {
  const _CategoryFilterBar({super.key});

  @override
  ConsumerState<_CategoryFilterBar> createState() => _CategoryFilterBarState();
}

class _CategoryFilterBarState extends ConsumerState<_CategoryFilterBar> {
  int? _selectedCategory;

  void _applyCategory(int? id) {
    final categoryId = (id == null || id <= 0) ? null : id;
    ref.read(productsProvider.notifier).filterByCategory(categoryId);
    setState(() => _selectedCategory = categoryId);
  }

  @override
  Widget build(BuildContext context) {
    final catState = ref.watch(categoriesProvider);
    final productsState = ref.watch(productsProvider);
    final products = productsState.products;
    final apiCats = catState.asData?.value ?? [];

    final List<Category> baseCats;
    if (apiCats.isNotEmpty) {
      baseCats = [];
      for (final c in apiCats) {
        baseCats.add(
          c is Category
              ? c
              : Category(
                  id: (c as dynamic).id as int,
                  nameEn: (c as dynamic).nameEn ?? 'Cat ${(c as dynamic).id}',
                  nameKm:
                      (c as dynamic).nameKm ?? 'កាតេកូរី ${(c as dynamic).id}',
                  active: true,
                ),
        );
      }
    } else {
      baseCats = <Category>{
        for (var p in products)
          Category(
            id: p.categoryId,
            nameEn: 'Cat ${p.categoryId}',
            nameKm: 'កាតេកូរី ${p.categoryId}',
            active: true,
          )
      }.toList();
    }

    final usedCats = [
      Category(id: -1, nameEn: 'All Items', nameKm: 'ទាំងអស់', active: true),
      ...baseCats,
    ];

    final selectedId = _selectedCategory;

    return Container(
      height: 56,
      decoration: const BoxDecoration(
        color: PosTheme.backgroundCard,
        border: Border(bottom: BorderSide(color: PosTheme.dividerColor)),
      ),
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        itemCount: usedCats.length,
        itemBuilder: (context, index) {
          final cat = usedCats[index];
          final isSelected =
              (cat.id <= 0 && selectedId == null) || cat.id == selectedId;
          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: GestureDetector(
              onTap: () => _applyCategory(cat.id <= 0 ? null : cat.id),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: isSelected
                      ? PosTheme.primaryGreen
                      : PosTheme.backgroundPage,
                  borderRadius: BorderRadius.circular(PosTheme.radiusPill),
                  border: Border.all(
                    color: isSelected
                        ? PosTheme.primaryGreen
                        : PosTheme.borderColor,
                    width: 1,
                  ),
                ),
                child: Center(
                  child: Text(
                    cat.nameEn,
                    style: TextStyle(
                      color: isSelected ? Colors.white : PosTheme.textSecondary,
                      fontWeight:
                          isSelected ? FontWeight.w600 : FontWeight.w400,
                      fontSize: 13,
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
