import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/waiter_theme.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/bilingual.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/waiter_cart_item.dart';
import '../models/waiter_category.dart';
import '../models/waiter_product.dart';
import '../models/waiter_table.dart';
import '../providers/categories_provider.dart';
import '../providers/products_provider.dart';
import '../providers/waiter_cart_provider.dart';
import '../widgets/product_modifier_sheet.dart';
import 'cart_screen.dart';

/// Step 2 of the ordering flow: pick a category, then a product, for
/// [table] — same "category chips filter one product grid" behavior as
/// the QR customer menu (`frontend_flutter_qr_menu`'s `MenuScreen`) and
/// the POS product grid, reusing the same `GET /api/categories` /
/// `GET /api/products` staff endpoints rather than the public QR ones.
class ProductSelectionScreen extends ConsumerWidget {
  const ProductSelectionScreen({super.key, required this.table});

  final WaiterTable table;

  Future<void> _addProduct(
    final BuildContext context,
    final WidgetRef ref,
    final WaiterProduct product,
  ) async {
    final cartNotifier = ref.read(waiterCartProvider.notifier);
    final lineId = cartNotifier.nextLineId();

    if (product.modifierGroups.isEmpty) {
      cartNotifier.addItem(
        WaiterCartItem(lineId: lineId, product: product, quantity: 1),
      );
      return;
    }

    final item = await showProductModifierSheet(
      context,
      product: product,
      lineId: lineId,
    );
    if (item != null) {
      cartNotifier.addItem(item);
    }
  }

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final productsState = ref.watch(productsProvider);
    final categoriesState = ref.watch(categoriesProvider);
    final selectedCategoryId = ref.watch(selectedCategoryIdProvider);
    final cartItemCount = ref.watch(waiterCartItemCountProvider);
    final cartTotal = ref.watch(waiterCartTotalProvider);
    final language = ref.watch(appLanguageProvider);
    final l10n = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.productSelectionTitle(table.label))),
      body: Column(
        children: [
          categoriesState.maybeWhen(
            data: (final categories) => categories.isEmpty
                ? const SizedBox.shrink()
                : _CategoryChips(
                    categories: categories,
                    selectedCategoryId: selectedCategoryId,
                    language: language,
                  ),
            orElse: () => const SizedBox.shrink(),
          ),
          Expanded(
            child: productsState.when(
              data: (final products) {
                final filtered = selectedCategoryId == null
                    ? products
                    : products
                          .where(
                            (final p) => p.categoryId == selectedCategoryId,
                          )
                          .toList();
                if (filtered.isEmpty) {
                  return Center(child: Text(l10n.productSelectionEmpty));
                }
                return ListView.builder(
                  padding: const EdgeInsets.only(bottom: 80),
                  itemCount: filtered.length,
                  itemBuilder: (final context, final index) {
                    final product = filtered[index];
                    final categoryName = product.localizedCategoryName(
                      language,
                    );
                    return ListTile(
                      title: Text(product.localizedName(language)),
                      subtitle: categoryName != null
                          ? Text(categoryName)
                          : null,
                      trailing: Text(product.price.toStringAsFixed(2)),
                      onTap: () => _addProduct(context, ref, product),
                    );
                  },
                );
              },
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (final error, final _) => Center(child: Text('$error')),
            ),
          ),
        ],
      ),
      bottomNavigationBar: cartItemCount == 0
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(WaiterTheme.spacingMd),
                child: FilledButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (final _) => CartScreen(table: table),
                    ),
                  ),
                  child: Text(
                    '${l10n.productViewCart} ($cartItemCount) — ${cartTotal.toStringAsFixed(2)}',
                  ),
                ),
              ),
            ),
    );
  }
}

class _CategoryChips extends ConsumerWidget {
  const _CategoryChips({
    required this.categories,
    required this.selectedCategoryId,
    required this.language,
  });

  final List<WaiterCategory> categories;
  final int? selectedCategoryId;
  final AppLanguage language;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return SizedBox(
      height: 52,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(
          horizontal: WaiterTheme.spacingLg,
          vertical: WaiterTheme.spacingSm,
        ),
        itemCount: categories.length + 1,
        separatorBuilder: (final _, final _) =>
            const SizedBox(width: WaiterTheme.spacingSm),
        itemBuilder: (final context, final index) {
          if (index == 0) {
            return ChoiceChip(
              label: Text(
                l10n.categoryAll,
                style: TextStyle(color: Colors.black),
              ),
              selected: selectedCategoryId == null,
              onSelected: (final _) =>
                  ref.read(selectedCategoryIdProvider.notifier).state = null,
            );
          }
          final category = categories[index - 1];
          return ChoiceChip(
            label: Text(category.localizedName(language), style: TextStyle(color: Colors.black),),
            selected: selectedCategoryId == category.id,
            onSelected: (final _) =>
                ref.read(selectedCategoryIdProvider.notifier).state =
                    category.id,
          );
        },
      ),
    );
  }
}
