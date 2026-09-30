import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../core/providers/company_provider.dart';
import '../../../core/providers/currency_provider.dart';
import '../../../core/providers/khr_usd_exchange_rate_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/utils/receipt_date_format.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/cart_models.dart';
import '../models/dining_session_models.dart';
import '../models/table_models.dart';
import '../providers/cart_provider.dart';
import '../providers/dining_session_provider.dart';
import '../providers/table_selection_provider.dart';
import '../screens/bill_preview_screen.dart';
import '../screens/customer_picker_screen.dart';
import '../screens/payment_screen.dart';
import '../services/dining_session_service.dart';
import '../services/printing/receipt_view_model.dart';
import '../services/table_service.dart';
import '../utils/held_ticket_session_grouping.dart';

/// One table's whole open dining session, rendered as a single combined
/// card — "Table 1: Order #101/#102/#103" — instead of one card per Sale.
/// Used by both the table-occupied bottom sheet (`table_picker_screen.dart`/
/// `table_picker_sheet.dart`) and `held_tickets_screen.dart` so the two
/// screens never grow independently-drifting copies of this.
///
/// Every action here settles the WHOLE session
/// (`POST /api/pos/dining-sessions/{id}/pay|credit`), never a single Sale —
/// see [PaymentScreen.sessionId]'s doc comment. The only action that
/// targets one specific Sale is tapping an individual order chip, which
/// defers entirely to [onOrderTap] so each host screen can keep its own
/// existing single-Sale resume/navigation behavior (`restoreTicket` +
/// however that host closes/pops afterward) unchanged.
///
/// Ported from `frontend-flutter-pos`'s widget of the same name, adapted
/// for this app: uses [CustomerPickerScreen] (a full screen here, pushed
/// with `forCreditSelection: true`) instead of that app's
/// `customer_picker_dialog.dart`. [_openSessionCredit]/[_openSessionPayment]
/// always settle exactly this one session — settling several tables at once
/// is `held_tickets_screen.dart`'s combine mode, which pushes
/// [PaymentScreen] with `sessionIds` instead. The printed bill groups its
/// lines per ticket (see [ReceiptViewModel.fromSessionBill]'s `tickets`).
class DiningSessionTicketCard extends ConsumerWidget {
  const DiningSessionTicketCard({
    super.key,
    required this.session,
    required this.tickets,
    required this.onOrderTap,
  });

  /// The session to render — must have a non-null [DiningSession.openBill]
  /// in practice (every session returned by `GET .../open` does), but this
  /// widget degrades to an empty/zero bill rather than crashing if it ever
  /// doesn't.
  final DiningSession session;

  /// The full held-ticket list (`heldTicketProvider.tickets`) — used to
  /// look up each order's still-open [HeldOrder] (see [heldOrderForSale])
  /// so tapping it can resume it via the existing single-Sale flow.
  final List<HeldOrder> tickets;

  /// Called with the matching [HeldOrder] when an order chip that's still
  /// open is tapped. Never called for an order with no matching open
  /// ticket (already settled/void) — that chip renders as a plain,
  /// non-interactive row instead.
  final void Function(HeldOrder order) onOrderTap;

  DiningSessionOpenBill get _bill =>
      session.openBill ??
      const DiningSessionOpenBill(
        items: [],
        tickets: [],
        subtotal: 0,
        taxAmount: 0,
        grandTotal: 0,
        paidAmount: 0,
        balanceDue: 0,
      );

  /// Orders in this session with no kitchen ticket yet — see
  /// [DiningSessionOrderSummary.sentToKitchen]. Pressing "Send to Kitchen"
  /// sends exactly these, never the whole session. Excludes rejected
  /// orders — the backend's own `DiningSessionService#billableSales` never
  /// sends a REJECTED order to the kitchen either (see that method), so
  /// counting one here would show a number larger than what actually gets
  /// sent.
  int get _unsentCount => session.orders
      .where((order) => !order.sentToKitchen && !order.isRejected)
      .length;

