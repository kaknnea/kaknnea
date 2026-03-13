import 'package:flutter/material.dart';
import '../models/cart_models.dart';
import 'qty_stepper.dart';
import 'held_tickets_dialog.dart';

class CartItemsList extends StatelessWidget {
  /// CartItemsList widget displays the list of cart items.
  const CartItemsList(
      {required this.items, required this.notifier, final Key? key})
      : super(key: key);

  final List<CartItem> items;
  final dynamic notifier;

  @override
  Widget build(final BuildContext context) {
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text('Cart is empty'),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: () {
                showDialog<void>(
                  context: context,
                  builder: (final BuildContext ctx) =>
                      const HeldTicketsDialog(),
                );
              },
              child: const Text('Open Held Tickets'),
            ),
          ],
        ),
      );
    }

    return SingleChildScrollView(
      child: Column(
        children: [
          for (final CartItem item in items)
            Dismissible(
              key: ValueKey(item.id),
              direction: DismissDirection.endToStart,
              background: Container(
                color: Colors.red.shade400,
                alignment: Alignment.centerRight,
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: const Icon(Icons.delete, color: Colors.white),
              ),
              onDismissed: (final DismissDirection _) {
                final CartItem removedItem = item;
                notifier.removeItem(item.id);
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('Removed ${removedItem.product.nameEn}'),
                    action: SnackBarAction(
                      label: 'Undo',
                      onPressed: () {
                        notifier.addItem(removedItem);
                      },
                    ),
                  ),
                );
              },
              child: Column(
                children: [
                  ListTile(
                    leading: item.product.imageUrl != null &&
                            item.product.imageUrl!.isNotEmpty
                        ? Image.network(item.product.imageUrl!,
                            width: 40, height: 40, fit: BoxFit.cover)
                        : Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: Colors.grey.shade300,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(Icons.image_not_supported,
                                color: Colors.grey),
                          ),
                    title: Row(
                      children: [
                        Text(item.product.nameEn),
                        if (item.product.trackInventory &&
                            item.product.stock <= 3)
                          Padding(
                            padding: const EdgeInsets.only(left: 6.0),
                            child: Icon(
                              item.product.stock == 0
                                  ? Icons.error
                                  : Icons.warning,
                              color: item.product.stock == 0
                                  ? Colors.red
                                  : Colors.orange,
                              size: 18,
                              semanticLabel: item.product.stock == 0
                                  ? 'Out of stock'
                                  : 'Low stock',
                            ),
                          ),
                        if (item.note != null && item.note!.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(left: 6.0),
                            child: Tooltip(
                              message: 'View/Edit Note',
                              child: InkWell(
                                onTap: () async {
                                  final String? result =
                                      await showDialog<String>(
                                    context: context,
                                    builder: (final BuildContext ctx) {
                                      final TextEditingController ctl =
                                          TextEditingController(
                                              text: item.note);
                                      return AlertDialog(
                                        title: const Text('Edit Note'),
                                        content: TextField(
                                          controller: ctl,
                                          decoration: const InputDecoration(
                                              hintText: 'Note'),
                                        ),
                                        actions: [
                                          TextButton(
                                              onPressed: () =>
                                                  Navigator.of(ctx).pop(),
                                              child: const Text('Cancel')),
                                          ElevatedButton(
                                              onPressed: () {
                                                Navigator.of(ctx).pop(ctl.text);
                                              },
                                              child: const Text('Save')),
                                        ],
                                      );
                                    },
                                  );
                                  if (result != null) {
                                    notifier.setItemNote(item.id, result);
                                  }
                                },
                                child: const Icon(Icons.sticky_note_2,
                                    color: Colors.amber, size: 18),
                              ),
                            ),
                          ),
                      ],
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        QtyStepper(
                          quantity: item.qty,
                          onIncrement: () => notifier.incrementItem(item.id),
                          onDecrement: () => notifier.decrementItem(item.id),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () {
                            final CartItem removedItem = item;
                            notifier.removeItem(item.id);
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                    'Removed ${removedItem.product.nameEn}'),
                                action: SnackBarAction(
                                  label: 'Undo',
                                  onPressed: () {
                                    notifier.addItem(removedItem);
                                  },
                                ),
                              ),
                            );
                          },
                          tooltip: 'Remove',
                        ),
                      ],
                    ),
                  ),
                  // quick-preset buttons
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8.0),
                    child: Wrap(
                      spacing: 4,
                      children: [1, 2, 5, 10].map((final int val) {
                        return OutlinedButton(
                          onPressed: () =>
                              notifier.setItemQuantity(item.id, val),
                          child: Text('$val'),
                        );
                      }).toList(),
                    ),
                  ),
                  // existing note display
                  if (item.note != null && item.note!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8.0),
                      child: Text('Note: ${item.note!}',
                          style: const TextStyle(fontStyle: FontStyle.italic)),
                    ),
                  // always show add/edit note button
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8.0),
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.sticky_note_2, size: 18),
                      label: Text(item.note != null && item.note!.isNotEmpty
                          ? 'Edit Note'
                          : 'Add Note'),
                      onPressed: () async {
                        final String? result = await showDialog<String>(
                          context: context,
                          builder: (final BuildContext ctx) {
                            final TextEditingController ctl =
                                TextEditingController(text: item.note);
                            return AlertDialog(
                              title: Text(
                                  item.note != null && item.note!.isNotEmpty
                                      ? 'Edit Note'
                                      : 'Add Note'),
                              content: TextField(
                                controller: ctl,
                                decoration:
                                    const InputDecoration(hintText: 'Note'),
                              ),
                              actions: [
                                TextButton(
                                    onPressed: () => Navigator.of(ctx).pop(),
                                    child: const Text('Cancel')),
                                ElevatedButton(
                                    onPressed: () {
                                      Navigator.of(ctx).pop(ctl.text);
                                    },
                                    child: const Text('Save')),
                              ],
                            );
                          },
                        );
                        if (result != null) {
                          notifier.setItemNote(item.id, result);
                        }
                      },
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

// You will need to import HeldTicketsDialog from its new file.
