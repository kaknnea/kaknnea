import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/cart_models.dart';
import '../models/table_models.dart';
import 'cart_provider.dart';
import '../services/held_ticket_service.dart';
import 'table_selection_provider.dart';

/// State for the held ticket list and selection.
class HeldTicketState {
  final bool loading;
  final String? error;
  final List<HeldOrder> tickets;
  final HeldOrder? selected;

  HeldTicketState({
    required this.loading,
    this.error,
    required this.tickets,
    this.selected,
  });

  factory HeldTicketState.initial() => HeldTicketState(
        loading: false,
        tickets: [],
        error: null,
        selected: null,
      );

  HeldTicketState copyWith({
    bool? loading,
    String? error,
    List<HeldOrder>? tickets,
    HeldOrder? selected,
  }) {
    return HeldTicketState(
      loading: loading ?? this.loading,
      error: error ?? this.error,
      tickets: tickets ?? this.tickets,
      selected: selected ?? this.selected,
    );
  }
}

/// Notifier that manipulates the held ticket data.
class HeldTicketNotifier extends StateNotifier<HeldTicketState> {
  final HeldTicketService service;
  final Ref ref;

  HeldTicketNotifier(this.service, this.ref) : super(HeldTicketState.initial());

  /// Load the held tickets from backend.
  Future<void> loadHeldTickets() async {
    state = state.copyWith(loading: true, error: null);
    try {
      final raw = await service.fetchHeldTickets();
      final tickets = raw
          .map((e) => HeldOrder.fromJson(e as Map<String, dynamic>))
          .toList();
      state = state.copyWith(loading: false, tickets: tickets);
    } catch (e) {
      state = state.copyWith(loading: false, error: e.toString());
    }
  }

  /// Hold the current cart items, creating a ticket entry.
  Future<void> holdCurrentCart(List<CartItem> items) async {
    try {
      final data = {
        'status': 'open',
        'cart': items.map((e) => e.toJson()).toList(),
        'createdAt': DateTime.now().toIso8601String(),
      };
      // if a table is selected, include its info in the held ticket
      final table = ref.read(tableSelectionProvider);
      if (table != null) {
        data['tableName'] = table.tableNumber;
      }
      await service.holdTicket(ticketData: data);
      await loadHeldTickets();
      // the sale is now held, not active — clear the working cart
      await ref.read(cartProvider.notifier).clear();
      // once a ticket is held, clear the current table selection so the table
      // appears free for new orders
      ref.read(tableSelectionProvider.notifier).select(null);
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }

  /// Restore selected ticket into cart and optionally release it.
  Future<void> restoreTicket(HeldOrder ticket) async {
    try {
      if (ticket.cartItems != null) {
        final cartNotifier = ref.read(cartProvider.notifier);
        await cartNotifier.clear();
        for (final item in ticket.cartItems!) {
          await cartNotifier.addItem(item);
        }
      }
      // if the ticket had a table, set it as the current selection too
      if (ticket.table != null) {
        ref.read(tableSelectionProvider.notifier).state = ticket.table;
      }
      state = state.copyWith(selected: ticket);
      // mark as closed/released
      await service.releaseTicket(ticketId: ticket.id.toString());
      await loadHeldTickets();
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }

  /// Directly release (delete) a held ticket without restoring it.
  Future<void> deleteTicket(HeldOrder ticket) async {
    try {
      await service.releaseTicket(ticketId: ticket.id.toString());
      await loadHeldTickets();
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }

  /// Change the table associated with [ticket].  This will send an update
  /// to the service and refresh the list.
  Future<void> assignTable(HeldOrder ticket, RestaurantTable? table) async {
    try {
      final data = {
        'id': ticket.id.toString(),
        'status': ticket.status,
        'cart': ticket.cartItems?.map((e) => e.toJson()).toList() ?? [],
      };
      if (table != null) {
        data['tableName'] = table.tableNumber;
      }
      await service.holdTicket(ticketData: data);
      await loadHeldTickets();
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }
}

/// Provider for the held ticket state notifier.
final heldTicketProvider =
    StateNotifierProvider<HeldTicketNotifier, HeldTicketState>((ref) {
  final service = ref.read(heldTicketServiceProvider);
  return HeldTicketNotifier(service, ref);
});
