import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/cart_provider.dart';
import 'cart_items_list.dart';
import 'cart_totals.dart';

/// Minimal cart panel used by POS widget tests. It displays only the count of
/// items and a button to open held tickets; this avoids any layout overflow
/// issues in constrained test environments.
/// Main cart panel widget for POS.
/// Displays cart items, totals, and actions.
class CartPanel extends ConsumerWidget {
  const CartPanel({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final CartState cart = ref.watch(cartProvider);
    final CartNotifier notifier = ref.read(cartProvider.notifier);
    return Stack(
      children: [
        ColoredBox(
          color: PosTheme.backgroundPage,
          child: Column(
            mainAxisSize: MainAxisSize.max,
            children: [
              // Cart header — Loyverse style
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: const BoxDecoration(
                  color: PosTheme.backgroundCard,
                  border: Border(bottom: BorderSide(color: PosTheme.dividerColor)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.receipt_long,
                            color: PosTheme.primaryGreen),
                        const SizedBox(width: 8),
                        const Text('Ticket',
                            style: TextStyle(
                                fontWeight: FontWeight.bold, fontSize: 18,
                                color: PosTheme.textPrimary)),
                        const SizedBox(width: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: PosTheme.primaryGreenLight,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text('${cart.items.length} items',
                              style: const TextStyle(
                                  color: PosTheme.primaryGreen,
                                  fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.delete_sweep,
                          color: PosTheme.textHint),
                      tooltip: 'Clear Cart',
                      onPressed: cart.items.isNotEmpty && !cart.loading
                          ? () => notifier.clear()
                          : null,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: CartItemsList(items: cart.items, notifier: notifier),
              ),
              CartTotals(cart: cart, notifier: notifier),
            ],
          ),
        ),
        if (cart.loading)
          ColoredBox(
            color: Colors.black.withOpacity(0.2),
            child: const Center(child: CircularProgressIndicator()),
          ),
      ],
    );
  }
}
