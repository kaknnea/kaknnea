import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/waiter_theme.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/utils/bilingual.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/waiter_ticket.dart';
import '../providers/waiter_tickets_provider.dart';

/// The waiter's order-ticket list — every open order, across the full
/// submitted -> accepted -> waiting -> cooking -> finished ->
/// customer-received pipeline (see `WaiterTicket`'s doc comment), grouped
/// by a status filter row. The backend (`WaiterTicketService.listTickets`,
/// itself reading `Sale.acceptanceStatus` and `KitchenTicket.status`) is
/// the sole source of truth — this screen never invents or infers a
/// status client-side, and every status transition it can trigger
/// (currently just "Customer Received") goes through the same backend
/// endpoint the Kitchen Display / POS use for their own transitions,
/// never a local-only state change.
class OrderTicketListScreen extends ConsumerWidget {
  const OrderTicketListScreen({super.key, this.openStatusFilter = false});

  /// Purely cosmetic (a different AppBar title for the "Orders by Status"
  /// home tile vs. "Order Tickets") — both land on the exact same screen
  /// and data, since they're the same feature entered two ways.
  final bool openStatusFilter;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final ticketsState = ref.watch(waiterTicketsProvider);
    final selectedStatus = ref.watch(selectedTicketStatusProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(
          openStatusFilter ? l10n.homeOrdersByStatus : l10n.ticketListTitle,
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: l10n.commonRetry,
            onPressed: () => ref.read(waiterTicketsProvider.notifier).load(),
          ),
        ],
      ),
      body: Column(
        children: [
          _StatusFilterBar(selected: selectedStatus),
          Expanded(
            child: ticketsState.when(
              data: (final tickets) {
                final filtered = selectedStatus == null
                    ? tickets
                    : tickets
                          .where((final t) => t.status == selectedStatus)
                          .toList();
                if (filtered.isEmpty) {
                  return Center(child: Text(l10n.ticketListEmpty));
                }
                return RefreshIndicator(
                  onRefresh: () =>
                      ref.read(waiterTicketsProvider.notifier).load(),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(WaiterTheme.spacingLg),
                    itemCount: filtered.length,
                    separatorBuilder: (final _, final _) =>
                        const SizedBox(height: WaiterTheme.spacingSm),
                    itemBuilder: (final context, final index) =>
                        _TicketCard(ticket: filtered[index]),
                  ),
                );
              },
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (final error, final _) => Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('$error'),
                    const SizedBox(height: WaiterTheme.spacingSm),
                    OutlinedButton(
                      onPressed: () =>
                          ref.read(waiterTicketsProvider.notifier).load(),
                      child: Text(l10n.commonRetry),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

String _statusLabel(
  final AppLocalizations l10n,
  final WaiterTicketStatus status,
) {
  switch (status) {
    case WaiterTicketStatus.submitted:
      return l10n.statusSubmitted;
    case WaiterTicketStatus.accepted:
      return l10n.statusAccepted;
    case WaiterTicketStatus.waiting:
      return l10n.statusWaiting;
    case WaiterTicketStatus.cooking:
      return l10n.statusCooking;
    case WaiterTicketStatus.finished:
      return l10n.statusFinished;
    case WaiterTicketStatus.customerReceived:
      return l10n.statusCustomerReceived;
    case WaiterTicketStatus.unknown:
      return l10n.statusUnknown;
  }
}

Color _statusColor(final WaiterTicketStatus status) {
  switch (status) {
    case WaiterTicketStatus.submitted:
      return WaiterTheme.statusSubmitted;
    case WaiterTicketStatus.accepted:
      return WaiterTheme.statusAccepted;
    case WaiterTicketStatus.waiting:
      return WaiterTheme.statusWaiting;
    case WaiterTicketStatus.cooking:
      return WaiterTheme.statusCooking;
    case WaiterTicketStatus.finished:
      return WaiterTheme.statusFinished;
    case WaiterTicketStatus.customerReceived:
      return WaiterTheme.statusCustomerReceived;
    case WaiterTicketStatus.unknown:
      return WaiterTheme.textHint;
  }
}

class _StatusFilterBar extends ConsumerWidget {
  const _StatusFilterBar({required this.selected});

  final WaiterTicketStatus? selected;

  static const _filters = [
    null,
    WaiterTicketStatus.submitted,
    WaiterTicketStatus.accepted,
    WaiterTicketStatus.waiting,
    WaiterTicketStatus.cooking,
    WaiterTicketStatus.finished,
    WaiterTicketStatus.customerReceived,
  ];

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    return SizedBox(
      height: 56,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(
          horizontal: WaiterTheme.spacingLg,
          vertical: WaiterTheme.spacingSm,
        ),
        itemCount: _filters.length,
        separatorBuilder: (final _, final _) =>
            const SizedBox(width: WaiterTheme.spacingSm),
        itemBuilder: (final context, final index) {
          final status = _filters[index];
          final label = status == null
              ? l10n.ticketFilterAll
              : _statusLabel(l10n, status);
          final isSelected = selected == status;
          return ChoiceChip(
            label: Text(label),
            // Explicit dark label color regardless of selection — the
            // default Material ChoiceChip theme renders a selected chip's
            // label in a light color that's hard to read against the pale
            // selectedColor backgrounds used here.
            labelStyle: TextStyle(
              color: WaiterTheme.textPrimary,
              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            ),
            selected: isSelected,
            selectedColor: status == null
                ? WaiterTheme.primaryGreenLight
                : _statusColor(status).withValues(alpha: 0.25),
            onSelected: (final _) =>
                ref.read(selectedTicketStatusProvider.notifier).state = status,
          );
        },
      ),
    );
  }
}

class _TicketCard extends ConsumerWidget {
  const _TicketCard({required this.ticket});

  final WaiterTicket ticket;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final language = ref.watch(appLanguageProvider);
    final color = _statusColor(ticket.status);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(WaiterTheme.spacingLg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    l10n.ticketOrderNumber(ticket.saleNumber),
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: WaiterTheme.fontSizeMd,
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: WaiterTheme.spacingSm,
                    vertical: WaiterTheme.spacingXs,
                  ),
                  decoration: BoxDecoration(
                    color: color.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(WaiterTheme.radiusPill),
                    border: Border.all(color: color),
                  ),
                  child: Text(
                    _statusLabel(l10n, ticket.status),
                    style: TextStyle(
                      color: color,
                      fontWeight: FontWeight.w600,
                      fontSize: WaiterTheme.fontSizeXs,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: WaiterTheme.spacingXs),
            Text(
              ticket.tableNumber != null
                  ? l10n.ticketTable(ticket.tableNumber!)
                  : l10n.ticketNoTable,
              style: const TextStyle(
                color: WaiterTheme.textSecondary,
                fontSize: WaiterTheme.fontSizeSm,
              ),
            ),
            if (ticket.time != null) ...[
              const SizedBox(height: WaiterTheme.spacingXs),
              Text(
                _formatTime(ticket.time!),
                style: const TextStyle(
                  color: WaiterTheme.textHint,
                  fontSize: WaiterTheme.fontSizeXs,
                ),
              ),
            ],
            const Divider(height: WaiterTheme.spacingLg),
            for (final line in ticket.lines)
              Padding(
                padding: const EdgeInsets.only(bottom: WaiterTheme.spacingXs),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.ticketQuantityShort(_formatQty(line.quantity)),
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(width: WaiterTheme.spacingSm),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(line.localizedName(language)),
                          if (line.modifierSummary != null &&
                              line.modifierSummary!.isNotEmpty)
                            Text(
                              line.modifierSummary!,
                              style: const TextStyle(
                                fontSize: WaiterTheme.fontSizeXs,
                                color: WaiterTheme.textSecondary,
                              ),
                            ),
                          if (line.note != null && line.note!.isNotEmpty)
                            Text(
                              '${l10n.commonNote}: ${line.note}',
                              style: const TextStyle(
                                fontSize: WaiterTheme.fontSizeXs,
                                fontStyle: FontStyle.italic,
                                color: WaiterTheme.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            if (ticket.status == WaiterTicketStatus.finished &&
                ticket.kitchenTicketId != null) ...[
              const SizedBox(height: WaiterTheme.spacingSm),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  icon: const Icon(Icons.delivery_dining),
                  label: Text(l10n.customerReceivedButton),
                  style: FilledButton.styleFrom(
                    backgroundColor: WaiterTheme.statusCustomerReceived,
                  ),
                  onPressed: () async {
                    final messenger = ScaffoldMessenger.of(context);
                    try {
                      await ref
                          .read(waiterTicketsProvider.notifier)
                          .markCustomerReceived(ticket.kitchenTicketId!);
                      messenger.showSnackBar(
                        SnackBar(content: Text(l10n.customerReceivedConfirmed)),
                      );
                    } catch (error) {
                      messenger.showSnackBar(SnackBar(content: Text('$error')));
                    }
                  },
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  String _formatQty(final double qty) =>
      qty == qty.roundToDouble() ? qty.toInt().toString() : qty.toString();

  String _formatTime(final String iso) {
    final parsed = DateTime.tryParse(iso);
    if (parsed == null) return iso;
    final local = parsed.toLocal();
    String two(final int v) => v.toString().padLeft(2, '0');
    return '${two(local.hour)}:${two(local.minute)}';
  }
}
