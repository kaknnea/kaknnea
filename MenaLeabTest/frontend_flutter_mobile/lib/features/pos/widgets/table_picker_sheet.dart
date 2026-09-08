import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/grid_tile_skeleton.dart';
import '../models/dining_session_models.dart';
import '../models/reservation_models.dart';
import '../models/table_models.dart';
import '../providers/cart_provider.dart';
import '../providers/held_ticket_provider.dart';
import '../providers/reservation_provider.dart';
import '../providers/table_provider.dart';
import '../providers/table_selection_provider.dart';
import '../services/dining_session_service.dart';
import 'dining_session_ticket_card.dart';
import 'table_tile.dart';

/// Occupied-table tap from the sheet: looks up the table's active dining
/// session and shows it in a NESTED bottom sheet ([DiningSessionTicketCard])
/// instead of just the plain "in use" SnackBar. Resuming an order pops
/// BOTH sheets (this one and the table picker itself) — same as selecting
/// an available table does — so the cart underneath shows the resumed
/// order right away. Top-level (not a method) since this file has no
/// class/State to attach it to — `showTablePickerSheet` is a plain
/// function building an inline `Consumer`.
Future<void> _showActiveTicket(
  BuildContext context,
  WidgetRef ref,
  RestaurantTable table,
) async {
  final l10n = context.l10n;
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => const Center(child: CircularProgressIndicator()),
  );

  DiningSession? session;
  try {
    session = await ref.read(diningSessionServiceProvider).getActive(table.id);
  } catch (_) {
    session = null;
  }
  if (!context.mounted) return;
  Navigator.of(context).pop(); // close the loading spinner

  if (session == null) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(l10n.tableSelectorInUse(table.displayText)),
        backgroundColor: PosTheme.errorRed,
      ),
    );
    return;
  }

  await ref.read(heldTicketProvider.notifier).loadHeldTickets();
  if (!context.mounted) return;
  final tickets = ref.read(heldTicketProvider).tickets;
  final activeSession = session;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => Padding(
      padding: EdgeInsets.only(
        left: PosTheme.spacingLg,
        right: PosTheme.spacingLg,
        top: PosTheme.spacingLg,
        bottom: MediaQuery.of(sheetContext).viewInsets.bottom +
            PosTheme.spacingLg,
      ),
      child: SingleChildScrollView(
        child: DiningSessionTicketCard(
          session: activeSession,
          tickets: tickets,
          onOrderTap: (order) {
            ref.read(heldTicketProvider.notifier).restoreTicket(order);
            Navigator.of(sheetContext).pop(); // close the session sheet
            Navigator.of(context).pop(); // close the table picker sheet
          },
        ),
      ),
    ),
  );
}

/// Genuinely new — reached from the cart header's table chip (see
/// `cart_header.dart`), not from `[OLD/SOURCE]`. `table_picker_screen.dart`
/// (the Tables bottom-nav tab) can't be reused directly here: it's a
/// permanent tab body that switches `shellTabIndexProvider` on selection
/// instead of popping (see that file's Day 9 doc comment) — pushing it as
/// a route from the cart and having it "select by switching tabs
/// underneath" would be confusing. This is a lightweight bottom sheet with
/// the SAME dual-write on selection (`tableSelectionProvider.notifier
/// .select` + `cartProvider.notifier.setTable`/`clearTable`), reusing the
/// same `tableProvider` data and the shared `TableTile` card, but it just
/// pops itself when done.
Future<void> showTablePickerSheet(BuildContext context, WidgetRef ref) {
  Future.microtask(() => ref.read(tableProvider.notifier).search());
  Future.microtask(() => ref.read(reservationProvider.notifier).load(scope: 'today'));

  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      return DraggableScrollableSheet(
        initialChildSize: 0.75,
        minChildSize: 0.4,
        maxChildSize: 0.92,
        expand: false,
        builder: (context, scrollController) {
          return Consumer(
            builder: (context, ref, _) {
              final state = ref.watch(tableProvider);
              final reservations = ref.watch(reservationProvider).reservations;
              return Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      PosTheme.spacingLg,
                      PosTheme.spacingMd,
                      PosTheme.spacingSm,
                      PosTheme.spacingSm,
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            l10n.tableSelectorTitle,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 17,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: () {
                            ref.read(tableSelectionProvider.notifier).select(null);
                            ref.read(cartProvider.notifier).clearTable();
                            Navigator.of(context).pop();
                          },
                          child: Text(l10n.tableSelectorNoTable),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1),
                  Expanded(
                    child: state.when(
                      loading: () => const GridTileSkeleton(),
                      error: (e, _) => Center(
                        child: Text(
                          '${l10n.commonError}: $e',
                          style: TextStyle(color: PosTheme.errorRed),
                        ),
                      ),
                      data: (page) {
                        if (page.content.isEmpty) {
                          return Center(child: Text(l10n.tableSelectorEmpty));
                        }
                        return GridView.builder(
                          controller: scrollController,
                          padding: const EdgeInsets.all(PosTheme.spacingMd),
                          gridDelegate:
                              const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 3,
                            mainAxisSpacing: PosTheme.spacingSm,
                            crossAxisSpacing: PosTheme.spacingSm,
                            childAspectRatio: 0.95,
                          ),
                          itemCount: page.content.length,
                          itemBuilder: (context, i) {
                            final table = page.content[i];
                            return TableTile(
                              table: table,
                              dense: true,
                              reservation: findActiveReservationForTable(reservations, table.id),
                              onTap: () {
                                ref
                                    .read(tableSelectionProvider.notifier)
                                    .select(table);
                                ref
                                    .read(cartProvider.notifier)
                                    .setTable(table.id);
                                Navigator.of(context).pop();
                              },
                              onOccupiedTap: (t) =>
                                  _showActiveTicket(context, ref, t),
                            );
                          },
                        );
                      },
                    ),
                  ),
                ],
              );
            },
          );
        },
      );
    },
  );
}
