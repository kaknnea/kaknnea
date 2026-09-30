import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../core/providers/company_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/receipt_date_format.dart';
import '../../../core/widgets/admin_list_skeleton.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../../shell/mobile_shell_screen.dart';
import '../models/cart_models.dart';
import '../models/dining_session_models.dart';
import '../providers/bill_print_status_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/dining_session_provider.dart';
import '../providers/held_ticket_provider.dart';
import '../providers/kitchen_ticket_status_provider.dart';
import '../services/print_service.dart';
import '../services/printing/receipt_view_model.dart';
import '../services/sale_service.dart';
import '../services/settings_service.dart';
import '../widgets/qr_order_badge.dart';
import '../utils/held_order_totals.dart';
import '../utils/held_ticket_session_grouping.dart';
import '../widgets/dining_session_ticket_card.dart';
import 'bill_preview_screen.dart';
import 'combined_bill_customer_screen.dart';
import 'customer_picker_screen.dart';
import 'payment_screen.dart';

/// ADAPTED from `frontend-flutter-pos/lib/features/pos/widgets/
/// held_tickets_dialog.dart`'s `HeldTicketsDialog` — same waiting-number-
/// first identity (falling back to the raw ticket id), same table +
/// tap-to-restore behavior, same tap-to-restore / delete-with-
/// confirmation actions. Presented as the Day 5 "Held / Open Tickets"
/// bottom-nav tab's real content (a full screen) instead of a dialog
/// popped from within `PosRegisterScreen`.
///
/// REDESIGNED (this session): the original mobile port was a plain
/// `ListTile` list, all fields the same visual weight — a cashier
/// scanning for "ticket #007" had to read past an identically-styled
/// icon/table-name/timestamp on every row. This is a deliberate visual
/// upgrade (ticket-stub card: waiting number as a large badge on the
/// left, since that's the one field a cashier actually searches for),
/// not a source port — `[OLD/SOURCE]`'s own dialog is the same plain
/// list. Item count (total quantity via `heldOrderItemCount`,
/// `l10n.waitingTicketsItemsCount` — an existing key from the
/// queue-board feature this port didn't build, reused here since the
/// wording already fits), the ticket total (`heldOrderTotal`), a kitchen
/// status chip / "Send to Kitchen" action and held-since time
/// (`HeldOrder.createdAt`/`parseBackendTimestamp`) are shown on each card.
///
/// CORRECTED Day 9: restoring a ticket used to call
/// `Navigator.of(context).pop()` — copied from source's dialog-dismiss
/// pattern (`HeldTicketsDialog` really is a dialog, so `pop()` is correct
/// there) without accounting for this screen being a permanent bottom-nav
/// tab body instead, never pushed via `Navigator`. See
/// `table_picker_screen.dart`'s matching fix / [shellTabIndexProvider] for
/// the full explanation — same bug, same fix, applied here too.
class HeldTicketsScreen extends ConsumerStatefulWidget {
  const HeldTicketsScreen({super.key});

  @override
  ConsumerState<HeldTicketsScreen> createState() => _HeldTicketsScreenState();
}

class _HeldTicketsScreenState extends ConsumerState<HeldTicketsScreen> {
  /// True while the user is picking which tables' open bills to settle
  /// together (see [_toggleCombineMode]) — toggled off after a combined
  /// payment/credit attempt (whatever its outcome), on cancel, or when
  /// leaving with fewer than 2 tables still selected. Ported from
  /// `frontend-flutter-pos`'s `OpenTicketPage`/`HeldTicketsDialog`.
  bool _combineMode = false;
  final Set<int> _selectedSessionIds = {};

  @override
  void initState() {
    super.initState();
    Future.microtask(
      () => ref.read(heldTicketProvider.notifier).loadHeldTickets(),
    );
    Future.microtask(
      () => ref.read(diningSessionsProvider.notifier).loadOpenSessions(),
    );
  }

  void _toggleCombineMode() {
    setState(() {
      _combineMode = !_combineMode;
      _selectedSessionIds.clear();
    });
  }

  void _toggleSessionSelected(int sessionId) {
    setState(() {
      if (!_selectedSessionIds.remove(sessionId)) {
        _selectedSessionIds.add(sessionId);
      }
    });
  }

  /// Leaves combine mode whether the payment succeeded, was cancelled, or
  /// failed — a stale selection referencing an already-closed session would
  /// otherwise linger and confuse the next attempt.
  void _leaveCombineMode() {
    if (!mounted) return;
    setState(() {
      _combineMode = false;
      _selectedSessionIds.clear();
    });
  }

