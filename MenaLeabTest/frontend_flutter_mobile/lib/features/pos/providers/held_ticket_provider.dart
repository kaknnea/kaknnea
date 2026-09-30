import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/cart_models.dart';
import 'bill_print_status_provider.dart';
import 'cart_provider.dart';
import '../services/held_ticket_service.dart';
import 'table_selection_provider.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/providers/
/// held_ticket_provider.dart` — PARTIAL PORT. `loadHeldTickets`,
/// `holdCurrentCart`, `restoreTicket`, `cancelResume`, `cancelCurrentTicket`,
/// `deleteTicket`, `releaseTicketById` (added Day 11, now that
/// `payment_screen.dart` has a real caller for it — post-payment cleanup of
/// the ticket the sale was resumed from), `releaseInProgressTicket` (manager
/// recovery for a stuck `in_progress` ticket, mirroring
/// `HeldTicketState.inProgressTickets`/`loadHeldTickets`'s partitioning) are
/// COPY/ADAPT NEARLY EXACTLY.
/// `assignTable` (re-assigning an existing held ticket's table without
/// resuming it first) remains dropped — confirmed unused by source's OWN UI
/// too, not just this port's, so unlike `releaseTicketById` there's no
/// future day expected to need it either.
///
/// `restoreTicket`'s ordering (mark in_progress on the backend BEFORE
/// touching the local cart, and the `_restoring` re-entrancy guard) was a
/// fix applied to the source after this port — carried over here for the
/// same reason: the cart is populated and Hold becomes tappable before the
/// slower remote cart sync (several sequential requests on the real
/// network) finishes, so a cashier could press Hold in that window and
/// save the ticket back to HOLD, only for the still-in-flight in_progress
/// write to land after and silently overwrite it — stranding the ticket
/// in_progress, invisible in the held list.
class HeldTicketState {
  final bool loading;
  final String? error;
  final List<HeldOrder> tickets;
  final HeldOrder? selected;

  /// Tickets currently checked out `in_progress` on this or another
  /// terminal — the ones [tickets] deliberately excludes (see
  /// [HeldTicketNotifier.loadHeldTickets]). Only meant to be surfaced to a
  /// manager/admin as candidates for
  /// [HeldTicketNotifier.releaseInProgressTicket] when the terminal that
  /// resumed one disappeared without ever putting it back on hold, paying
  /// it, or clearing it.
  final List<HeldOrder> inProgressTickets;

  HeldTicketState({
    required this.loading,
    this.error,
    required this.tickets,
    this.selected,
    this.inProgressTickets = const [],
  });

  factory HeldTicketState.initial() => HeldTicketState(
    loading: false,
    tickets: [],
    error: null,
    selected: null,
    inProgressTickets: const [],
  );

  HeldTicketState copyWith({
    bool? loading,
    String? error,
    List<HeldOrder>? tickets,
    HeldOrder? selected,
    List<HeldOrder>? inProgressTickets,
  }) {
    return HeldTicketState(
      loading: loading ?? this.loading,
      error: error ?? this.error,
      tickets: tickets ?? this.tickets,
      selected: selected ?? this.selected,
      inProgressTickets: inProgressTickets ?? this.inProgressTickets,
    );
  }
}

class HeldTicketNotifier extends StateNotifier<HeldTicketState> {
  final HeldTicketService service;
  final Ref ref;

  HeldTicketNotifier(this.service, this.ref) : super(HeldTicketState.initial());

  /// Status used to mark a ticket as "checked out" into someone's active
  /// cart (see [restoreTicket]) — hidden from [loadHeldTickets] until it's
  /// either put back on hold ([cancelResume]) or re-held/paid.
  static const String _inProgressStatus = 'in_progress';

  /// Load the held tickets from backend, excluding ones currently checked
  /// out into an active cart (status [_inProgressStatus]) on this or any
  /// other terminal from the normal [HeldTicketState.tickets] list — those
  /// are instead captured separately in [HeldTicketState.inProgressTickets]
  /// (same fetch, no extra request) so a manager/admin view can offer to
  /// [releaseInProgressTicket] one that's been abandoned mid-resume.
  Future<void> loadHeldTickets() async {
    state = state.copyWith(loading: true, error: null);
    try {
      final raw = await service.fetchHeldTickets();
      final all = raw.map((e) => HeldOrder.fromJson(e));
      final tickets = all
          .where((t) => t.status.toLowerCase() != _inProgressStatus)
          .toList();
      final inProgress = all
          .where((t) => t.status.toLowerCase() == _inProgressStatus)
          .toList();
      state = state.copyWith(
        loading: false,
        tickets: tickets,
        inProgressTickets: inProgress,
      );
    } catch (e) {
      state = state.copyWith(loading: false, error: e.toString());
    }
  }