  String get _tableLabel =>
      session.tableNumber ?? '#${session.tableId ?? session.id}';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final currency = watchCurrency(ref);
    final bill = _bill;
    final tableLabel = _tableLabel;
    final unsentCount = _unsentCount;

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(
          color: PosTheme.accentBlue.withOpacity(0.4),
          width: 1.2,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(PosTheme.spacingMd),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // ── Table / session header ──
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(PosTheme.spacingSm),
                  decoration: BoxDecoration(
                    color: PosTheme.accentBlue.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                  ),
                  child: Icon(
                    Icons.table_restaurant,
                    color: PosTheme.accentBlue,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        context.l10n.heldTicketsSessionTitle(tableLabel),
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 15,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        context.l10n.heldTicketsSessionOrdersCount(
                          session.orders.length.toString(),
                        ),
                        style: TextStyle(
                          fontSize: 12,
                          color: PosTheme.textSecondaryOf(context),
                        ),
                      ),
                      if (bill.customerName != null) ...[
                        const SizedBox(height: 2),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.person_outline,
                              size: 13,
                              color: PosTheme.accentBlue,
                            ),
                            const SizedBox(width: 3),
                            Flexible(
                              child: Text(
                                bill.customerName!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: PosTheme.accentBlue,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                if (session.tableId != null) ...[
                  IconButton(
                    tooltip: context.l10n.heldTicketsSessionNewOrderTooltip,
                    icon: Icon(
                      Icons.add_circle_outline,
                      color: PosTheme.primaryGreen,
                    ),
                    visualDensity: VisualDensity.compact,
                    onPressed: () => _startNewOrder(context, ref),
                  ),
                  const SizedBox(width: PosTheme.spacingXs),
                ],
                _SessionBadge(label: context.l10n.heldTicketsSessionBadge),
              ],
            ),
            const SizedBox(height: 10),

            // ── Individual order chips — "where the combined bill came
            // from" — each tappable to resume it individually when still
            // open. ──
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: session.orders.map((order) {
                final match = heldOrderForSale(tickets, order.saleId);
                final label = '#${order.saleNumber ?? order.saleId}';
                return _OrderChip(
                  label: label,
                  status: order.status,
                  enabled: match != null,
                  unsent: !order.sentToKitchen && !order.isRejected,
                  rejected: order.isRejected,
                  onTap: match == null ? null : () => onOrderTap(match),
                );
              }).toList(),
            ),
            const SizedBox(height: 10),

