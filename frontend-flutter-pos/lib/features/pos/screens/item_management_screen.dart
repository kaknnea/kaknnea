import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/product_provider.dart';
import '../models/modifier_models.dart';
import '../models/product_models.dart';
import '../services/category_service.dart';
import '../services/demo_product_service.dart';
import '../services/modifier_service.dart';

/// Full end-to-end Item management screen.
///
/// - Lists all products with search & category filter
/// - Create / Edit / Delete products
/// - Syncs with backend API via ProductService
class ItemManagementScreen extends ConsumerStatefulWidget {
  const ItemManagementScreen({super.key});

  @override
  ConsumerState<ItemManagementScreen> createState() =>
      _ItemManagementScreenState();
}

class _ItemManagementScreenState extends ConsumerState<ItemManagementScreen> {
  final TextEditingController _searchCtl = TextEditingController();
  int? _filterCategoryId;
  String? _filterQuery;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(productsProvider.notifier).loadProducts());
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  void _search(String query) {
    setState(() => _filterQuery = query.isEmpty ? null : query);
    ref.read(productsProvider.notifier).searchProducts(query);
  }

  Future<void> _refresh() async {
    await ref
        .read(productsProvider.notifier)
        .loadProducts(query: _filterQuery, categoryId: _filterCategoryId);
  }

  Future<void> _createProduct() async {
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => const ProductFormScreen(isEdit: false),
      ),
    );
    if (result == true) await _refresh();
  }

  Future<void> _editProduct(Product product) async {
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => ProductFormScreen(isEdit: true, product: product),
      ),
    );
    if (result == true) await _refresh();
  }

  Future<void> _deleteProduct(Product product) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Product'),
        content: Text('Are you sure you want to delete "${product.nameEn}"?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: PosTheme.errorRed),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirm == true) {
      try {
        await ref.read(productsProvider.notifier).deleteProduct(product.id);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('"${product.nameEn}" deleted'),
              backgroundColor: PosTheme.successGreen,
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to delete: $e'),
              backgroundColor: PosTheme.errorRed,
            ),
          );
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(productsProvider);
    final products = state.products;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Items'),
        backgroundColor: PosTheme.backgroundCard,
        elevation: 0.5,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh',
            onPressed: _refresh,
          ),
        ],
      ),
      body: Column(
        children: [
          // ── Search bar ──
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            color: PosTheme.backgroundCard,
            child: TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: 'Search items by name or SKU...',
                prefixIcon: const Icon(Icons.search, size: 20),
                suffixIcon: _searchCtl.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear, size: 18),
                        onPressed: () {
                          _searchCtl.clear();
                          _search('');
                        },
                      )
                    : null,
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                contentPadding:
                    const EdgeInsets.symmetric(vertical: 0, horizontal: 12),
                isDense: true,
              ),
              style: const TextStyle(fontSize: 14),
              onChanged: (q) => _search(q.trim()),
            ),
          ),
          // ── Product list ──
          Expanded(
            child: state.isLoading && products.isEmpty
                ? const Center(child: CircularProgressIndicator())
                : products.isEmpty
                    ? const Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.inventory_2_outlined,
                                size: 48, color: PosTheme.textHint),
                            const SizedBox(height: 12),
                            const Text('No items found',
                                style: TextStyle(
                                    color: PosTheme.textSecondary,
                                    fontSize: 16)),
                            const SizedBox(height: 4),
                            const Text('Tap + to add a new item',
                                style: TextStyle(
                                    color: PosTheme.textHint, fontSize: 13)),
                          ],
                        ),
                      )
                    : RefreshIndicator(
                        onRefresh: _refresh,
                        child: ListView.builder(
                          padding: const EdgeInsets.all(12),
                          itemCount: products.length,
                          itemBuilder: (context, index) {
                            final product = products[index];
                            return _ProductListTile(
                              product: product,
                              onTap: () => _editProduct(product),
                              onDelete: () => _deleteProduct(product),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createProduct,
        icon: const Icon(Icons.add),
        label: const Text('Add Item'),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
      ),
    );
  }
}

/// List tile for a product — shows name, price, stock, category, status.
class _ProductListTile extends StatelessWidget {
  final Product product;
  final VoidCallback onTap;
  final VoidCallback onDelete;

