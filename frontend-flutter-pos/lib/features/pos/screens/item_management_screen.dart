import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/product_provider.dart';
import '../widgets/product_grid.dart';
import '../models/product_models.dart';

/// Simple admin screen that lists products and allows basic management.
class ItemManagementScreen extends ConsumerWidget {
  const ItemManagementScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(productsProvider);
    final notifier = ref.read(productsProvider.notifier);
    // load once when entering screen
    if (state.isLoading && state.products.isEmpty) {
      Future.microtask(() => notifier.loadProducts());
    }

    Widget body;
    if (state.isLoading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (state.products.isEmpty) {
      body = const Center(child: Text('No products available'));
    } else {
      body = ProductGrid(
        products: state.products,
        hasMore: state.hasMore,
        isLoadingMore: state.isLoadingMore,
        onLoadMore: () => notifier.loadMore(),
        onProductTap: (prod) async {
          if (ModalRoute.of(context)?.isCurrent != true) return;
          final nameCtl = TextEditingController(text: prod.nameEn);
          final priceCtl =
              TextEditingController(text: prod.price.toString());
          final updated = await showDialog<Product?>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Edit Product'),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(controller: nameCtl,
                      decoration: const InputDecoration(labelText: 'Name')),
                  TextField(
                    controller: priceCtl,
                    decoration: const InputDecoration(labelText: 'Price'),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                  ),
                ],
              ),
              actions: [
                TextButton(onPressed: () => Navigator.of(ctx).pop(),
                    child: const Text('Cancel')),
                ElevatedButton(
                  onPressed: () {
                    final name = nameCtl.text.trim();
                    final price = double.tryParse(priceCtl.text) ?? 0;
                    if (name.isNotEmpty) {
                      Navigator.of(ctx).pop(
                          prod.copyWith(nameEn: name, price: price));
                    }
                  },
                  child: const Text('Save'),
                ),
              ],
            ),
          );
          if (updated != null) {
            await notifier.updateProduct(updated);
          }
        },
        onDelete: (prod) async {
          final confirm = await showDialog<bool>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Delete Product'),
              content:
                  Text('Are you sure you want to delete "${prod.nameEn}"?'),
              actions: [
                TextButton(onPressed: () => Navigator.of(ctx).pop(false),
                    child: const Text('Cancel')),
                ElevatedButton(onPressed: () => Navigator.of(ctx).pop(true),
                    child: const Text('Delete')),
              ],
            ),
          );
          if (confirm == true) {
            await notifier.deleteProduct(prod.id);
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Deleted ${prod.nameEn}')));
            }
          }
        },
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Item Management')),
      body: body,
      floatingActionButton: FloatingActionButton(
        tooltip: 'Add product',
        child: const Icon(Icons.add),
        onPressed: () async {
          final nameCtl = TextEditingController();
          final priceCtl = TextEditingController();
          final result = await showDialog<Product?>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Create Product'),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(controller: nameCtl,
                      decoration: const InputDecoration(labelText: 'Name')),
                  TextField(
                    controller: priceCtl,
                    decoration: const InputDecoration(labelText: 'Price'),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                  ),
                ],
              ),
              actions: [
                TextButton(onPressed: () => Navigator.of(ctx).pop(),
                    child: const Text('Cancel')),
                ElevatedButton(
                  onPressed: () {
                    final name = nameCtl.text.trim();
                    final price = double.tryParse(priceCtl.text) ?? 0;
                    if (name.isNotEmpty) {
                      Navigator.of(ctx).pop(Product.sample().copyWith(
                          id: 0, nameEn: name, price: price));
                    }
                  },
                  child: const Text('Create'),
                ),
              ],
            ),
          );
          if (result != null) {
            await notifier.addProduct(result);
          }
        },
      ),
    );
  }
}
