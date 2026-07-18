import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/features/pos/providers/cart_provider.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/held_ticket_provider.dart';
import '../screens/payment_screen.dart';

/// Loyverse-inspired cart totals panel.
///
/// Shows:
/// - Subtotal, tax, discount (if any)
/// - Total with large prominent amount
/// - Hold / Clear action buttons
/// - Prominent green "Charge $X.XX" button (always visible)
class CartTotals extends ConsumerWidget {
  const CartTotals({
    required this.cart,
    required this.notifier,
    final Key? key,
  }) : super(key: key);

  final CartState cart;
  final dynamic notifier;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final subtotal = cart.total;
    final tax = cart.total * 0.08;
    final discount = cart.discount;
    final finalTotal = cart.finalTotal;

    return Container(
      decoration: BoxDecoration(
        color: PosTheme.backgroundCard,
        border: const Border(
          top: BorderSide(color: PosTheme.dividerColor),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.06),
            blurRadius: 4,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          // ── Subtotal ──
          _buildRow('Subtotal', '\$${subtotal.toStringAsFixed(2)}'),
          const SizedBox(height: 4),
          // ── Tax ──
          _buildRow('Tax (8%)', '\$${tax.toStringAsFixed(2)}'),
          // ── Discount (if any) ──
          if (discount > 0) ...[
            const SizedBox(height: 4),
            Row(
              children: [
                const Text(
                  'Discount',
                  style: TextStyle(
                    fontSize: 13,
                    color: PosTheme.accentBlue,
                  ),
                ),
                const Spacer(),
                Text(
                  '-\$${discount.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: PosTheme.accentBlue,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 4),
          // ── Divider ──
          const Divider(height: 1, color: PosTheme.dividerColor),
          const SizedBox(height: 8),
          // ── Total ──
          Row(
            children: [
              const Text(
                'Total',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 16,
                  color: PosTheme.textSecondary,
                ),
              ),
              const Spacer(),
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    '\$${finalTotal.toStringAsFixed(2)}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 24,
                      color: PosTheme.textPrimary,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          // ── Action buttons row ──
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 40,
                  child: OutlinedButton(
                    onPressed: cart.items.isNotEmpty
                        ? () => ref
                            .read(heldTicketProvider.notifier)
                            .holdCurrentCart(cart.items)
                        : null,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: PosTheme.textSecondary,
                      side: const BorderSide(color: PosTheme.borderColor),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                      ),
                      padding: EdgeInsets.zero,
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.pause, size: 16),
                        SizedBox(width: 4),
                        Text('Hold', style: TextStyle(fontSize: 13)),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: SizedBox(
                  height: 40,
                  child: OutlinedButton(
                    onPressed: cart.items.isNotEmpty ? () => notifier.clear() : null,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: PosTheme.textSecondary,
                      side: const BorderSide(color: PosTheme.borderColor),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                      ),
                      padding: EdgeInsets.zero,
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.delete_sweep, size: 16),
                        SizedBox(width: 4),
                        Text('Clear', style: TextStyle(fontSize: 13)),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          // ── Prominent Charge button (Loyverse style) ──
          SizedBox(
            height: 56,
            child: ElevatedButton(
              onPressed: finalTotal > 0
                  ? () {
                      Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) => PaymentScreen(total: finalTotal),
                      ));
                    }
                  : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.primaryGreen,
                foregroundColor: Colors.white,
                elevation: 0,
                disabledBackgroundColor: PosTheme.dividerColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.payment, size: 22),
                  const SizedBox(width: 8),
                  Text(
                    'Charge  \$${finalTotal.toStringAsFixed(2)}',
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 13,
            color: PosTheme.textSecondary,
          ),
        ),
        Text(
          value,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: PosTheme.textPrimary,
          ),
        ),
      ],
    );
  }
}