  /// Hold the current cart items, creating a ticket entry — or, when
  /// [ticketId] is given (resuming an existing ticket), updating that same
  /// ticket in place. Returns the ticket's backend id, or null on failure.
  Future<int?> holdCurrentCart(List<CartItem> items, {int? ticketId}) async {
    try {
      final data = {
        if (ticketId != null) 'id': ticketId.toString(),
        'status': 'open',
        'cart': items.map((e) => e.toJson()).toList(),
        // The cart-level discount, already resolved to an amount. Without
        // it HeldTicketService#upsert saves the ticket with NO discount
        // (absent == 0), so a discount added before Hold was lost.
        'invoiceDiscount': ref.read(cartProvider).discountAmount,
        // The cart's own order type (the Dine In / Takeaway / Delivery chip
        // in the cart panel). Sent on every hold so a ticket held with no
        // table still carries it — otherwise the ticket had no order type
        // at all, and its bill/receipt printed no order-type row.
        'orderMode': ref.read(cartProvider).orderMode.backendValue,
        'createdAt': DateTime.now().toIso8601String(),
      };
      final table = ref.read(tableSelectionProvider);
      if (table != null) {
        data['tableName'] = table.tableNumber;
      }
      final discountReason = ref.read(cartProvider).discountReason;
      if (discountReason != null) {
        data['discountReason'] = discountReason;
      }
      // Without this, HeldTicketService#upsert's `else sale.setCustomer(null)`
      // branch fires on every hold (customerId absent == null), silently
      // wiping out whatever customer was picked on the cart before Hold was
      // tapped — the ticket's Sale row ends up with no customer at all, so
      // loyalty can never work later no matter what the payment screen does.
      final customerId = ref.read(cartProvider).customerId;
      if (customerId != null) {
        data['customerId'] = customerId;
      }
      final created = await service.holdTicket(ticketData: data);
      await loadHeldTickets();
      await ref.read(cartProvider.notifier).clear();
      ref.read(tableSelectionProvider.notifier).select(null);
      final rawId = created?['id'];
      return rawId == null ? null : int.tryParse(rawId.toString());
    } catch (e) {
      state = state.copyWith(error: e.toString());
      return null;
    }
  }

  /// Ticket ids with a [restoreTicket] still in flight — a double-tap on
  /// the same ticket must not check it out twice.
  final Set<int> _restoring = <int>{};

  /// Restore selected ticket into the active cart. The ticket is kept (not
  /// voided) — marked [_inProgressStatus] so it drops out of the held list
  /// until the cashier either re-holds it, pays it, or abandons the resume
  /// ([cancelResume]).
  Future<void> restoreTicket(HeldOrder ticket) async {
    if (!_restoring.add(ticket.id)) return;
    try {
      if (ticket.cartItems == null) {
        state = state.copyWith(selected: ticket);
        return;
      }

      // Check the ticket out (mark it in_progress) BEFORE touching the
      // local cart below — see this class's doc comment for why.
      try {
        await service.holdTicket(
          ticketData: {
            'id': ticket.id.toString(),
            'status': _inProgressStatus,
            'cart': ticket.cartItems!.map((e) => e.toJson()).toList(),
            // Same reasoning as the customer below: absent == no discount,
            // so resuming would wipe the ticket's discount before the
            // cashier touched anything.
            'invoiceDiscount': ticket.invoiceDiscount ?? 0,
            if (ticket.discountReason != null)
              'discountReason': ticket.discountReason,
            if (ticket.table != null) 'tableName': ticket.table!.tableNumber,
            // Without this, HeldTicketService#upsert's `else
            // sale.setCustomer(null)` branch clears the ticket's customer the
            // instant it's resumed, even before the cashier touches anything.
            if (ticket.customerId != null) 'customerId': ticket.customerId,
          },
        );
      } catch (e) {
        // Non-fatal: the ticket loads into the cart regardless.
      }

      // Reuse the waiting number originally bound to this ticket instead
      // of letting the cart issue a new one.
      final waitingNumber = await ref
          .read(waitingNumberServiceProvider)
          .getNumberForOrder(ticket.id);
      final cartNotifier = ref.read(cartProvider.notifier);
      await cartNotifier.restoreItems(
        items: ticket.cartItems!,
        waitingNumber: waitingNumber,
        heldTicketId: ticket.id,
        tableId: ticket.table?.id,
        customerId: ticket.customerId,
        // Resolved to a fixed amount, not the original percent (if any) —
        // see HeldOrder.invoiceDiscount's doc comment.
        discount: ticket.invoiceDiscount,
        discountType: DiscountType.fixed,
        discountReason: ticket.discountReason,
        // Carry the ticket's own order type onto the working cart, so
        // re-holding it doesn't overwrite a takeaway/delivery ticket with
        // the cart's default Dine In.
        orderMode: ticket.orderMode,
      );

      ref.read(tableSelectionProvider.notifier).select(ticket.table);
      state = state.copyWith(selected: ticket);
      await loadHeldTickets();
    } catch (e) {
      state = state.copyWith(error: e.toString());
    } finally {
      _restoring.remove(ticket.id);
    }
  }

