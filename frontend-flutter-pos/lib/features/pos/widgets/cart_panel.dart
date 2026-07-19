import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/cart_models.dart';
import '../providers/cart_provider.dart';
import 'cart_items_list.dart';
import 'cart_totals.dart';

/// Main cart panel — clean Loyverse-inspired ticket sidebar.
class CartPanel extends ConsumerWidget {
  const CartPanel({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final CartState cart = ref.watch(cartProvider);
    final CartNotifier notifier = ref.read(cartProvider.notifier);
    return Stack(
      children: [
        ColoredBox(
          color: PosTheme.backgroundPage,
          child: Column(
            mainAxisSize: MainAxisSize.max,
            children: [
              _buildHeader(cart, notifier),
              Expanded(
                  child: CartItemsList(items: cart.items, notifier: notifier)),
              CartTotals(cart: cart, notifier: notifier),
            ],
          ),
        ),
        if (cart.loading)
          ColoredBox(
            color: Colors.black.withOpacity(0.15),
            child:
                const Center(child: CircularProgressIndicator(strokeWidth: 3)),
          ),
      ],
    );
  }

  Widget _buildHeader(CartState cart, CartNotifier notifier) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: PosTheme.backgroundCard,
        border: Border(bottom: BorderSide(color: PosTheme.dividerColor)),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withOpacity(0.03),
              blurRadius: 4,
              offset: const Offset(0, 2)),
        ],
      ),
      child: Row(
        children: [
          // Receipt icon
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: PosTheme.primaryGreen.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Icon(Icons.receipt_long,
                color: PosTheme.primaryGreen, size: 18),
          ),
          const SizedBox(width: 10),
          // Title
          const Text(
            'Ticket',
            style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 17,
                color: PosTheme.textPrimary),
          ),
          const SizedBox(width: 10),
          // Item count badge
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: cart.items.isEmpty
                  ? PosTheme.dividerColor
                  : PosTheme.primaryGreenLight,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              '${cart.items.length}',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: cart.items.isEmpty
                    ? PosTheme.textHint
                    : PosTheme.primaryGreen,
              ),
            ),
          ),
          const SizedBox(width: 6),
          // Order mode chip
          _OrderModeChip(
              mode: cart.orderMode, onChanged: (m) => notifier.setOrderMode(m)),
          const Spacer(),
          // Clear button
          IconButton(
            icon: Icon(Icons.delete_sweep,
                color: cart.items.isEmpty
                    ? PosTheme.dividerColor
                    : PosTheme.textHint,
                size: 20),
            tooltip: 'Clear Cart',
            onPressed: cart.items.isNotEmpty && !cart.loading
                ? () => notifier.clear()
                : null,
            visualDensity: VisualDensity.compact,
          ),
        ],
      ),
    );
  }
}

/// Tappable order mode chip (Dine-in / Takeaway / Delivery).
class _OrderModeChip extends StatelessWidget {
  const _OrderModeChip({required this.mode, required this.onChanged});
  final OrderMode mode;
  final ValueChanged<OrderMode> onChanged;

  @override
  Widget build(BuildContext context) {
    final nextMode = mode == OrderMode.dineIn
        ? OrderMode.takeaway
        : mode == OrderMode.takeaway
            ? OrderMode.delivery
            : OrderMode.dineIn;

    IconData icon;
    switch (mode) {
      case OrderMode.dineIn:
        icon = Icons.restaurant;
        break;
      case OrderMode.takeaway:
        icon = Icons.shopping_bag;
        break;
      case OrderMode.delivery:
        icon = Icons.delivery_dining;
        break;
    }

    return GestureDetector(
      onTap: () => onChanged(nextMode),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
        decoration: BoxDecoration(
          color: PosTheme.accentBlue.withOpacity(0.1),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: PosTheme.accentBlue.withOpacity(0.25)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 11, color: PosTheme.accentBlue),
            const SizedBox(width: 3),
            Text(
              mode.label,
              style: const TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color: PosTheme.accentBlue),
            ),
          ],
        ),
      ),
    );
  }
}
