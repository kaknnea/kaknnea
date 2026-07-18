import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/cart_provider.dart';
import '../providers/held_ticket_provider.dart';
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

// ...existing code...

class HeldTicketsDialog extends ConsumerStatefulWidget {
  const HeldTicketsDialog({super.key});

  @override
  ConsumerState<HeldTicketsDialog> createState() => _HeldTicketsDialogState();
}

class _HeldTicketsDialogState extends ConsumerState<HeldTicketsDialog> {
  String _search = '';
  final TextEditingController _searchCtl = TextEditingController();

  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(heldTicketProvider.notifier).loadHeldTickets());
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(heldTicketProvider);
    final tickets = state.tickets.where((t) {
      if (_search.isEmpty) return true;
      final lower = _search.toLowerCase();
      if (t.id.toString().contains(_search)) return true;
      if (t.status.toLowerCase().contains(lower)) return true;
      return false;
    }).toList();

    return AlertDialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
      ),
      titlePadding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
      contentPadding: const EdgeInsets.fromLTRB(24, 8, 24, 0),
      actionsPadding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
      title: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: PosTheme.primaryGreenLight,
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
            child: const Icon(Icons.history,
                color: PosTheme.primaryGreen, size: 20),
          ),
          const SizedBox(width: 12),
          const Text(
            'Held Tickets',
            style: TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: 18,
              color: PosTheme.textPrimary,
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: 400,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 8),
            TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: 'Search tickets...',
                prefixIcon: const Icon(Icons.search, size: 20),
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
                isDense: true,
              ),
              onChanged: (v) => setState(() => _search = v),
            ),
            const SizedBox(height: 16),
            if (state.loading)
              const Center(child: CircularProgressIndicator())
            else if (tickets.isEmpty)
              Container(
                padding: const EdgeInsets.all(32),
                decoration: BoxDecoration(
                  color: PosTheme.backgroundPage,
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
                child: Column(
                  children: [
                    Icon(Icons.inbox_rounded,
                        size: 48, color: PosTheme.textHint),
                    const SizedBox(height: 12),
                    const Text(
                      'No held tickets',
                      style: TextStyle(
                        color: PosTheme.textSecondary,
                        fontSize: 15,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              )
            else
              SizedBox(
                width: double.maxFinite,
                height: 300,
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: tickets.length,
                  itemBuilder: (ctx, i) {
                    final ticket = tickets[i];
                    return Card(
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: 8),
                      shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(PosTheme.radiusMedium),
                        side: const BorderSide(color: PosTheme.borderColor),
                      ),
                      child: ListTile(
                        leading: Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: PosTheme.backgroundPage,
                            borderRadius:
                                BorderRadius.circular(PosTheme.radiusSmall),
                          ),
                          child: const Icon(Icons.receipt_long,
                              color: PosTheme.primaryGreen, size: 20),
                        ),
                        title: Text('Ticket #${ticket.id}',
                            style: const TextStyle(
                                fontWeight: FontWeight.w600,
                                fontSize: 14)),
                        subtitle: Text('Tap to restore',
                            style: TextStyle(
                                fontSize: 12,
                                color: PosTheme.textSecondary)),
                        trailing: const Icon(Icons.restore,
                            size: 20, color: PosTheme.accentBlue),
                        shape: RoundedRectangleBorder(
                          borderRadius:
                              BorderRadius.circular(PosTheme.radiusMedium),
                        ),
                        onTap: () {
                          ref
                              .read(heldTicketProvider.notifier)
                              .restoreTicket(ticket);
                          Navigator.of(context).pop();
                        },
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          style: TextButton.styleFrom(
            foregroundColor: PosTheme.textSecondary,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
          ),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
