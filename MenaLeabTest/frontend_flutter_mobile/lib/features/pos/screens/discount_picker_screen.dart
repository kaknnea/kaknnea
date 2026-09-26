import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/l10n_extensions.dart';
import '../models/discount_models.dart';
import '../services/discount_service.dart';

/// ADAPTED from frontend-flutter-pos/lib/features/pos/widgets/
/// discount_catalog_picker_dialog.dart — presented as a full screen (this
/// app's picker convention, see [RewardPickerScreen]) rather than an
/// AlertDialog. Lists ACTIVE catalog discounts only and pops the picked
/// [Discount], or nothing on back — the caller (the cart's discount dialog in
/// `cart_totals.dart`) applies it itself, same result-only convention.
class DiscountPickerScreen extends ConsumerWidget {
  const DiscountPickerScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final discountsAsync = ref.watch(discountsProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.discountPickerTitle)),
      body: discountsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) =>
            Center(child: Text(l10n.discountPickerLoadFailed('$error'))),
        data: (discounts) {
          final active = discounts.where((d) => d.active).toList();
          if (active.isEmpty) {
            return Center(child: Text(l10n.discountPickerEmpty));
          }
          return ListView.separated(
            itemCount: active.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final discount = active[index];
              final valueLabel = discount.discountType == 'PERCENT'
                  ? '${discount.discountValue.toStringAsFixed(0)}%'
                  : discount.discountValue.toStringAsFixed(2);
              return ListTile(
                title: Text(discount.nameEn),
                trailing: Text(
                  '-$valueLabel',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                onTap: () => Navigator.of(context).pop(discount),
              );
            },
          );
        },
      ),
    );
  }
}
