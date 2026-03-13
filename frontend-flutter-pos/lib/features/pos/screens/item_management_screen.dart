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
    final productsState = ref.watch(productsProvider);
    // load once when entering screen
    if (productsState is AsyncLoading) {
      ref.read(productsProvider.notifier).loadProducts();
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Item Management')),
      body: productsState.when(
        data: (list) {
          if (list.isEmpty) {
            return const Center(child: Text('No products available'));
          }
          return ProductGrid(
            products: list,
            onProductTap: (prod) async {
              // if another route (e.g. delete dialog) is visible, do nothing
              if (ModalRoute.of(context)?.isCurrent != true) return;
              // show edit dialog with fields prefilled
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
                      TextField(
                        controller: nameCtl,
                        decoration: const InputDecoration(labelText: 'Name'),
                      ),
                      TextField(
                        controller: priceCtl,
                        decoration: const InputDecoration(labelText: 'Price'),
                        keyboardType: const TextInputType.numberWithOptions(
                            decimal: true),
                      ),
                    ],
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Cancel'),
                    ),
                    ElevatedButton(
                      onPressed: () {
                        final name = nameCtl.text.trim();
                        final price = double.tryParse(priceCtl.text) ?? 0;
                        if (name.isNotEmpty) {
                          Navigator.of(ctx).pop(
                            prod.copyWith(nameEn: name, price: price),
                          );
                        }
                      },
                      child: const Text('Save'),
                    ),
                  ],
                ),
              );
              if (updated != null) {
                await ref
                    .read(productsProvider.notifier)
                    .updateProduct(updated);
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
                    TextButton(
                      onPressed: () => Navigator.of(ctx).pop(false),
                      child: const Text('Cancel'),
                    ),
                    ElevatedButton(
                      onPressed: () => Navigator.of(ctx).pop(true),
                      child: const Text('Delete'),
                    ),
                  ],
                ),
              );
              if (confirm == true) {
                await ref
                    .read(productsProvider.notifier)
                    .deleteProduct(prod.id);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Deleted ${prod.nameEn}')));
                }
              }
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Error: $e')),
      ),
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
                  TextField(
                    controller: nameCtl,
                    decoration: const InputDecoration(labelText: 'Name'),
                  ),
                  TextField(
                    controller: priceCtl,
                    decoration: const InputDecoration(labelText: 'Price'),
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: const Text('Cancel'),
                ),
                ElevatedButton(
                  onPressed: () {
                    final name = nameCtl.text.trim();
                    final price = double.tryParse(priceCtl.text) ?? 0;
                    if (name.isNotEmpty) {
                      Navigator.of(ctx).pop(
                        Product.sample().copyWith(
                          id: 0,
                          nameEn: name,
                          price: price,
                        ),
                      );
                    }
                  },
                  child: const Text('Create'),
                ),
              ],
            ),
          );
          if (result != null) {
            await ref.read(productsProvider.notifier).addProduct(result);
          }
        },
      ),
    );
  }
}