            // ── Send to Kitchen — only the orders with no kitchen ticket
            // yet (see _unsentCount); never resends the whole session. ──
            if (unsentCount > 0) ...[
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: () => _sendToKitchen(context, ref),
                  style: FilledButton.styleFrom(
                    backgroundColor: PosTheme.accentBlue,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                  ),
                  icon: const Icon(Icons.soup_kitchen_outlined, size: 18),
                  label: Text(
                    '${context.l10n.heldTicketsSendToKitchenButton} ($unsentCount)',
                    style: const TextStyle(fontSize: 13),
                  ),
                ),
              ),
              const SizedBox(height: PosTheme.spacingSm),
            ],

            // ── Combined total ──
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  context.l10n.receiptTotal,
                  style: TextStyle(
                    fontSize: 12,
                    color: PosTheme.textSecondaryOf(context),
                  ),
                ),
                Text(
                  formatAmount(bill.grandTotal, currency),
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
            const SizedBox(height: PosTheme.spacingMd),

            // ── Actions: Pay / Credit / Print Bill — every one settles or
            // previews the WHOLE session, never a single order. ──
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () => _openSessionPayment(context),
                    style: FilledButton.styleFrom(
                      backgroundColor: PosTheme.primaryGreen,
                      padding: const EdgeInsets.symmetric(vertical: 10),
                    ),
                    icon: const Icon(Icons.payments_outlined, size: 18),
                    label: Text(
                      context.l10n.heldTicketsSessionPayButton,
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
                ),
                const SizedBox(width: PosTheme.spacingSm),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _openSessionCredit(context, ref),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: PosTheme.textPrimaryOf(context),
                      side: BorderSide(color: PosTheme.borderColorOf(context)),
                      padding: const EdgeInsets.symmetric(vertical: 10),
                    ),
                    icon: const Icon(Icons.schedule, size: 18),
                    label: Text(
                      context.l10n.heldTicketsSessionCreditButton,
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: PosTheme.spacingSm),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => _openSessionBillPreview(context, ref),
                style: OutlinedButton.styleFrom(
                  foregroundColor: PosTheme.accentBlue,
                  side: const BorderSide(color: PosTheme.accentBlue),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                ),
                icon: const Icon(Icons.print_outlined, size: 18),
                label: Text(
                  context.l10n.heldTicketsPrintBill,
                  style: const TextStyle(fontSize: 13),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Pushes [PaymentScreen] in session mode — settles the WHOLE combined
  /// bill via `POST /api/pos/dining-sessions/{id}/pay` on submit, never the
  /// per-Sale create -> pay -> release-held-ticket flow. `waitingNumber`/
  /// `heldTicketId` are left at their defaults — see
  /// [PaymentScreen.sessionId]'s doc comment for why neither applies to a
  /// session settlement.
  void _openSessionPayment(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PaymentScreen(
          total: _bill.grandTotal,
          tableId: session.tableId,
          sessionId: session.id,
          waitingNumber: 0,
          sessionItems: _bill.items,
          sessionSubtotal: _bill.subtotal,
          // Whichever customer is already on one of this table's orders, if
          // any — PaymentScreen starts with it attached (`_effectiveCustomerId`)
          // so loyalty applies to this bill without staff re-picking them.
          customerId: _bill.customerId,
        ),
      ),
    );
  }

  /// Picks a customer via [CustomerPickerScreen] (pushed in
  /// `forCreditSelection` mode, so it never touches `cartProvider` and pops
  /// straight back with the picked customer id) then pushes [PaymentScreen]
  /// in session mode with that customer attached, so [PaymentScreen]'s own
  /// existing "customer required" credit validation and due-date/notes
  /// dialog are reused unchanged. Does nothing if the picker is cancelled —
  /// credit always needs someone to owe the balance to.
  Future<void> _openSessionCredit(BuildContext context, WidgetRef ref) async {
    final customerId = await Navigator.of(context).push<int>(
      MaterialPageRoute<int>(
        builder: (_) => const CustomerPickerScreen(forCreditSelection: true),
      ),
    );
    if (customerId == null) return;
    if (!context.mounted) return;
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PaymentScreen(
          total: _bill.grandTotal,
          tableId: session.tableId,
          sessionId: session.id,
          customerId: customerId,
          // Who owes the bill was just picked above — not changeable here.
          customerLocked: true,
          waitingNumber: 0,
          sessionItems: _bill.items,
          sessionSubtotal: _bill.subtotal,
        ),
      ),
    );
  }

  /// Starts a brand-new order for this table: attaches [session]'s table to
  /// the cart and leaves every screen/dialog above the register screen so
  /// the cashier lands straight on it, ready to add items. The new order
  /// becomes just another Sale on this same open session once held, so it
  /// shows up as another chip here and is picked up by the existing "Send
  /// to Kitchen" button once held.
  ///
  /// If the cart already has unrelated items (e.g. mid-way through a
  /// walk-in sale), confirms before discarding them — this action can only
  /// start from an empty cart, since it's about to attach a different
  /// table/session to whatever's in it.
  Future<void> _startNewOrder(BuildContext context, WidgetRef ref) async {
    final tableId = session.tableId;
    if (tableId == null) return;

    if (ref.read(cartProvider).items.isNotEmpty) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(
            dialogContext.l10n.heldTicketsSessionNewOrderConfirmTitle,
          ),
          content: Text(
            dialogContext.l10n.heldTicketsSessionNewOrderConfirmBody(
              _tableLabel,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(dialogContext.l10n.commonCancel),
            ),
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: Text(dialogContext.l10n.commonConfirm),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
      if (!context.mounted) return;
      await ref.read(cartProvider.notifier).clear();
    }

    if (!context.mounted) return;
    try {
      final page = await ref
          .read(tableServiceProvider)
          .searchTables(search: session.tableNumber);
      RestaurantTable? table;
      for (final t in page.content) {
        if (t.id == tableId) {
          table = t;
          break;
        }
      }
      if (table == null) {
        throw StateError('Table $tableId not found');
      }
      ref.read(tableSelectionProvider.notifier).select(table);
      ref.read(cartProvider.notifier).setTable(table.id);
      // Carry over whichever customer is already attached to this table's
      // session (from an earlier ticket) — otherwise a second ticket on the
      // same table starts as a walk-in even though the table's bill will
      // ultimately be paid together with the first, under one customer.
      final sessionCustomerId = session.openBill?.customerId;
      if (sessionCustomerId != null) {
        ref.read(cartProvider.notifier).setCustomer(sessionCustomerId);
      }
      if (!context.mounted) return;
      Navigator.of(context).popUntil((route) => route.isFirst);
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            context.l10n.heldTicketsSessionNewOrderFailed(e.toString()),
          ),
        ),
      );
    }
  }

  /// Sends every order in [session] that has no kitchen ticket yet — see
  /// [_unsentCount]. The backend is the source of truth for which orders
  /// qualify; this just triggers it and refreshes [diningSessionsProvider]
  /// afterward so the badge/button disappear once the orders are actually
  /// sent. Safe to press repeatedly: a call with nothing left unsent is a
  /// no-op both here and on the backend.
  Future<void> _sendToKitchen(BuildContext context, WidgetRef ref) async {
    final DiningSessionService service = ref.read(diningSessionServiceProvider);
    try {
      final sentCount = await service.sendToKitchen(session.id);
      await ref.read(diningSessionsProvider.notifier).loadOpenSessions();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            context.l10n.heldTicketsSendToKitchenSuccess(sentCount),
          ),
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  /// Builds the pre-payment "Bill Before Payment" preview straight from
  /// [session]'s own combined `openBill` — every billable item from every
  /// order in the session, never just the first one — and pushes it
  /// through the existing [BillPreviewScreen], same as an individual
  /// ticket's "Print Bill" action. `ticketId: -session.id` is a negative
  /// sentinel so [BillPreviewScreen]'s bill-printed-badge tracking (keyed
  /// by positive Sale ids) can never collide with a real Sale id.
  Future<void> _openSessionBillPreview(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final bill = _bill;
    Map<String, dynamic>? company;
    try {
      company = await ref.read(companyProfileProvider.future);
    } catch (_) {
      // No company profile yet — fromSessionBill falls back to the app
      // name and omits address/phone/website, same as the per-ticket path.
    }
    // Live Settings rate — a session's combined bill has no single finalized
    // Sale to freeze a rate onto (it may span several), so this always shows
    // today's rate, same as the per-ticket bill preview. Falls back to null
    // (omits the riel line) rather than showing a stale/wrong rate if this
    // fetch fails.
    double? exchangeRateKhr;
    try {
      final rates = await ref.read(tenderCurrenciesProvider.future);
      exchangeRateKhr = rates['KHR']?.ratePerUsd;
    } catch (_) {
      // See above.
    }
    if (!context.mounted) return;
    final l10n = AppLocalizations.of(context);
    final now = DateTime.now();
    final tableLabel =
        session.tableNumber ?? '#${session.tableId ?? session.id}';

    final receipt = ReceiptViewModel.fromSessionBill(
      language: ref.read(appLanguageProvider),
      l10n: l10n,
      items: bill.items,
      tickets: bill.tickets,
      total: bill.grandTotal,
      subtotal: bill.subtotal,
      discountAmount: bill.discountAmount,
      taxAmount: bill.taxAmount,
      paidAmount: 0,
      invoiceNumber: 'Session #${session.id}',
      cashierName: ref.read(currentUserProvider)?.fullName ?? '',
      businessName: company?['businessName'] as String?,
      businessAddress: company?['address'] as String?,
      businessPhone: company?['phone'] as String?,
      website: company?['website'] as String?,
      currency: bill.currency ?? readCurrency(ref),
      saleDate: formatReceiptDate(now),
      saleTime: formatReceiptTime(now),
      tableNumber: tableLabel,
      // A table-session bill is always a dine-in order.
      orderMode: OrderMode.dineIn,
      exchangeRateKhr: exchangeRateKhr,
      localKhrUsdRate: ref.read(khrUsdExchangeRateProvider),
      isBill: true,
      isDineIn: true,
      customerName: bill.customerName,
    );

    if (!context.mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            BillPreviewScreen(receipt: receipt, ticketId: -session.id),
      ),
    );
  }
}

