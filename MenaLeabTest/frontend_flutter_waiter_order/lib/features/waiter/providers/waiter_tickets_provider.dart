import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/kitchen_status_event.dart';
import '../models/waiter_ticket.dart';
import '../services/waiter_ticket_service.dart';
import 'kitchen_status_events_provider.dart';

/// Backs the waiter's order-ticket list (`OrderTicketListScreen`) — loads
/// every open order across both backend sources (see
/// `WaiterTicketService.listTickets`) and keeps them live via the same
/// `/ws/qr-orders` feed `orderKitchenStatusProvider` already uses: any
/// `KITCHEN_TICKET_CREATED`/`KITCHEN_STATUS_CHANGED` event triggers a
/// fresh reload, since either can move an order across the buckets this
/// list groups by (e.g. accepted -> a ticket now exists; finished ->
/// eligible for "Customer Received").
class WaiterTicketsNotifier extends StateNotifier<AsyncValue<List<WaiterTicket>>> {
  WaiterTicketsNotifier(this._ref) : super(const AsyncValue.loading()) {
    load();
    _eventsSubscription = _ref
        .read(kitchenStatusEventsProvider.notifier)
        .events
        .listen(_handleEvent);
  }

  final Ref _ref;
  StreamSubscription<KitchenStatusEvent>? _eventsSubscription;

  void _handleEvent(final KitchenStatusEvent event) {
    if (event.type == KitchenStatusEventType.created ||
        event.type == KitchenStatusEventType.statusChanged) {
      load();
    }
  }

  Future<void> load() async {
    try {
      final tickets = await _ref.read(waiterTicketServiceProvider).listTickets();
      if (!mounted) return;
      state = AsyncValue.data(tickets);
    } catch (error, stackTrace) {
      if (!mounted) return;
      state = AsyncValue.error(error, stackTrace);
    }
  }

  /// FINISHED -> CUSTOMER_RECEIVED for [kitchenTicketId]. Updates the
  /// matching row in place on success rather than waiting for the next
  /// `/ws/qr-orders` event, so the waiter sees it immediately; rethrows on
  /// failure (e.g. the backend rejecting a not-yet-FINISHED ticket) so the
  /// calling screen can show the error.
  Future<void> markCustomerReceived(final int kitchenTicketId) async {
    final updated =
        await _ref.read(waiterTicketServiceProvider).markCustomerReceived(kitchenTicketId);
    final current = state.value;
    if (current == null) return;
    state = AsyncValue.data([
      for (final ticket in current)
        if (ticket.kitchenTicketId == kitchenTicketId) updated else ticket,
    ]);
  }

  @override
  void dispose() {
    unawaited(_eventsSubscription?.cancel());
    super.dispose();
  }
}

final StateNotifierProvider<WaiterTicketsNotifier, AsyncValue<List<WaiterTicket>>>
    waiterTicketsProvider = StateNotifierProvider<WaiterTicketsNotifier,
        AsyncValue<List<WaiterTicket>>>((final Ref ref) => WaiterTicketsNotifier(ref));

/// The currently-selected status filter tab on the ticket list — `null`
/// means "All".
final StateProvider<WaiterTicketStatus?> selectedTicketStatusProvider =
    StateProvider<WaiterTicketStatus?>((final Ref ref) => null);
