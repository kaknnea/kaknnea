import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/cart_provider.dart';

/// Simplified payment screen used to demo split/full payment buttons.
/// Replace with full payment workflow when backend/cart model is available.
class PaymentPage extends ConsumerWidget {
  const PaymentPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    final total = cart.total;
    final finalTotal = cart.finalTotal;
    return Scaffold(
      appBar: AppBar(title: const Text('Payment')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text('Total: \$${total.toStringAsFixed(2)}'),
            if (total != finalTotal)
              Text('Final: \$${finalTotal.toStringAsFixed(2)}'),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: finalTotal <= 0
                  ? null
                  : () async {
                      final messenger = ScaffoldMessenger.of(context);
                      try {
                        messenger.showSnackBar(SnackBar(
                            content: Text(
                                'Pay full amount: \$${finalTotal.toStringAsFixed(2)}')));
                        // clear cart after payment
                        await ref.read(cartProvider.notifier).clear();
                      } catch (_) {
                        messenger.showSnackBar(
                          const SnackBar(
                            content: Text(
                                'Payment completed, but cart sync failed. Please retry.'),
                          ),
                        );
                      }
                    },
              child: const Text('Pay Full'),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: total <= 0
                  ? null
                  : () {
                      showDialog<void>(
                          context: context,
                          builder: (ctx) {
                            int splits = 2;
                            return AlertDialog(
                              title: const Text('Split Bill'),
                              content: StatefulBuilder(
                                builder: (ctx2, setState) => Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Text('Number of ways'),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        IconButton(
                                            onPressed: () => setState(() =>
                                                splits = (splits > 2
                                                    ? splits - 1
                                                    : 2)),
                                            icon: const Icon(Icons.remove)),
                                        Text('$splits'),
                                        IconButton(
                                            onPressed: () =>
                                                setState(() => splits++),
                                            icon: const Icon(Icons.add)),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              actions: [
                                TextButton(
                                    onPressed: () => Navigator.of(ctx).pop(),
                                    child: const Text('Cancel')),
                                ElevatedButton(
                                    onPressed: () async {
                                      final messenger =
                                          ScaffoldMessenger.of(context);
                                      try {
                                        final amount = (finalTotal / splits);
                                        Navigator.of(ctx).pop();
                                        messenger.showSnackBar(
                                          SnackBar(
                                              content: Text(
                                                  'Split into $splits x \$${amount.toStringAsFixed(2)}')),
                                        );
                                        await ref
                                            .read(cartProvider.notifier)
                                            .clear();
                                      } catch (_) {
                                        Navigator.of(ctx).pop();
                                        messenger.showSnackBar(
                                          const SnackBar(
                                            content: Text(
                                                'Split payment saved, but cart sync failed.'),
                                          ),
                                        );
                                      }
                                    },
                                    child: const Text('OK')),
                              ],
                            );
                          });
                    },
              child: const Text('Split Bill'),
            ),
          ],
        ),
      ),
    );
  }
}