class _SessionBadge extends StatelessWidget {
  const _SessionBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: PosTheme.accentBlue.withOpacity(0.12),
        borderRadius: BorderRadius.circular(PosTheme.radiusPill),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.w700,
          color: PosTheme.accentBlue,
          letterSpacing: 0.3,
        ),
      ),
    );
  }
}

/// One order's compact "#101 · HOLD" chip inside a session card. Disabled
/// (no tap target) once the underlying Sale is no longer open — see
/// [DiningSessionTicketCard.onOrderTap]'s doc comment.
class _OrderChip extends StatelessWidget {
  const _OrderChip({
    required this.label,
    required this.status,
    required this.enabled,
    required this.onTap,
    this.unsent = false,
    this.rejected = false,
  });

  final String label;
  final String status;
  final bool enabled;
  final VoidCallback? onTap;

  /// True when this order has no kitchen ticket yet — renders a small
  /// "NEW" badge so the operator can see at a glance which order(s) the
  /// Send to Kitchen button will act on. See
  /// [DiningSessionOrderSummary.sentToKitchen]. Never true together with
  /// [rejected] — a rejected order is excluded from "unsent" (see
  /// [DiningSessionTicketCard._unsentCount]).
  final bool unsent;

  /// True when a cashier declined this customer/waiter-submitted order —
  /// see [DiningSessionOrderSummary.isRejected]. Renders a red "REJECTED"
  /// badge instead of the blue "NEW" one, and tints the whole chip red, so
  /// it's visually distinct from a normal held order even though its
  /// underlying `status` (e.g. HOLD) never changes.
  final bool rejected;

  @override
  Widget build(BuildContext context) {
    final color = rejected
        ? PosTheme.errorRed
        : enabled
        ? PosTheme.primaryGreen
        : PosTheme.textHintOf(context);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(PosTheme.radiusPill),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: color.withOpacity(0.08),
          borderRadius: BorderRadius.circular(PosTheme.radiusPill),
          border: Border.all(color: color.withOpacity(0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '$label · $status',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: color,
              ),
            ),
            if (unsent) ...[
              const SizedBox(width: 5),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                decoration: BoxDecoration(
                  color: PosTheme.accentBlue,
                  borderRadius: BorderRadius.circular(PosTheme.radiusPill),
                ),
                child: Text(
                  context.l10n.heldTicketsUnsentOrderBadge,
                  style: const TextStyle(
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                    letterSpacing: 0.3,
                  ),
                ),
              ),
            ],
            if (rejected) ...[
              const SizedBox(width: 5),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                decoration: BoxDecoration(
                  color: PosTheme.errorRed,
                  borderRadius: BorderRadius.circular(PosTheme.radiusPill),
                ),
                child: Text(
                  context.l10n.heldTicketsRejectedOrderBadge,
                  style: const TextStyle(
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                    letterSpacing: 0.3,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