  /// Pushes [PaymentScreen] in combined-session mode ([PaymentScreen
  /// .sessionIds]) for every currently-selected table, total pre-summed from
  /// each session's own open bill — same "each table stays its own
  /// session/orders, this just settles several at once" contract
  /// `pay-combined` enforces server-side (see
  /// `DiningSessionService.payCombined`'s doc comment).
  ///
  /// Customer resolution (BusinessSettings#loyaltyCombinedRedeemEnabled):
  /// off skips loyalty entirely (no picker, no customer, matching
  /// SaleService#payCombinedDiningSessionBills' own gate). On, and every
  /// selected table already agrees on the same customer (including all
  /// walk-in) — proceeds straight through with that. Otherwise opens
  /// [showCombinedBillCustomerScreen] so staff pick who this combined bill
  /// is actually charged to; backing out of that screen aborts the whole
  /// attempt, while explicitly choosing "walk-in" there still proceeds
  /// (picking a customer is optional, never required).
  Future<void> _startCombinedPayment(List<DiningSession> sessions) async {
    final selected = sessions
        .where((s) => _selectedSessionIds.contains(s.id))
        .toList();
    if (selected.length < 2) return;

    // Read the setting fresh — a failed read falls back to "enabled", the
    // backend's own default, and the backend stays the authority either way.
    bool combinedLoyaltyEnabled = true;
    try {
      final posSettings = await ref.read(posSettingsProvider.future);
      combinedLoyaltyEnabled =
          posSettings['loyaltyCombinedRedeemEnabled'] as bool? ?? true;
    } catch (_) {}

    int? resolvedCustomerId;
    if (combinedLoyaltyEnabled) {
      final agreedCustomerIds = selected
          .map((s) => s.openBill?.customerId)
          .toSet();
      if (agreedCustomerIds.length == 1) {
        resolvedCustomerId = agreedCustomerIds.first;
      } else {
        if (!mounted) return;
        final selection = await showCombinedBillCustomerScreen(context);
        if (selection == null) return;
        resolvedCustomerId = selection.customerId;
      }
    }

    if (!mounted) return;
    await _pushCombinedPayment(selected, customerId: resolvedCustomerId);
  }

  /// Pushes [PaymentScreen] in combined-session mode with a customer already
  /// attached, so its existing "Pay Later" action (see `payment_screen.dart`'s
  /// `_startCreditSale`/`_submitCombinedCredit`) converts every selected
  /// table's bill to that customer's combined credit. Unlike
  /// [_startCombinedPayment], a customer is always prompted for here —
  /// regardless of `loyaltyCombinedRedeemEnabled` — since credit must always
  /// be owed by someone; that setting only governs whether repaying this debt
  /// later earns points.
  Future<void> _startCombinedCredit(List<DiningSession> sessions) async {
    final selected = sessions
        .where((s) => _selectedSessionIds.contains(s.id))
        .toList();
    if (selected.length < 2) return;

    final customerId = await Navigator.of(context).push<int>(
      MaterialPageRoute<int>(
        builder: (_) => const CustomerPickerScreen(forCreditSelection: true),
      ),
    );
    if (customerId == null || !mounted) return;
    await _pushCombinedPayment(selected, customerId: customerId);
  }

