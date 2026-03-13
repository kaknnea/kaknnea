import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/cart_provider.dart';

/// Displays the running totals, discount/loyalty adjustments and
/// optional clear buttons for the cart.
class CartFooter extends ConsumerWidget {
  const CartFooter({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cartState = ref.watch(cartProvider);
    final total = cartState.total;
    final discount = cartState.discount;
    final loyalty = cartState.loyalty;
    final finalTotal = cartState.finalTotal;

    return Padding(
      padding: const EdgeInsets.all(8.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Total: \$${total.toStringAsFixed(2)}'),
          if (discount != 0)
            Text('Discount: -\$${discount.toStringAsFixed(2)}'),
          if (loyalty != 0) Text('Loyalty: -\$${loyalty.toStringAsFixed(2)}'),
          Text('Final: \$${finalTotal.toStringAsFixed(2)}'),
          if (discount != 0)
            TextButton(
              onPressed: () {
                ref.read(cartProvider.notifier).clearDiscount();
              },
              child: const Text('Clear Discount'),
            ),
          if (loyalty != 0)
            TextButton(
              onPressed: () {
                ref.read(cartProvider.notifier).clearLoyalty();
              },
              child: const Text('Clear Loyalty'),
            ),
        ],
      ),
    );
  }
}
