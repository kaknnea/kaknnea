// POS screen imports: Flutter, Riverpod, and local models/providers/widgets
import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/cart_provider.dart'; // Cart state management
import '../providers/product_provider.dart'; // Product state management
import '../models/product_models.dart'; // Product and Category models
import '../widgets/product_grid.dart'; // Product grid widget
import '../widgets/cart_panel.dart'; // Cart sidebar widget
import '../providers/category_provider.dart'; // Category state management
import './_pos_drawer.dart'; // Drawer widget

// productsProvider is defined in providers/product_provider.dart and
// exposes AsyncValue<List<Product>>. Import it instead of redefining here.

/// POS screen widget; updated to match ProPOS tablet design while still
/// leveraging existing providers for product/cart state.
class PosScreen extends ConsumerStatefulWidget {
  /// Main POS screen widget for tablet layout
  const PosScreen({super.key});

  @override
  ConsumerState<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends ConsumerState<PosScreen> {
  @override
  void initState() {
    super.initState();
    // Fetch products from API on screen load
    Future.microtask(() => ref.read(productsProvider.notifier).loadProducts());
  }

  @override
  Widget build(BuildContext context) {
    // Watch product provider for loading/data/error state
    final productsState = ref.watch(productsProvider);

    // Build product area based on provider state
    Widget productArea = const Center(child: CircularProgressIndicator());
    productsState.when(
      data: (products) {
        if (products.isEmpty) {
          productArea = const Center(child: Text('No products found.'));
        } else {
          // ProductGrid displays products and handles tap to add to cart
          productArea = ProductGrid(
            products: products,
            onProductTap: (prod) {
              ref.read(cartProvider.notifier).addItemFromProduct(prod);
            },
          );
        }
      },
      loading: () {
        productArea = const Center(child: CircularProgressIndicator());
      },
      error: (err, stack) {
        productArea = Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, color: Colors.red, size: 40),
              const SizedBox(height: 12),
              Text('Failed to load products',
                  style: TextStyle(color: Colors.red)),
              const SizedBox(height: 8),
              Text(err.toString(), style: const TextStyle(fontSize: 12)),
            ],
          ),
        );
      },
    );

    // Main layout: cart sidebar + product area
    return Scaffold(
      appBar: _PosAppBar(), // Custom app bar
      drawer: PosDrawer(), // Drawer navigation
      body: Row(
        children: [
          // Cart sidebar
          Container(
            width: 380,
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(right: BorderSide(color: Color(0xFFe2e8f0))),
            ),
            child: const CartPanel(),
          ),
          // Main product area
          Expanded(
            child: Column(
              children: [
                // Category filter bar
                const SizedBox(
                  height: 60,
                  child: _CategoryFilterBar(),
                ),
                // Product grid or loading/error
                Expanded(
                  child: productArea,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PosAppBar extends ConsumerStatefulWidget implements PreferredSizeWidget {
  @override
  ConsumerState<_PosAppBar> createState() => _PosAppBarState();

  @override
  Size get preferredSize => const Size.fromHeight(70);
}

class _PosAppBarState extends ConsumerState<_PosAppBar> {
  final TextEditingController _searchCtl = TextEditingController();
  int _activeNavIndex = 0;

  @override
  void initState() {
    super.initState();
    _searchCtl.addListener(_applySearch);
  }

  @override
  void dispose() {
    _searchCtl.removeListener(_applySearch);
    _searchCtl.dispose();
    super.dispose();
  }

  /// Applies search filter to products
  void _applySearch() {
    final query = _searchCtl.text.trim();
    ref.read(productsProvider.notifier).searchProducts(query);
  }

  @override
  Widget build(BuildContext context) {
    return AppBar(
      elevation: 0,
      backgroundColor: Colors.white,
      toolbarHeight: 70,
      title: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: const Color(0xFF2b6cee),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.point_of_sale, color: Colors.white),
            ),
            const SizedBox(width: 12),
            const Text('ProPOS',
                style: TextStyle(
                    fontWeight: FontWeight.bold, color: Colors.black)),
            const SizedBox(width: 24),
            const VerticalDivider(width: 1, indent: 15, endIndent: 15),
            const SizedBox(width: 24),
            _navButton("Register", Icons.dashboard, 0),
            _navButton("Orders", Icons.history, 1),
            _navButton("Stock", Icons.inventory_2, 2),
          ],
        ),
      ),
      actions: [
        SizedBox(
          width: 300,
          child: TextField(
            controller: _searchCtl,
            decoration: InputDecoration(
              hintText: "Search products...",
              prefixIcon: const Icon(Icons.search),
              filled: true,
              fillColor: const Color(0xFFf1f5f9),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide.none,
              ),
              contentPadding: const EdgeInsets.symmetric(vertical: 0),
            ),
          ),
        ),
        IconButton(
            onPressed: () {}, icon: const Icon(Icons.notifications_none)),
        IconButton(onPressed: () {}, icon: const Icon(Icons.settings_outlined)),
        if (kDebugMode)
          IconButton(
            key: const Key('simulate_scan'),
            icon: const Icon(Icons.bug_report),
            onPressed: () {
              final prods = ref.read(productsProvider).asData?.value ?? [];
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
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: CircleAvatar(backgroundColor: Colors.grey, radius: 18),
        ),
      ],
    );
  }

  Widget _navButton(String label, IconData icon, int idx) {
    final active = idx == _activeNavIndex;
    return Padding(
      padding: const EdgeInsets.only(right: 8.0),
      child: TextButton.icon(
        onPressed: () => setState(() => _activeNavIndex = idx),
        icon: Icon(icon,
            size: 20, color: active ? const Color(0xFF2b6cee) : Colors.grey),
        label: Text(label,
            style: TextStyle(
                color: active ? const Color(0xFF2b6cee) : Colors.grey)),
        style: TextButton.styleFrom(
          backgroundColor: active
              ? const Color(0xFF2b6cee).withOpacity(0.1)
              : Colors.transparent,
        ),
      ),
    );
  }
}

class _CategoryFilterBar extends ConsumerStatefulWidget {
  const _CategoryFilterBar({super.key});

  @override
  ConsumerState<_CategoryFilterBar> createState() => _CategoryFilterBarState();
}

class _CategoryFilterBarState extends ConsumerState<_CategoryFilterBar> {
  int? _selectedCategory;

  /// Applies category filter to products
  void _applyCategory(int? id) {
    // id <= 0 means reset filter
    final categoryId = (id == null || id <= 0) ? null : id;

    ref.read(productsProvider.notifier).filterByCategory(categoryId);

    setState(() {
      _selectedCategory = categoryId;
    });
  }

  @override
  Widget build(BuildContext context) {
    final catState = ref.watch(categoriesProvider);
    final productsState = ref.watch(productsProvider);
    final products = productsState.asData?.value ?? [];

    final apiCats = catState.asData?.value ?? [];

    // Normalize API categories or fall back to product-based categories.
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
      Category(
        id: -1,
        nameEn: 'All Items',
        nameKm: 'ទាំងអស់',
        active: true,
      ),
      ...baseCats
    ];

    return ListView.builder(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
      itemCount: usedCats.length,
      itemBuilder: (context, index) {
        final cat = usedCats[index];
        final selected = (cat.id <= 0 && _selectedCategory == null) ||
            cat.id == _selectedCategory;
        return Padding(
          padding: const EdgeInsets.only(right: 10),
          child: GestureDetector(
            onTap: () => _applyCategory(cat.id <= 0 ? null : cat.id),
            child: Chip(
              label: Text(cat.nameEn),
              backgroundColor:
                  selected ? const Color(0xFF2b6cee) : Colors.white,
              labelStyle:
                  TextStyle(color: selected ? Colors.white : Colors.black),
              side: BorderSide(color: Colors.grey[200]!),
            ),
          ),
        );
      },
    );
  }
}