  /// Abandons an in-progress resume (the cashier hit "Clear" instead of
  /// re-holding or charging): puts the ticket back on hold — unchanged —
  /// so it reappears in the held list, then clears the working cart. Safe
  /// to call even when the cart wasn't resumed from a ticket.
  Future<void> cancelResume() async {
    final cartState = ref.read(cartProvider);
    final ticketId = cartState.heldTicketId;
    if (ticketId != null) {
      try {
        await service.holdTicket(
          ticketData: {
            'id': ticketId.toString(),
            'status': 'open',
            'cart': cartState.items.map((e) => e.toJson()).toList(),
            'invoiceDiscount': cartState.discountAmount,
            if (cartState.discountReason != null)
              'discountReason': cartState.discountReason,
            // "Unchanged" per this method's doc comment — must resend
            // whatever customer the resumed cart carried, or
            // HeldTicketService#upsert clears it (absent == no customer).
            if (cartState.customerId != null)
              'customerId': cartState.customerId,
          },
        );
        await loadHeldTickets();
      } catch (e) {
        state = state.copyWith(error: e.toString());
      }
    }
    await ref.read(cartProvider.notifier).clear();
  }

  /// Manager/admin recovery for a ticket stuck `in_progress` because the
  /// terminal that resumed it disappeared (browser refresh, crash, network
  /// drop, device switch, staff walking away) before Hold/Pay/Clear ever
  /// ran — see HeldTicketService#release on the backend. Moves the ticket
  /// back to HOLD with its items untouched; does not touch this terminal's
  /// own working cart, since the stuck ticket isn't necessarily the one
  /// open here. Returns `true` on success.
  Future<bool> releaseInProgressTicket(
    HeldOrder ticket, {
    String? reason,
  }) async {
    try {
      final updated = await service.releaseInProgressTicket(
        ticketId: ticket.id.toString(),
        reason: reason,
      );
      if (updated == null) {
        state = state.copyWith(error: 'Failed to release ticket #${ticket.id}');
        return false;
      }
      await loadHeldTickets();
      return true;
    } catch (e) {
      state = state.copyWith(error: e.toString());
      return false;
    }
  }

  /// Cancels the ticket the active cart was resumed from (if any) — voids
  /// it on the backend and clears the working cart. Unlike [cancelResume],
  /// this permanently cancels the order rather than putting it back on
  /// hold. Safe to call even when the cart wasn't resumed from a ticket
  /// (just clears).
  Future<void> cancelCurrentTicket() async {
    final ticketId = ref.read(cartProvider).heldTicketId;
    if (ticketId != null) {
      try {
        await service.releaseTicket(ticketId: ticketId.toString());
        await loadHeldTickets();
      } catch (e) {
        state = state.copyWith(error: e.toString());
      }
    }
    await ref.read(cartProvider.notifier).clear();
  }

  /// Cleanup after a resumed held ticket was paid/credited *in place* on its
  /// own Sale row (see `payment_screen.dart`'s `_submitSaleToBackend`/
  /// `_submitCreditSale`) — that row was updated and settled rather than
  /// voided, so it already drops out of [loadHeldTickets]'s backend-side
  /// open-status filter on its own; this just clears local bill-print
  /// tracking and refreshes the list so it disappears from the UI
  /// immediately. Non-fatal: the payment already succeeded.
  Future<void> markTicketPaid(int ticketId) async {
    try {
      await ref.read(billPrintStatusProvider.notifier).clear(ticketId);
      await loadHeldTickets();
    } catch (e) {
      debugPrint('Post-payment held ticket cleanup failed (non-fatal): $e');
    }
  }

  /// Releases a held ticket by id once it's been converted into a paid
  /// sale (see `payment_screen.dart`), so it doesn't linger as a phantom
  /// in-progress entry that can never be resumed again. Only used when the
  /// ticket could NOT be paid in place (local-only held tickets — see
  /// `PaymentScreen`'s `_paysHeldTicketInPlace`).
  Future<void> releaseTicketById(int ticketId) async {
    try {
      await service.releaseTicket(ticketId: ticketId.toString());
      await ref.read(billPrintStatusProvider.notifier).clear(ticketId);
    } catch (e) {
      // Non-fatal: the sale already succeeded — a leftover held-ticket row
      // is just clutter, not a lost order.
    }
  }

  /// Directly release (delete) a held ticket without restoring it.
  Future<void> deleteTicket(HeldOrder ticket) async {
    try {
      await service.releaseTicket(ticketId: ticket.id.toString());
      await ref.read(billPrintStatusProvider.notifier).clear(ticket.id);
      await loadHeldTickets();
    } catch (e) {
      state = state.copyWith(error: e.toString());
    }
  }
}

final heldTicketProvider =
    StateNotifierProvider<HeldTicketNotifier, HeldTicketState>((ref) {
      final service = ref.read(heldTicketServiceProvider);
      return HeldTicketNotifier(service, ref);
    });