  const _ProductListTile({
    required this.product,
    required this.onTap,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final p = product;
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(color: PosTheme.borderColor),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              // Product image / placeholder
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: PosTheme.primaryGreenLight,
                  borderRadius: BorderRadius.circular(8),
                  image: p.imageUrl != null && p.imageUrl!.isNotEmpty
                      ? DecorationImage(
                          image: NetworkImage(p.imageUrl!),
                          fit: BoxFit.cover,
                        )
                      : null,
                ),
                child: (p.imageUrl == null || p.imageUrl!.isEmpty)
                    ? const Icon(Icons.inventory_2,
                        color: PosTheme.primaryGreen, size: 24)
                    : null,
              ),
              const SizedBox(width: 12),
              // Name + SKU + category
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.nameEn.isNotEmpty ? p.nameEn : p.nameKm,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        if (p.sku.isNotEmpty)
                          Text(
                            'SKU: ${p.sku}',
                            style: const TextStyle(
                                fontSize: 11, color: PosTheme.textHint),
                          ),
                        if (p.sku.isNotEmpty && p.categoryNameEn != null)
                          const Text(' · ',
                              style: TextStyle(
                                  fontSize: 11, color: PosTheme.textHint)),
                        if (p.categoryNameEn != null)
                          Text(
                            p.categoryNameEn!,
                            style: const TextStyle(
                                fontSize: 11, color: PosTheme.textHint),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              // Price + stock
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '\$${p.price.toStringAsFixed(2)}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                      color: PosTheme.primaryGreen,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    p.trackInventory ? 'Stock: ${p.stock.toInt()}' : '—',
                    style: TextStyle(
                      fontSize: 11,
                      color: p.lowStock
                          ? PosTheme.warningAmber
                          : PosTheme.textHint,
                      fontWeight: p.lowStock ? FontWeight.w600 : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, size: 18, color: PosTheme.textHint),
            ],
          ),
        ),
      ),
    );
  }
}

/// Full-screen form for creating or editing a product.
/// Integrates with backend API via ProductService.
class ProductFormScreen extends ConsumerStatefulWidget {
  final bool isEdit;
  final Product? product;

  const ProductFormScreen({
    required this.isEdit,
    this.product,
  });

  @override
  ConsumerState<ProductFormScreen> createState() => ProductFormScreenState();
}

