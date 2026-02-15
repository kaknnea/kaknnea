import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_provider.dart';

class CartPanel extends ConsumerWidget {
  const CartPanel({
    required this.onClose,
    required this.onPayment,
    super.key,
  });
  final VoidCallback onClose;
  final VoidCallback onPayment;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final cartItemsAsync = ref.watch(cartItemsProvider);

    return ColoredBox(
      color: Colors.white,
      child: Column(
        children: <Widget>[
          // Header
          Container(
            padding: const EdgeInsets.all(AppConfig.defaultPadding),
            decoration: const BoxDecoration(
              color: AppConfig.primaryColor,
              borderRadius: BorderRadius.only(
                topLeft: Radius.circular(AppConfig.defaultBorderRadius),
              ),
            ),
            child: Row(
              children: <Widget>[
                const Icon(
                  Icons.shopping_cart,
                  color: Colors.white,
                ),
                const SizedBox(width: 8),
                const Text(
                  'Cart',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const Spacer(),
                IconButton(
                  icon: const Icon(Icons.close, color: Colors.white),
                  onPressed: onClose,
                ),
              ],
            ),
          ),

          // Cart items
          Expanded(
            child: cartItemsAsync.when(
              data: (final List<CartItem> items) => items.isEmpty
                  ? const Center(
                      child: Text('Cart is empty'),
                    )
                  : ListView.builder(
                      itemCount: items.length,
                      itemBuilder:
                          (final BuildContext context, final int index) {
                        final item = items[index];
                        return CartItemWidget(
                          item: item,
                          onUpdate: (final int qty) => ref
                              .read(cartItemsProvider.notifier)
                              .updateItem(item.id, qty: qty),
                          onRemove: () => ref
                              .read(cartItemsProvider.notifier)
                              .removeItem(item.id),
                        );
                      },
                    ),
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (final Object error, final StackTrace stack) => Center(
                child: Text('Error: $error'),
              ),
            ),
          ),

          // Order Summary
          Container(
            padding: const EdgeInsets.all(AppConfig.defaultPadding),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: Colors.grey, width: 0.5)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                const Text(
                  'Order Summary',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppConfig.primaryColor,
                  ),
                ),
                const SizedBox(height: 8),
                Consumer(
                  builder: (
                    final BuildContext context,
                    final WidgetRef ref,
                    final Widget? child,
                  ) {
                    final itemCount = ref.watch(cartItemCountProvider);
                    final uniqueItems = ref.watch(cartUniqueItemCountProvider);
                    return Column(
                      children: <Widget>[
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: <Widget>[
                            const Text('Items:'),
                            Text('$itemCount ($uniqueItems unique)'),
                          ],
                        ),
                        const SizedBox(height: 4),
                        // Show customer info if selected
                        Consumer(
                          builder: (
                            final BuildContext context,
                            final WidgetRef ref,
                            final Widget? child,
                          ) {
                            final selectedCustomer =
                                ref.watch(selectedCustomerProvider);
                            if (selectedCustomer != null) {
                              return Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: <Widget>[
                                  const Text('Customer:'),
                                  Flexible(
                                    child: Text(
                                      selectedCustomer.displayName,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w500,
                                      ),
                                      textAlign: TextAlign.right,
                                    ),
                                  ),
                                ],
                              );
                            }
                            return const SizedBox();
                          },
                        ),
                      ],
                    );
                  },
                ),
              ],
            ),
          ),

          // Footer with totals and payment button
          Container(
            padding: const EdgeInsets.all(AppConfig.defaultPadding),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: Colors.grey, width: 0.5)),
            ),
            child: Column(
              children: <Widget>[
                // Subtotal
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: <Widget>[
                    const Text('Subtotal:'),
                    Text(
                      '\$${ref.watch(cartSubtotalProvider).toStringAsFixed(2)}',
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // Tax (assuming 10% for now)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: <Widget>[
                    const Text('Tax (10%):'),
                    Text(
                      '\$${ref.watch(cartTaxProvider(0.1)).toStringAsFixed(2)}',
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // Total
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: <Widget>[
                    const Text(
                      'Total:',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Text(
                      '\$${ref.watch(
                            cartTotalProvider(<String, double>{
                              'taxRate': 0.1,
                              'discount': 0.0,
                            }),
                          ).toStringAsFixed(2)}',
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: AppConfig.primaryColor,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),

                // Payment button
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: cartItemsAsync.maybeWhen(
                      data: (final List<CartItem> items) =>
                          items.isNotEmpty ? onPayment : null,
                      orElse: () => null,
                    ),
                    child: const Text('Proceed to Payment'),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  void debugFillProperties(final DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(ObjectFlagProperty<VoidCallback>.has('onClose', onClose));
    properties
        .add(ObjectFlagProperty<VoidCallback>.has('onPayment', onPayment));
  }
}

class CartItemWidget extends StatelessWidget {
  const CartItemWidget({
    required this.item,
    required this.onUpdate,
    required this.onRemove,
    super.key,
  });
  final CartItem item;
  final Function(int) onUpdate;
  final VoidCallback onRemove;

  @override
  Widget build(final BuildContext context) => Card(
        margin: const EdgeInsets.symmetric(
          horizontal: 8,
          vertical: 4,
        ),
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Row(
            children: <Widget>[
              // Product image
              Container(
                width: 50,
                height: 50,
                decoration: BoxDecoration(
                  color: Colors.grey[200],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: item.product.imageUrl != null
                    ? ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.network(
                          item.product.imageUrl!,
                          fit: BoxFit.cover,
                          errorBuilder: (
                            final BuildContext context,
                            final Object error,
                            final StackTrace? stackTrace,
                          ) =>
                              const Icon(Icons.image_not_supported),
                        ),
                      )
                    : const Icon(Icons.inventory_2),
              ),

              const SizedBox(width: 12),

              // Product details
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      item.product.nameEn,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      '\$${item.product.price.toStringAsFixed(2)}',
                      style: const TextStyle(
                        color: AppConfig.primaryColor,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    if (item.note != null && item.note!.isNotEmpty)
                      Text(
                        item.note!,
                        style: const TextStyle(
                          fontSize: 12,
                          color: Colors.grey,
                        ),
                      ),
                  ],
                ),
              ),

              // Quantity controls
              Row(
                children: <Widget>[
                  IconButton(
                    icon: const Icon(Icons.remove),
                    onPressed:
                        item.qty > 1 ? () => onUpdate(item.qty - 1) : null,
                  ),
                  Text(
                    item.qty.toString(),
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.add),
                    onPressed: () => onUpdate(item.qty + 1),
                  ),
                ],
              ),

              // Remove button
              IconButton(
                icon: const Icon(Icons.delete, color: Colors.red),
                onPressed: onRemove,
              ),
            ],
          ),
        ),
      );

  @override
  void debugFillProperties(final DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<CartItem>('item', item));
    properties.add(ObjectFlagProperty<Function(int)>.has('onUpdate', onUpdate));
    properties.add(ObjectFlagProperty<VoidCallback>.has('onRemove', onRemove));
  }
}
