import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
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
          color: Colors.grey.shade200,
          child: Column(
            mainAxisSize: MainAxisSize.max,
            children: [
              // Cart header
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(bottom: BorderSide(color: Color(0xFFe2e8f0))),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.shopping_cart,
                            color: Color(0xFF2b6cee)),
                        const SizedBox(width: 8),
                        Text('Cart',
                            style: const TextStyle(
                                fontWeight: FontWeight.bold, fontSize: 18)),
                        const SizedBox(width: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: Colors.blue.shade50,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text('${cart.items.length} items',
                              style: const TextStyle(color: Color(0xFF2b6cee))),
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.delete_sweep, color: Colors.red),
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
      title: const Text('Held Tickets'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _searchCtl,
            decoration: const InputDecoration(hintText: 'Search'),
            onChanged: (v) => setState(() {
              _search = v;
            }),
          ),
          if (state.loading)
            const Center(child: CircularProgressIndicator())
          else if (tickets.isEmpty)
            const Text('No tickets')
          else
            SizedBox(
              width: double.maxFinite,
              height: 200,
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: tickets.length,
                itemBuilder: (ctx, i) {
                  final ticket = tickets[i];
                  return ListTile(
                    title: Text('Ticket #${ticket.id}'),
                    onTap: () {
                      ref
                          .read(heldTicketProvider.notifier)
                          .restoreTicket(ticket);
                      Navigator.of(context).pop();
                    },
                  );
                },
              ),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