class ProductFormScreenState extends ConsumerState<ProductFormScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameEnCtl;
  late final TextEditingController _nameKmCtl;
  late final TextEditingController _skuCtl;
  late final TextEditingController _barcodeCtl;
  late final TextEditingController _priceCtl;
  late final TextEditingController _costCtl;
  late final TextEditingController _initialStockCtl;
  late final TextEditingController _lowStockCtl;
  late final TextEditingController _imageUrlCtl;
  late final TextEditingController _descriptionCtl;

  bool _active = true;
  bool _sellable = true;
  bool _purchasable = false;
  bool _trackInventory = false;
  int _categoryId = 0;
  String _productType = 'SALE_ITEM';
  bool _saving = false;
  List<Category> _categories = [];

  // ── Modifiers ──
  // A modifier GROUP (e.g. "Size", "Toppings") is applied to a product with
  // a switch here; the customer picks individual OPTIONS from that group
  // when the product is added to the cart (see ProductModifierSheet).
  List<ModifierGroupResponse> _modifierGroups = [];
  bool _loadingModifiers = true;
  late Set<int> _initialModifierGroupIds;
  late Set<int> _selectedModifierGroupIds;

  @override
  void initState() {
    super.initState();
    final p = widget.product;
    _initialModifierGroupIds =
        p?.modifierGroups.map((g) => g.id).toSet() ?? <int>{};
    _selectedModifierGroupIds = {..._initialModifierGroupIds};
    _loadModifierGroups();
    _nameEnCtl = TextEditingController(text: p?.nameEn ?? '');
    _nameKmCtl = TextEditingController(text: p?.nameKm ?? '');
    _skuCtl = TextEditingController(text: p?.sku ?? '');
    _barcodeCtl = TextEditingController(text: p?.barcode ?? '');
    _priceCtl = TextEditingController(
        text: p != null ? p.price.toStringAsFixed(2) : '');
    _costCtl =
        TextEditingController(text: p != null ? p.cost.toStringAsFixed(2) : '');
    _initialStockCtl = TextEditingController(
        text: p != null ? p.stock.toInt().toString() : '0');
    _lowStockCtl = TextEditingController(
        text: p != null ? p.lowStockThreshold.toInt().toString() : '5');
    _imageUrlCtl = TextEditingController(text: p?.imageUrl ?? '');
    _descriptionCtl = TextEditingController(text: p?.nameKm ?? '');
    if (p != null) {
      _active = p.active;
      _sellable = p.sellable;
      _purchasable = p.purchasable;
      _trackInventory = p.trackInventory;
      _categoryId = p.categoryId;
      _productType = p.productType;
    }
    // Load categories
    Future.microtask(() async {
      try {
        final service = ref.read(categoryServiceProvider);
        final cats = await service.list();
        if (mounted) {
          setState(() {
            _categories = cats.where((c) => c.active).toList();
          });
        }
      } catch (_) {}
    });
  }

  Future<void> _loadModifierGroups() async {
    try {
      final groups = await ref.read(modifierServiceProvider).getGroups();
      if (mounted) {
        setState(() {
          _modifierGroups = groups;
          _loadingModifiers = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingModifiers = false);
    }
  }

  @override
  void dispose() {
    _nameEnCtl.dispose();
    _nameKmCtl.dispose();
    _skuCtl.dispose();
    _barcodeCtl.dispose();
    _priceCtl.dispose();
    _costCtl.dispose();
    _initialStockCtl.dispose();
    _lowStockCtl.dispose();
    _imageUrlCtl.dispose();
    _descriptionCtl.dispose();
    super.dispose();
  }

  /// Pick an image: show dialog with URL entry or upload from file.
  Future<void> _pickImage(BuildContext context) async {
    final result = await showDialog<String>(
      context: context,
      builder: (ctx) {
        final urlCtl = TextEditingController();
        return AlertDialog(
          title: const Text('Product Image'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: urlCtl,
                decoration: const InputDecoration(
                  labelText: 'Image URL',
                  hintText: 'https://...',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.link, size: 18),
                  label: const Text('Use URL'),
                  onPressed: () {
                    final url = urlCtl.text.trim();
                    if (url.isNotEmpty) Navigator.of(ctx).pop(url);
                  },
                ),
              ),
              const Divider(height: 24),
              Text('Or upload from device',
                  style:
                      TextStyle(fontSize: 12, color: PosTheme.textSecondary)),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.upload_file, size: 18),
                  label: const Text('Upload Image'),
                  onPressed: () async {
                    // Start upload — backend returns the URL
                    try {
                      Navigator.of(ctx).pop('__uploading__');
                      // Will be handled after dialog closes
                    } catch (e) {
                      Navigator.of(ctx).pop(null);
                    }
                  },
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(null),
              child: const Text('Cancel'),
            ),
          ],
        );
      },
    );

    if (result != null && result != '__uploading__') {
      setState(() => _imageUrlCtl.text = result);
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;

    // Validate required fields (backend @NotBlank / @NotNull)
    if (_skuCtl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('SKU is required'),
          backgroundColor: PosTheme.errorRed,
        ),
      );
      return;
    }
    if (_barcodeCtl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Barcode is required'),
          backgroundColor: PosTheme.errorRed,
        ),
      );
      return;
    }
    if (_nameKmCtl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Khmer name is required'),
          backgroundColor: PosTheme.errorRed,
        ),
      );
      return;
    }
    if (_categoryId <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a category'),
          backgroundColor: PosTheme.errorRed,
        ),
      );
      return;
    }

    setState(() => _saving = true);

    try {
      final service = ref.read(productServiceProvider);
      final price = double.tryParse(_priceCtl.text) ?? 0;
      final cost = double.tryParse(_costCtl.text) ?? 0;
      final stock = int.tryParse(_initialStockCtl.text) ?? 0;

      final product = Product(
        id: widget.product?.id ?? 0,
        sku: _skuCtl.text.trim(),
        barcode: _barcodeCtl.text.trim(),
        nameEn: _nameEnCtl.text.trim(),
        nameKm: _nameKmCtl.text.trim(),
        imageUrl:
            _imageUrlCtl.text.trim().isEmpty ? null : _imageUrlCtl.text.trim(),
        cost: cost,
        price: price,
        active: _active,
        sellable: _sellable,
        purchasable: _purchasable,
        trackInventory: _trackInventory,
        productType: _productType,
        lowStockThreshold: (int.tryParse(_lowStockCtl.text) ?? 5).toDouble(),
        categoryId: _categoryId,
        stock: stock.toDouble(),
      );

      final saved = widget.isEdit
          ? await service.updateProduct(product)
          : await service.createProduct(product);

      await _syncModifierGroups(saved.id);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(widget.isEdit
                ? '"${product.nameEn}" updated'
                : '"${product.nameEn}" created'),
            backgroundColor: PosTheme.successGreen,
          ),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to save: $e'),
            backgroundColor: PosTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  /// Applies any modifier-switch changes to the saved product. `updateGroupProducts`
  /// replaces a whole group's product list, so each changed group's current list is
  /// read first and this product's id is added to or removed from it.
  ///
  /// The product itself has already been saved by the time this runs, so a
  /// failure here is reported as a non-fatal warning rather than failing the
  /// whole save.
  Future<void> _syncModifierGroups(int productId) async {
    final added = _selectedModifierGroupIds.difference(_initialModifierGroupIds);
    final removed = _initialModifierGroupIds.difference(_selectedModifierGroupIds);
    if (added.isEmpty && removed.isEmpty) return;

    final service = ref.read(modifierServiceProvider);
    try {
      for (final groupId in {...added, ...removed}) {
        final currentIds = (await service.getGroupProducts(groupId)).toSet();
        if (added.contains(groupId)) {
          currentIds.add(productId);
        } else {
          currentIds.remove(productId);
        }
        await service.updateGroupProducts(
          groupId: groupId,
          productIds: currentIds.toList(),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Item saved, but modifiers were not updated: $e'),
            backgroundColor: PosTheme.warningAmber,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.isEdit;
    return Scaffold(
      appBar: AppBar(
        title: Text(isEdit ? 'Edit Item' : 'New Item'),
        actions: [
          TextButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Save',
                    style: TextStyle(fontWeight: FontWeight.w600)),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // ── Basic Info ──
            _sectionHeader('Basic Info'),
            const SizedBox(height: 8),
            TextFormField(
              controller: _nameEnCtl,
              decoration: const InputDecoration(
                labelText: 'Name (English) *',
                border: OutlineInputBorder(),
              ),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _nameKmCtl,
              decoration: const InputDecoration(
                labelText: 'Name (Khmer) *',
                border: OutlineInputBorder(),
              ),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _skuCtl,
                    decoration: const InputDecoration(
                      labelText: 'SKU *',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Required' : null,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _barcodeCtl,
                    decoration: const InputDecoration(
                      labelText: 'Barcode *',
                      border: OutlineInputBorder(),
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Required' : null,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // ── Category (Loyverse-style dropdown) ──
            _sectionHeader('Category'),
            const SizedBox(height: 8),
            DropdownButtonFormField<int>(
              value: _categoryId > 0 ? _categoryId : null,
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                hintText: 'Select a category',
              ),
              items: _categories
                  .map((cat) => DropdownMenuItem(
                        value: cat.id,
                        child: Text(cat.nameEn),
                      ))
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _categoryId = v);
              },
              validator: (v) => (v == null || v <= 0) ? 'Required' : null,
            ),
            const SizedBox(height: 16),

            // ── Description (Loyverse-style) ──
            _sectionHeader('Description (optional)'),
            const SizedBox(height: 8),
            TextFormField(
              controller: _descriptionCtl,
              decoration: const InputDecoration(
                hintText: 'Additional details visible in POS ticket',
                border: OutlineInputBorder(),
              ),
              maxLines: 2,
            ),
            const SizedBox(height: 16),

            // ── Pricing ──
            _sectionHeader('Pricing'),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _priceCtl,
                    decoration: const InputDecoration(
                      labelText: 'Sell Price *',
                      prefixText: '\$ ',
                      border: OutlineInputBorder(),
                    ),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    validator: (v) {
                      if (v == null || v.trim().isEmpty) return 'Required';
                      if (double.tryParse(v.trim()) == null) {
                        return 'Invalid number';
                      }
                      return null;
                    },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _costCtl,
                    decoration: const InputDecoration(
                      labelText: 'Cost',
                      prefixText: '\$ ',
                      border: OutlineInputBorder(),
                    ),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // ── Inventory ──
            _sectionHeader('Inventory'),
            const SizedBox(height: 8),
            SwitchListTile(
              value: _trackInventory,
              contentPadding: EdgeInsets.zero,
              title: const Text('Track inventory'),
              subtitle: const Text('Manage stock quantity'),
              onChanged: (v) => setState(() => _trackInventory = v),
            ),
            if (_trackInventory) ...[
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _initialStockCtl,
                      decoration: const InputDecoration(
                        labelText: 'Initial Stock',
                        border: OutlineInputBorder(),
                      ),
                      keyboardType: TextInputType.number,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextFormField(
                      controller: _lowStockCtl,
                      decoration: const InputDecoration(
                        labelText: 'Low Stock Alert',
                        border: OutlineInputBorder(),
                      ),
                      keyboardType: TextInputType.number,
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 16),

            // ── Status ──
            _sectionHeader('Status'),
            const SizedBox(height: 8),
            SwitchListTile(
              value: _active,
              contentPadding: EdgeInsets.zero,
              title: const Text('Active'),
              subtitle: const Text('Product is available for sale'),
              onChanged: (v) => setState(() => _active = v),
            ),
            SwitchListTile(
              value: _sellable,
              contentPadding: EdgeInsets.zero,
              title: const Text('Sellable'),
              subtitle: const Text('Can be sold in POS'),
              onChanged: (v) => setState(() => _sellable = v),
            ),
            const SizedBox(height: 16),

            // ── Modifiers ──
            _sectionHeader('Modifiers'),
            const SizedBox(height: 8),
            if (_loadingModifiers)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 8),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              )
            else if (_modifierGroups.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  'No modifiers yet. Create one from Modifiers management first.',
                  style: TextStyle(fontSize: 13, color: Colors.grey.shade600),
                ),
              )
            else
              ..._modifierGroups.map((group) {
                final name = group.nameEn.isNotEmpty ? group.nameEn : group.nameKm;
                final optionNames = group.options.isEmpty
                    ? 'No options'
                    : group.options.map((o) => o.nameEn).join(', ');
                return SwitchListTile(
                  value: _selectedModifierGroupIds.contains(group.id),
                  contentPadding: EdgeInsets.zero,
                  title: Text(name),
                  subtitle: Text(optionNames,
                      maxLines: 1, overflow: TextOverflow.ellipsis),
                  onChanged: (v) => setState(() {
                    if (v) {
                      _selectedModifierGroupIds.add(group.id);
                    } else {
                      _selectedModifierGroupIds.remove(group.id);
                    }
                  }),
                );
              }),
            const SizedBox(height: 16),

            // ── Image ──
            _sectionHeader('Image'),
            const SizedBox(height: 8),
            // Image preview
            if (_imageUrlCtl.text.isNotEmpty)
              Container(
                height: 120,
                margin: const EdgeInsets.only(bottom: 8),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  image: DecorationImage(
                    image: NetworkImage(_imageUrlCtl.text),
                    fit: BoxFit.cover,
                    onError: (_, __) {},
                  ),
                ),
              ),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _imageUrlCtl,
                    decoration: const InputDecoration(
                      labelText: 'Image URL',
                      hintText: 'https://example.com/image.jpg',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
                const SizedBox(width: 8),
                // Upload button
                SizedBox(
                  height: 48,
                  child: ElevatedButton(
                    onPressed: () => _pickImage(context),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: PosTheme.backgroundPage,
                      foregroundColor: PosTheme.textPrimary,
                      side: BorderSide(color: PosTheme.borderColor),
                      elevation: 0,
                    ),
                    child: const Icon(Icons.upload, size: 20),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 32),

            // ── Save button ──
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton.icon(
                onPressed: _saving ? null : _save,
                icon: _saving
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.save),
                label: Text(_saving
                    ? 'Saving...'
                    : (isEdit ? 'Update Item' : 'Create Item')),
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.primaryGreen,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _sectionHeader(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontWeight: FontWeight.w700,
        fontSize: 14,
        color: PosTheme.textSecondary,
      ),
    );
  }
}
