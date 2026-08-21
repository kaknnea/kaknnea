import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/models/modifier_option.dart';
import '../../../core/models/product.dart';
import '../../../core/models/selected_modifier.dart';
import '../../../core/providers/cart_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/money_formatter.dart';
import '../../../l10n/generated/app_localizations.dart';
import 'modifier_group_selector.dart';

/// Shows the product-detail / modifier-picker bottom sheet and, on submit,
/// adds the configured line to the cart. Returns once the sheet is closed
/// (either by adding or dismissing).
Future<void> showProductDetailSheet(
  BuildContext context, {
  required Product product,
  required MoneyFormatter formatter,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (context) =>
        ProductDetailSheet(product: product, formatter: formatter),
  );
}

class ProductDetailSheet extends ConsumerStatefulWidget {
  const ProductDetailSheet({
    super.key,
    required this.product,
    required this.formatter,
  });

  final Product product;
  final MoneyFormatter formatter;

  @override
  ConsumerState<ProductDetailSheet> createState() => _ProductDetailSheetState();
}

class _ProductDetailSheetState extends ConsumerState<ProductDetailSheet> {
  final Map<int, Set<int>> _selectedOptionIdsByGroup = {};
  int _quantity = 1;

  @override
  void initState() {
    super.initState();
    for (final group in widget.product.modifierGroups) {
      _selectedOptionIdsByGroup[group.id] = <int>{};
    }
  }

  bool get _allRequiredSatisfied => widget.product.modifierGroups
      .where((g) => g.required)
      .every((g) => (_selectedOptionIdsByGroup[g.id]?.isNotEmpty ?? false));

  void _toggle(int groupId, bool multiSelect, ModifierOption option) {
    setState(() {
      final current = _selectedOptionIdsByGroup[groupId] ?? <int>{};
      if (multiSelect) {
        if (current.contains(option.id)) {
          current.remove(option.id);
        } else {
          current.add(option.id);
        }
      } else {
        current
          ..clear()
          ..add(option.id);
      }
      _selectedOptionIdsByGroup[groupId] = current;
    });
  }

  double get _unitPrice {
    var total = widget.product.price;
    for (final group in widget.product.modifierGroups) {
      final selectedIds = _selectedOptionIdsByGroup[group.id] ?? const <int>{};
      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          total += option.priceDelta;
        }
      }
    }
    return total;
  }

  void _addToCart() {
    if (!_allRequiredSatisfied) return;
    final selections = <SelectedModifier>[];
    for (final group in widget.product.modifierGroups) {
      final selectedIds = _selectedOptionIdsByGroup[group.id] ?? const <int>{};
      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          selections.add(
            SelectedModifier.from(
              groupId: group.id,
              groupNameEn: group.nameEn,
              groupNameKm: group.nameKm,
              option: option,
            ),
          );
        }
      }
    }
    final result = ref
        .read(cartProvider.notifier)
        .addItem(
          product: widget.product,
          quantity: _quantity,
          modifiers: selections,
        );
    if (!result.ok) {
      final l10n = AppLocalizations.of(context);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(
              l10n.cartOnlyStockAvailable(result.stockCapAvailableQty ?? 0),
            ),
          ),
        );
      return;
    }
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final isKhmer = ref.watch(appLanguageProvider).isKhmer;
    final product = widget.product;
    final name = product.nameFor(isKhmer: isKhmer);

    return DraggableScrollableSheet(
      initialChildSize: 0.85,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      expand: false,
      builder: (context, scrollController) {
        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: theme.colorScheme.outlineVariant,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            Expanded(
              child: ListView(
                controller: scrollController,
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
                children: [
                  AspectRatio(
                    aspectRatio: 1.8,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child:
                          (product.imageUrl == null ||
                              product.imageUrl!.isEmpty)
                          ? Container(
                              color: theme.colorScheme.surfaceContainerHighest,
                              child: Icon(
                                Icons.restaurant_menu,
                                size: 48,
                                color: theme.colorScheme.onSurfaceVariant
                                    .withValues(alpha: 0.6),
                              ),
                            )
                          : Image.network(
                              product.imageUrl!,
                              fit: BoxFit.cover,
                              errorBuilder: (context, error, stackTrace) =>
                                  Container(
                                    color: theme
                                        .colorScheme
                                        .surfaceContainerHighest,
                                    child: Icon(
                                      Icons.restaurant_menu,
                                      size: 48,
                                      color: theme.colorScheme.onSurfaceVariant
                                          .withValues(alpha: 0.6),
                                    ),
                                  ),
                            ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    name,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    widget.formatter.format(product.price),
                    style: theme.textTheme.titleMedium?.copyWith(
                      color: theme.colorScheme.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (product.description?.isNotEmpty == true) ...[
                    const SizedBox(height: 10),
                    Text(
                      product.description!,
                      style: theme.textTheme.bodyMedium,
                    ),
                  ],
                  for (final group in product.modifierGroups) ...[
                    const SizedBox(height: 20),
                    ModifierGroupSelector(
                      group: group,
                      name: group.nameFor(isKhmer: isKhmer),
                      selectedOptionIds:
                          _selectedOptionIdsByGroup[group.id] ?? const <int>{},
                      formatter: widget.formatter,
                      optionName: (o) => o.nameFor(isKhmer: isKhmer),
                      onToggle: (option) =>
                          _toggle(group.id, group.multiSelect, option),
                    ),
                  ],
                  const SizedBox(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        l10n.productQuantity,
                        style: theme.textTheme.titleSmall,
                      ),
                      _QuantityStepper(
                        quantity: _quantity,
                        onChanged: (q) => setState(() => _quantity = q),
                      ),
                    ],
                  ),
                  const SizedBox(height: 90),
                ],
              ),
            ),
            SafeArea(
              minimum: const EdgeInsets.fromLTRB(20, 0, 20, 16),
              child: SizedBox(
                height: 52,
                child: FilledButton(
                  onPressed: _allRequiredSatisfied ? _addToCart : null,
                  child: Text(
                    '${l10n.productAddToOrder} · ${widget.formatter.format(_unitPrice * _quantity)}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _QuantityStepper extends StatelessWidget {
  const _QuantityStepper({required this.quantity, required this.onChanged});

  final int quantity;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _StepperButton(
          icon: Icons.remove,
          onTap: quantity > 1 ? () => onChanged(quantity - 1) : null,
        ),
        SizedBox(
          width: 36,
          child: Text(
            '$quantity',
            textAlign: TextAlign.center,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        _StepperButton(icon: Icons.add, onTap: () => onChanged(quantity + 1)),
      ],
    );
  }
}

class _StepperButton extends StatelessWidget {
  const _StepperButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final enabled = onTap != null;
    return Material(
      color: enabled
          ? theme.colorScheme.primaryContainer
          : theme.colorScheme.surfaceContainerHighest,
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox(
          width: 40,
          height: 40,
          child: Icon(
            icon,
            size: 20,
            color: enabled
                ? theme.colorScheme.onPrimaryContainer
                : theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}