  Future<void> _pushCombinedPayment(
    List<DiningSession> selected, {
    required int? customerId,
  }) async {
    final total = selected.fold<double>(
      0,
      (sum, s) => sum + (s.openBill?.grandTotal ?? 0),
    );
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PaymentScreen(
          total: total,
          sessionIds: selected.map((s) => s.id).toList(),
          waitingNumber: 0,
          sessionItems: selected
              .expand(
                (s) => s.openBill?.items ?? const <DiningSessionBillItem>[],
              )
              .toList(),
          sessionSubtotal: selected.fold<double>(
            0,
            (sum, s) => sum + (s.openBill?.subtotal ?? 0),
          ),
          customerId: customerId,
        ),
      ),
    );
    _leaveCombineMode();
  }

  /// Sends a single individual (no-table) held ticket to the kitchen —
  /// `POST /api/pos/sales/{id}/kitchen-ticket`, the single-sale counterpart to
  /// [DiningSessionTicketCard]'s whole-session call. The live `/ws/qr-orders`
  /// `KITCHEN_TICKET_CREATED` event this triggers updates
  /// [kitchenTicketStatusProvider] for this sale automatically (this device
  /// is already subscribed to that same broadcast), so there's nothing to
  /// refresh manually here beyond the success message.
  Future<void> _sendToKitchen(HeldOrder ticket) async {
    final messenger = ScaffoldMessenger.of(context);
    final l10n = context.l10n;
    try {
      await ref.read(saleServiceProvider).sendToKitchen(ticket.id);
      messenger.showSnackBar(
        SnackBar(content: Text(l10n.heldTicketsSendToKitchenSuccess(1))),
      );
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _confirmDelete(HeldOrder ticket) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.heldTicketsCancelTitle),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.commonConfirm),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await ref.read(heldTicketProvider.notifier).deleteTicket(ticket);
    }
  }

  /// Manager/admin recovery for a ticket stuck `in_progress` — see
  /// HeldTicketNotifier#releaseInProgressTicket. Confirms first (this
  /// forcibly takes the ticket away from whatever terminal last had it
  /// checked out, so it's not undo-able the way tap-to-restore is), then
  /// releases it back to HOLD and reports success/failure.
  Future<void> _confirmAndRelease(HeldOrder ticket) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.heldTicketsReleaseDialogTitle),
        content: Text(l10n.heldTicketsReleaseDialogMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.heldTicketsReleaseAction),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    final messenger = ScaffoldMessenger.of(context);
    final ok = await ref
        .read(heldTicketProvider.notifier)
        .releaseInProgressTicket(ticket);
    if (!mounted) return;
    if (ok) {
      messenger.showSnackBar(
        SnackBar(content: Text(l10n.heldTicketsReleaseSuccess)),
      );
    } else {
      final error = ref.read(heldTicketProvider).error ?? '';
      messenger.showSnackBar(
        SnackBar(
          content: Text(l10n.heldTicketsReleaseFailed(error)),
          backgroundColor: PosTheme.errorRed,
        ),
      );
    }
  }

  /// Only OWNER/MANAGER/ADMIN may force-release a stuck ticket — mirrors the
  /// backend's own `hasAnyRole('OWNER','MANAGER','ADMIN')` guard on
  /// `POST /api/pos/open-tickets/{id}/release`. An ordinary cashier simply
  /// never sees the stuck-tickets section at all. Note this is a broader
  /// set than `mobile_shell_screen.dart`'s OWNER/MANAGER-only Order Audit
  /// Log gate — that gate mirrors a different, narrower backend permission,
  /// not this endpoint's.
  bool _canReleaseStuckTickets() {
    final roles = ref.watch(currentUserProvider)?.roles ?? const <String>[];
    return roles.contains('OWNER') ||
        roles.contains('MANAGER') ||
        roles.contains('ADMIN');
  }

  /// Builds this held ticket's pre-payment bill (`isBill: true`) so the
  /// customer can carry it to the cashier — no sale exists for a held
  /// ticket yet (see `held_ticket_provider.dart`'s `holdCurrentCart`), so
  /// this builds the receipt straight from the ticket's saved cart
  /// items/company profile instead of a backend `ReceiptResponse`.
  /// `paidAmount: 0` since nothing has been charged —
  /// [ReceiptViewModel.isBill] is what actually makes every renderer print
  /// "UNPAID" instead of "Paid: $0", not the zero amount itself. Subtotal,
  /// discount, tax and total come from [heldOrderTotals] — the backend's
  /// stored figures for the ticket, never tax re-derived from the products.
  /// Returns null (after showing an error snackbar) if the build fails
  /// unexpectedly.
  Future<ReceiptViewModel?> _buildBillReceipt(HeldOrder ticket) async {
    final items = ticket.cartItems ?? const <CartItem>[];
    try {
      // The ticket's own priced breakdown — the backend's stored figures, else
      // the same calculation the cart uses — never tax re-derived here from the
      // products (a resumed ticket's lines are priced as they were saved, and the
      // cart-level discount comes off before tax).
      final totals = heldOrderTotals(ticket);

      Map<String, dynamic>? company;
      try {
        company = await ref.read(companyProfileProvider.future);
      } catch (_) {
        // No company profile yet — fromCart falls back to the app name and
        // omits address/phone/website.
      }

      final waitingNumber = await ref
          .read(waitingNumberServiceProvider)
          .getNumberForOrder(ticket.id);

      if (!mounted) return null;
      final language = ref.read(appLanguageProvider);
      final l10n = AppLocalizations.of(context);
      final cashierName = ref.read(currentUserProvider)?.fullName ?? '';
      final now = DateTime.now();

      return ReceiptViewModel.fromCart(
        language: language,
        l10n: l10n,
        total: totals.total,
        subtotal: totals.subtotal + totals.itemDiscounts,
        discountAmount: totals.itemDiscounts + totals.discount,
        taxAmount: totals.tax,
        items: items,
        paidAmount: 0,
        invoiceNumber:
            '#${(waitingNumber ?? ticket.id).toString().padLeft(3, '0')}',
        cashierName: cashierName,
        businessName: company?['businessName'] as String?,
        businessAddress: company?['address'] as String?,
        businessPhone: company?['phone'] as String?,
        website: company?['website'] as String?,
        currency: readCurrency(ref),
        saleDate: formatReceiptDate(now),
        saleTime: formatReceiptTime(now),
        tableNumber: ticket.table?.displayText,
        isBill: true,
        isDineIn: ticket.table != null,
        // Real order type when the ticket carries one; otherwise a ticket
        // with a table is dine-in and one without has no known type.
        orderMode:
            ticket.orderMode ??
            (ticket.table != null ? OrderMode.dineIn : null),
      );
    } catch (e) {
      debugPrint('Held ticket bill build failed: $e');
      if (!mounted) return null;
      _showPrintFailed();
      return null;
    }
  }

  /// "Print Bill" action: builds the current-state bill (always recomputed
  /// from `ticket.cartItems`/`.table`, never a stale cached total) and
  /// pushes [BillPreviewScreen] to preview/print it, mirroring the
  /// paid-receipt flow's existing preview-before-print step
  /// ([ReceiptPreviewScreen]).
  Future<void> _openBillPreview(HeldOrder ticket) async {
    final receipt = await _buildBillReceipt(ticket);
    if (receipt == null || !mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            BillPreviewScreen(receipt: receipt, ticketId: ticket.id),
      ),
    );
  }

  /// Prints just this ticket's queue number (see `waiting_number_service
  /// .dart`) — the ticket stub a customer carries and hears called, distinct
  /// from [_printBill]'s itemized receipt.
  Future<void> _printWaitingNumber(HeldOrder ticket) async {
    try {
      final number = await ref
          .read(waitingNumberServiceProvider)
          .getNumberForOrder(ticket.id);
      if (number == null) {
        if (!mounted) return;
        _showPrintFailed();
        return;
      }
      Map<String, dynamic>? company;
      try {
        company = await ref.read(companyProfileProvider.future);
      } catch (_) {
        // No company profile yet — printed ticket just omits the heading.
      }
      if (!mounted) return;
      final ok = await ref
          .read(printServiceProvider)
          .printWaitingNumberTicket(
            context,
            waitingNumber: number,
            businessName: company?['businessName'] as String?,
          );
      if (!mounted) return;
      if (!ok) _showPrintFailed();
    } catch (e) {
      debugPrint('Waiting number ticket print failed: $e');
      if (!mounted) return;
      _showPrintFailed();
    }
  }

  void _showPrintFailed() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(context.l10n.printerPrintFailed),
        backgroundColor: PosTheme.errorRed,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final state = ref.watch(heldTicketProvider);
    final tickets = state.tickets;
    final sessions = ref.watch(diningSessionsProvider).sessions;
    final grouped = groupHeldTicketsBySession(tickets, sessions);

    return Scaffold(
      // The shell owns the real AppBar (see `MobileShellScreen`), so the
      // combine-mode strip rides in this inner Scaffold's own appBar slot —
      // only present when there's something to combine (2+ open tables) or
      // while already selecting, so a single-table cashier never sees it.
      appBar: (grouped.sessions.length >= 2 || _combineMode)
          ? _CombineStrip(
              combineMode: _combineMode,
              onToggle: _toggleCombineMode,
            )
          : null,
      bottomNavigationBar: _combineMode
          ? _CombinePaymentBar(
              selectedCount: _selectedSessionIds.length,
              total: grouped.sessions
                  .where((s) => _selectedSessionIds.contains(s.id))
                  .fold<double>(
                    0,
                    (sum, s) => sum + (s.openBill?.grandTotal ?? 0),
                  ),
              onPay: () => _startCombinedPayment(grouped.sessions),
              onCredit: () => _startCombinedCredit(grouped.sessions),
            )
          : null,
      body: Column(
        children: [
          if (_canReleaseStuckTickets() && state.inProgressTickets.isNotEmpty)
            _StuckTicketsSection(
              tickets: state.inProgressTickets,
              onRelease: _confirmAndRelease,
            ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => Future.wait([
                ref.read(heldTicketProvider.notifier).loadHeldTickets(),
                ref.read(diningSessionsProvider.notifier).loadOpenSessions(),
              ]),
              child: state.loading && tickets.isEmpty
                  ? ListView(
                      padding: const EdgeInsets.all(PosTheme.spacingMd),
                      children: const [AdminListSkeleton()],
                    )
                  : tickets.isEmpty
                  ? ListView(
                      // ListView (not Column) so pull-to-refresh still works
                      // on an empty list.
                      children: [
                        SizedBox(
                          height: 400,
                          child: Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  Icons.receipt_long_outlined,
                                  size: 18,
                                  color: PosTheme.textHintOf(context),
                                ),
                                const SizedBox(height: PosTheme.spacingMd),
                                Text(
                                  l10n.heldTicketsEmpty,
                                  style: TextStyle(
                                    color: PosTheme.textSecondaryOf(context),
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                const SizedBox(height: PosTheme.spacingXs),
                                Text(
                                  l10n.heldTicketsEmptyHint,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: PosTheme.textHintOf(context),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.all(PosTheme.spacingMd),
                      // Sessions first (a table with several open rounds is
                      // usually the more urgent thing a cashier is scanning
                      // this list for), then every standalone/walk-in ticket —
                      // see `groupHeldTicketsBySession`'s doc comment for why a
                      // ticket ever falls through to `individual` instead of
                      // being hidden.
                      itemCount:
                          grouped.sessions.length + grouped.individual.length,
                      itemBuilder: (context, i) {
                        if (i < grouped.sessions.length) {
                          final session = grouped.sessions[i];
                          final card = DiningSessionTicketCard(
                            session: session,
                            tickets: tickets,
                            onOrderTap: (order) async {
                              // Waits for the checkout before switching tabs —
                              // same fix as the desktop POS's equivalent
                              // (session chip in held_tickets_dialog.dart):
                              // leaving before this finishes let a fast tap
                              // elsewhere race the still-in-flight in_progress
                              // write.
                              await ref
                                  .read(heldTicketProvider.notifier)
                                  .restoreTicket(order);
                              if (!mounted) return;
                              ref.read(shellTabIndexProvider.notifier).state =
                                  0;
                            },
                          );
                          if (!_combineMode) return card;
                          // Selection mode: the card's own Pay/Credit/order
                          // actions are covered by an opaque tap target that
                          // toggles selection instead — settling a table
                          // individually while also mid-selecting it for a
                          // combined payment would be confusing, so only one or
                          // the other is ever reachable at a time.
                          final selected = _selectedSessionIds.contains(
                            session.id,
                          );
                          return Stack(
                            children: [
                              Opacity(opacity: 0.5, child: card),
                              Positioned.fill(
                                child: Material(
                                  color: Colors.transparent,
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(
                                      PosTheme.radiusMedium,
                                    ),
                                    onTap: () =>
                                        _toggleSessionSelected(session.id),
                                    child: selected
                                        ? Container(
                                            decoration: BoxDecoration(
                                              borderRadius:
                                                  BorderRadius.circular(
                                                    PosTheme.radiusMedium,
                                                  ),
                                              border: Border.all(
                                                color: PosTheme.primaryGreen,
                                                width: 2,
                                              ),
                                            ),
                                          )
                                        : null,
                                  ),
                                ),
                              ),
                              Positioned(
                                top: 10,
                                right: 10,
                                // Decorative only — IgnorePointer lets a tap on the
                                // checkmark itself fall through to the InkWell
                                // beneath it (the icon is the most natural thing to
                                // tap, and would otherwise swallow the touch).
                                child: IgnorePointer(
                                  child: Icon(
                                    selected
                                        ? Icons.check_circle
                                        : Icons.radio_button_unchecked,
                                    color: selected
                                        ? PosTheme.primaryGreen
                                        : PosTheme.textHintOf(context),
                                    size: 26,
                                  ),
                                ),
                              ),
                            ],
                          );
                        }
                        final ticket =
                            grouped.individual[i - grouped.sessions.length];
                        return _HeldTicketCard(
                          ticket: ticket,
                          onDelete: () => _confirmDelete(ticket),
                          onPrintBill: () => _openBillPreview(ticket),
                          onPrintNumber: () => _printWaitingNumber(ticket),
                          onSendToKitchen: () => _sendToKitchen(ticket),
                          onRestore: () async {
                            // See the session card's onOrderTap above for why
                            // this waits before switching tabs.
                            await ref
                                .read(heldTicketProvider.notifier)
                                .restoreTicket(ticket);
                            if (!mounted) return;
                            ref.read(shellTabIndexProvider.notifier).state = 0;
                          },
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HeldTicketCard extends ConsumerWidget {
  const _HeldTicketCard({
    required this.ticket,
    required this.onDelete,
    required this.onPrintBill,
    required this.onPrintNumber,
    required this.onSendToKitchen,
    required this.onRestore,
  });

  final HeldOrder ticket;
  final VoidCallback onDelete;
  final VoidCallback onPrintBill;
  final VoidCallback onPrintNumber;
  final VoidCallback onSendToKitchen;
  final VoidCallback onRestore;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    // Total quantity across the ticket's lines ("3 items" for one line of
    // qty 3), not the number of lines.
    final itemCount = heldOrderItemCount(ticket);
    final heldAt = parseBackendTimestamp(ticket.createdAt);
    final currency = watchCurrency(ref);
    final kitchenStatus = ref.watch(kitchenTicketStatusProvider)[ticket.id];
    // Bootstraps this ticket's kitchen status from the backend if it wasn't
    // already known from a live /ws/qr-orders event (e.g. the ticket's
    // kitchen status was last set before this session connected). No-ops
    // after the first check — see KitchenTicketStatusNotifier.ensureLoaded.
    ref.read(kitchenTicketStatusProvider.notifier).ensureLoaded(ticket.id);
    // Same eligibility the backend enforces (KitchenTicketService#create):
    // no kitchen ticket yet, and not still awaiting accept/reject or already
    // rejected. This card only ever renders tickets that are NOT part of a
    // table's dining session (see DiningSessionTicketCard for that case).
    final canSendToKitchen =
        kitchenStatus == null &&
        !ticket.isRejected &&
        ticket.acceptanceStatus != 'SUBMITTED';

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: PosTheme.spacingSm),
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
        side: BorderSide(color: PosTheme.borderColorOf(context)),
      ),
      child: InkWell(
        onTap: onRestore,
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Waiting-number stub — the one field a cashier actually
              // scans this list for, so it gets its own high-contrast
              // panel instead of sharing a ListTile row with everything
              // else.
              FutureBuilder<int?>(
                future: ref
                    .read(waitingNumberServiceProvider)
                    .getNumberForOrder(ticket.id),
                builder: (context, snapshot) {
                  final number = snapshot.data;
                  final label = number != null
                      ? number.toString().padLeft(3, '0')
                      : '#${ticket.id}';
                  return Container(
                    width: 76,
                    padding: const EdgeInsets.symmetric(
                      vertical: PosTheme.spacingMd,
                    ),
                    color: PosTheme.primaryGreen,
                    alignment: Alignment.center,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.confirmation_number_outlined,
                          color: Colors.white,
                          size: 16,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          label,
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 18,
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(PosTheme.spacingMd),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              ticket.table?.displayText ??
                                  l10n.tableSelectorNoTable,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                              ),
                            ),
                          ),
                          if (ticket.isQrSelfOrder) ...[
                            const QrOrderBadge(),
                            const SizedBox(width: PosTheme.spacingXs),
                          ],
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            tooltip: l10n.heldTicketsPrintNumber,
                            icon: const Icon(
                              Icons.confirmation_number_outlined,
                              color: PosTheme.accentBlue,
                              size: 20,
                            ),
                            onPressed: onPrintNumber,
                          ),
                          Builder(
                            builder: (context) {
                              final billPrinted = ref
                                  .watch(billPrintStatusProvider)
                                  .contains(ticket.id);
                              return IconButton(
                                visualDensity: VisualDensity.compact,
                                tooltip: billPrinted
                                    ? l10n.heldTicketsPrintBillAgain
                                    : l10n.heldTicketsPrintBill,
                                icon: Icon(
                                  billPrinted
                                      ? Icons.print
                                      : Icons.print_outlined,
                                  color: billPrinted
                                      ? Colors.amber.shade700
                                      : PosTheme.accentBlue,
                                  size: 20,
                                ),
                                onPressed: onPrintBill,
                              );
                            },
                          ),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            tooltip: l10n.heldTicketsCancelTitle,
                            icon: const Icon(
                              Icons.delete_outline,
                              color: PosTheme.errorRed,
                              size: 20,
                            ),
                            onPressed: onDelete,
                          ),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Icon(
                            Icons.shopping_bag_outlined,
                            size: 13,
                            color: PosTheme.textHintOf(context),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            l10n.waitingTicketsItemsCount(itemCount),
                            style: TextStyle(
                              fontSize: 12,
                              color: PosTheme.textSecondaryOf(context),
                            ),
                          ),
                          if (heldAt != null) ...[
                            const SizedBox(width: 10),
                            Icon(
                              Icons.schedule_outlined,
                              size: 13,
                              color: PosTheme.textHintOf(context),
                            ),
                            const SizedBox(width: 4),
                            Text(
                              formatReceiptTime(heldAt),
                              style: TextStyle(
                                fontSize: 12,
                                color: PosTheme.textSecondaryOf(context),
                              ),
                            ),
                          ],
                        ],
                      ),
                      const SizedBox(height: PosTheme.spacingXs),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          if (kitchenStatus != null)
                            _KitchenStatusChip(status: kitchenStatus),
                          const Spacer(),
                          Text(
                            l10n.receiptTotal,
                            style: TextStyle(
                              fontSize: 12,
                              color: PosTheme.textSecondaryOf(context),
                            ),
                          ),
                          const SizedBox(width: PosTheme.spacingSm),
                          Text(
                            formatAmount(heldOrderTotal(ticket), currency),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                      if (canSendToKitchen) ...[
                        const SizedBox(height: PosTheme.spacingSm),
                        SizedBox(
                          width: double.infinity,
                          child: OutlinedButton.icon(
                            onPressed: onSendToKitchen,
                            style: OutlinedButton.styleFrom(
                              foregroundColor: PosTheme.accentBlue,
                              side: const BorderSide(
                                color: PosTheme.accentBlue,
                              ),
                              padding: const EdgeInsets.symmetric(vertical: 8),
                            ),
                            icon: const Icon(
                              Icons.soup_kitchen_outlined,
                              size: 18,
                            ),
                            label: Text(
                              l10n.heldTicketsSendToKitchenButton,
                              style: const TextStyle(fontSize: 13),
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: PosTheme.spacingXs),
                      Row(
                        children: [
                          Text(
                            l10n.heldTicketsTapToRestore,
                            style: TextStyle(
                              fontSize: 12,
                              color: PosTheme.accentBlue,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const Spacer(),
                          const Icon(
                            Icons.restore,
                            color: PosTheme.accentBlue,
                            size: 18,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Slim header shown above the ticket list when 2+ tables are open (or while
/// already selecting): a "Combine Tables" toggle that flips to "Cancel"
/// plus an instructional hint while [combineMode] is on. Implements
/// [PreferredSizeWidget] so it can sit in the inner Scaffold's `appBar` slot
/// — see `_HeldTicketsScreenState.build`.
class _CombineStrip extends StatelessWidget implements PreferredSizeWidget {
  const _CombineStrip({required this.combineMode, required this.onToggle});

  final bool combineMode;
  final VoidCallback onToggle;

  @override
  Size get preferredSize => const Size.fromHeight(48);

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Material(
      color: combineMode
          ? PosTheme.accentBlue.withValues(alpha: 0.08)
          : Colors.transparent,
      child: SizedBox(
        height: preferredSize.height,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: PosTheme.spacingMd),
          child: Row(
            children: [
              if (combineMode) ...[
                Icon(Icons.info_outline, size: 16, color: PosTheme.accentBlue),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    l10n.openTicketPageCombineTablesHint,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: PosTheme.accentBlue,
                    ),
                  ),
                ),
                TextButton(onPressed: onToggle, child: Text(l10n.commonCancel)),
              ] else ...[
                const Spacer(),
                TextButton.icon(
                  onPressed: onToggle,
                  icon: const Icon(Icons.call_merge, size: 18),
                  label: Text(l10n.openTicketPageCombineTables),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Bottom action bar shown while `_HeldTicketsScreenState._combineMode` is
/// active — mirrors a standard multi-select "N selected" bar: running total
/// on the left, the combined-payment actions on the right, disabled until at
/// least two tables are picked (a "combined" payment of one table is just a
/// normal single-session payment, already available from the card itself).
class _CombinePaymentBar extends ConsumerWidget {
  const _CombinePaymentBar({
    required this.selectedCount,
    required this.total,
    required this.onPay,
    required this.onCredit,
  });

  final int selectedCount;
  final double total;
  final VoidCallback onPay;
  final VoidCallback onCredit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final currency = readCurrency(ref);
    return Container(
      padding: const EdgeInsets.fromLTRB(
        PosTheme.spacingMd,
        10,
        PosTheme.spacingMd,
        10,
      ),
      decoration: BoxDecoration(
        color: PosTheme.backgroundCardOf(context),
        border: Border(top: BorderSide(color: PosTheme.borderColorOf(context))),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            formatAmount(total, currency),
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: selectedCount >= 2 ? onCredit : null,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: PosTheme.accentBlue,
                    side: const BorderSide(color: PosTheme.accentBlue),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  icon: const Icon(Icons.schedule),
                  label: Text(
                    l10n.openTicketPageCreditCombinedButton(selectedCount),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: selectedCount >= 2 ? onPay : null,
                  style: FilledButton.styleFrom(
                    backgroundColor: PosTheme.primaryGreen,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  icon: const Icon(Icons.payments_outlined),
                  label: Text(
                    l10n.openTicketPagePayCombinedButton(selectedCount),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// A kitchen-ticket status pill — `WAITING`/`COOKING`/`FINISHED`/`CANCELLED`.
/// The label is the backend's own status string, unmodified (see
/// [KitchenTicketStatusNotifier]); only the color is decided here.
class _KitchenStatusChip extends StatelessWidget {
  const _KitchenStatusChip({required this.status});

  final String status;

  /// Same statuses the Kitchen Display app renders (WAITING/COOKING/FINISHED),
  /// plus CANCELLED.
  Color get _color {
    switch (status) {
      case 'WAITING':
        return Colors.orange;
      case 'COOKING':
        return PosTheme.accentBlue;
      case 'FINISHED':
        return PosTheme.primaryGreen;
      case 'CANCELLED':
      default:
        return Colors.grey;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: _color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(PosTheme.radiusPill),
      ),
      child: Text(
        status,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: _color,
        ),
      ),
    );
  }
}

/// Manager/admin-only section listing tickets stuck `in_progress` (see
/// [HeldTicketState.inProgressTickets]) with a Release action for each —
/// the recovery path for a ticket whose terminal disappeared mid-resume.
/// Only ever built when the current user's role passes
/// `_HeldTicketsScreenState._canReleaseStuckTickets`, so an ordinary
/// cashier never sees this section at all.
class _StuckTicketsSection extends StatelessWidget {
  const _StuckTicketsSection({required this.tickets, required this.onRelease});

  final List<HeldOrder> tickets;
  final void Function(HeldOrder ticket) onRelease;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(
        PosTheme.spacingMd,
        PosTheme.spacingMd,
        PosTheme.spacingMd,
        0,
      ),
      padding: const EdgeInsets.all(PosTheme.spacingMd),
      decoration: BoxDecoration(
        color: PosTheme.warningAmber.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.warningAmber.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.warning_amber_rounded,
                size: 18,
                color: PosTheme.warningAmber,
              ),
              const SizedBox(width: PosTheme.spacingSm),
              Expanded(
                child: Text(
                  l10n.heldTicketsStuckSectionTitle,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: PosTheme.spacingXs),
          Text(
            l10n.heldTicketsStuckSectionSubtitle,
            style: TextStyle(fontSize: 12, color: PosTheme.textHintOf(context)),
          ),
          const SizedBox(height: PosTheme.spacingSm),
          ...tickets.map(
            (ticket) => _StuckTicketTile(
              ticket: ticket,
              onRelease: () => onRelease(ticket),
            ),
          ),
        ],
      ),
    );
  }
}

class _StuckTicketTile extends StatelessWidget {
  const _StuckTicketTile({required this.ticket, required this.onRelease});

  final HeldOrder ticket;
  final VoidCallback onRelease;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final itemCount = heldOrderItemCount(ticket);
    final heldAt = parseBackendTimestamp(ticket.createdAt);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: PosTheme.spacingXs),
      child: Row(
        children: [
          Expanded(
            child: Text.rich(
              TextSpan(
                children: [
                  TextSpan(
                    text: '#${ticket.id}',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  if (ticket.table?.displayText != null)
                    TextSpan(text: '  ·  ${ticket.table!.displayText}'),
                  if (itemCount > 0)
                    TextSpan(
                      text: '  ·  ${l10n.waitingTicketsItemsCount(itemCount)}',
                    ),
                  if (heldAt != null)
                    TextSpan(text: '  ·  ${formatReceiptTime(heldAt)}'),
                ],
              ),
              style: const TextStyle(fontSize: 13),
            ),
          ),
          OutlinedButton(
            onPressed: onRelease,
            style: OutlinedButton.styleFrom(
              foregroundColor: PosTheme.primaryGreen,
              side: BorderSide(color: PosTheme.primaryGreen),
            ),
            child: Text(l10n.heldTicketsReleaseAction),
          ),
        ],
      ),
    );
  }
}
