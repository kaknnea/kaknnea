import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/held_ticket_provider.dart';

class OpenTicketPage extends ConsumerStatefulWidget {
  const OpenTicketPage({super.key});

  @override
  ConsumerState<OpenTicketPage> createState() => _OpenTicketPageState();
}

class _OpenTicketPageState extends ConsumerState<OpenTicketPage> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
      () => ref.read(heldTicketProvider.notifier).loadHeldTickets(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(heldTicketProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Held Tickets')),
      body: state.loading
          ? const Center(child: CircularProgressIndicator())
          : state.tickets.isEmpty
              ? const Center(child: Text('No held tickets'))
              : ListView.builder(
                  itemCount: state.tickets.length,
                  itemBuilder: (context, index) {
                    final ticket = state.tickets[index];
                    return ListTile(
                      title: Text('Ticket #${ticket.id}'),
                      subtitle: Text(ticket.table?.displayName ?? ticket.status),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            onPressed: () => ref
                                .read(heldTicketProvider.notifier)
                                .restoreTicket(ticket),
                            icon: const Icon(Icons.restore),
                          ),
                          IconButton(
                            onPressed: () => ref
                                .read(heldTicketProvider.notifier)
                                .deleteTicket(ticket),
                            icon: const Icon(Icons.delete_outline),
                          ),
                        ],
                      ),
                    );
                  },
                ),
    );
  }
}
