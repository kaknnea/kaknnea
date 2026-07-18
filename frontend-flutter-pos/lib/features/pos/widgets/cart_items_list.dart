import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';
import '../models/cart_models.dart';
import 'qty_stepper.dart';
import 'held_tickets_dialog.dart';

/// Loyverse-inspired cart items list.
///
/// Compact ticket-style layout:
/// - Each item is a clean horizontal row
/// - Item name + note/modifier below
/// - Price right-aligned
/// - Quantity stepper at the bottom of each item
/// - Swipe to delete with undo
class CartItemsList extends StatelessWidget {
  const CartItemsList({
    required this.items,
    required this.notifier,
    final Key? key,
  }) : super(key: key);

  final List<CartItem> items;
  final dynamic notifier;

  @override
  Widget build(final BuildContext context) {
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.add_shopping_cart_outlined,
                size: 48, color: PosTheme.textHint),
            const SizedBox(height: 12),
            const Text(
              'Cart is empty',
              style: TextStyle(
                color: PosTheme.textSecondary,
                fontSize: 15,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Tap a product to add it',
              style: TextStyle(
                color: PosTheme.textHint,
                fontSize: 13,
              ),
            ),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              icon: const Icon(Icons.history, size: 18),
              label: const Text('Open Held Tickets'),
              onPressed: () {
                showDialog<void>(
                  context: context,
                  builder: (final BuildContext ctx) =>
                      const HeldTicketsDialog(),
                );
              },
            ),
          ],
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.symmetric(vertical: 4),
      itemCount: items.length,
      separatorBuilder: (_, __) =>
          const Divider(height: 0, indent: 16, endIndent: 16, color: PosTheme.dividerColor),
      itemBuilder: (context, index) {
        final item = items[index];
        final lineTotal = item.product.price * item.qty;
        final hasNote = item.note != null && item.note!.isNotEmpty;

        return Dismissible(
          key: ValueKey(item.id),
          direction: DismissDirection.endToStart,
          background: Container(
            color: PosTheme.errorRed,
            alignment: Alignment.centerRight,
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: const Icon(Icons.delete_outline, color: Colors.white),
          ),
          onDismissed: (_) {
            final removed = item;
            notifier.removeItem(item.id);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('Removed ${removed.product.nameEn}'),
                duration: const Duration(seconds: 3),
                action: SnackBarAction(
                  label: 'Undo',
                  onPressed: () => notifier.addItem(removed),
                ),
              ),
            );
          },
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // ── Main row: Qty badge | Name + modifiers | Price ──
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Quantity badge
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: PosTheme.backgroundPage,
                        borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                        border: Border.all(color: PosTheme.borderColor),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        '${item.qty}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                          color: PosTheme.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    // Name + note + stock warning
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  item.product.nameEn,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 14,
                                    color: PosTheme.textPrimary,
                                  ),
                                ),
                              ),
                              if (item.product.trackInventory &&
                                  item.product.stock <= 3)
                                Padding(
                                  padding: const EdgeInsets.only(left: 4),
                                  child: Icon(
                                    item.product.stock == 0
                                        ? Icons.error
                                        : Icons.warning_amber_rounded,
                                    color: item.product.stock == 0
                                        ? PosTheme.errorRed
                                        : PosTheme.warningAmber,
                                    size: 14,
                                  ),
                                ),
                            ],
                          ),
                          if (hasNote)
                            Padding(
                              padding: const EdgeInsets.only(top: 2),
                              child: Text(
                                item.note!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: PosTheme.textSecondary,
                                  fontStyle: FontStyle.italic,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    // Line total
                    Flexible(
                      child: Text(
                        '\$${lineTotal.toStringAsFixed(2)}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                          color: PosTheme.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                // ── Actions row: Qty stepper + Note + Delete ──
                Row(
                  children: [
                    QtyStepper(
                      quantity: item.qty,
                      onIncrement: () => notifier.incrementItem(item.id),
                      onDecrement: () => notifier.decrementItem(item.id),
                    ),
                    const Spacer(),
                    // Note button
                    InkWell(
                      onTap: () async {
                        final result = await showDialog<String>(
                          context: context,
                          builder: (ctx) {
                            final ctl = TextEditingController(text: item.note);
                            return AlertDialog(
                              title: Text(hasNote ? 'Edit Note' : 'Add Note'),
                              content: TextField(
                                controller: ctl,
                                decoration: const InputDecoration(hintText: 'Add a note...'),
                                autofocus: true,
                              ),
                              actions: [
                                TextButton(
                                    onPressed: () => Navigator.of(ctx).pop(),
                                    child: const Text('Cancel')),
                                ElevatedButton(
                                    onPressed: () => Navigator.of(ctx).pop(ctl.text),
                                    child: const Text('Save')),
                              ],
                            );
                          },
                        );
                        if (result != null) {
                          notifier.setItemNote(item.id, result);
                        }
                      },
                      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: hasNote ? PosTheme.accentBlueLight : Colors.transparent,
                          borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              hasNote ? Icons.sticky_note_2 : Icons.sticky_note_2_outlined,
                              size: 16,
                              color: hasNote ? PosTheme.accentBlue : PosTheme.textHint,
                            ),
                            Text(
                              hasNote ? ' Edit' : ' Note',
                              style: TextStyle(
                                fontSize: 11,
                                color: hasNote ? PosTheme.accentBlue : PosTheme.textHint,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    // Delete button
                    InkWell(
                      onTap: () {
                        notifier.removeItem(item.id);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('Removed ${item.product.nameEn}'),
                            action: SnackBarAction(
                              label: 'Undo',
                              onPressed: () => notifier.addItem(item),
                            ),
                          ),
                        );
                      },
                      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        child: const Icon(Icons.delete_outline, size: 18, color: PosTheme.textHint),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
