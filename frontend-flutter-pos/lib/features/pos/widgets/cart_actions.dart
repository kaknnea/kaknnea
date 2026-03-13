import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/cart_provider.dart';

class CartActions extends ConsumerWidget {
  const CartActions({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    final notifier = ref.read(cartProvider.notifier);

    return Row(
      children: [
        Expanded(
          child: OutlinedButton(
            onPressed: cart.items.isNotEmpty
                ? () async {
                    final result = await showDialog<double>(
                      context: context,
                      builder: (ctx) {
                        final ctl = TextEditingController();
                        return AlertDialog(
                          title: const Text('Apply Discount'),
                          content: TextField(
                            controller: ctl,
                            keyboardType: const TextInputType.numberWithOptions(
                                decimal: true),
                            decoration:
                                const InputDecoration(hintText: 'Amount'),
                          ),
                          actions: [
                            TextButton(
                                onPressed: () => Navigator.of(ctx).pop(),
                                child: const Text('Cancel')),
                            ElevatedButton(
                                onPressed: () {
                                  final val = double.tryParse(ctl.text) ?? 0;
                                  Navigator.of(ctx).pop(val);
                                },
                                child: const Text('Apply')),
                          ],
                        );
                      },
                    );
                    if (result != null) {
                      notifier.applyDiscount(result);
                    }
                  }
                : null,
            child: const Text('Discount'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: OutlinedButton(
            onPressed: cart.items.isNotEmpty ? () => notifier.clear() : null,
            child: const Text('Clear Cart'),
          ),
        ),
      ],
    );
  }
}
