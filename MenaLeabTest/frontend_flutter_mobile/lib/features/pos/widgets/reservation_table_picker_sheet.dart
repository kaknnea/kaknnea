import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/utils/l10n_extensions.dart';
import '../../../core/widgets/grid_tile_skeleton.dart';
import '../models/reservation_models.dart';
import '../models/table_models.dart';
import '../providers/reservation_provider.dart';
import '../providers/table_provider.dart';
import 'table_reservation_badge.dart';

/// Table picker for `CreateReservationScreen` — same "dialog" idiom as
/// `table_picker_sheet.dart` (the cart's table picker, a modal bottom
/// sheet), but deliberately NOT a reuse: that sheet blocks tapping any
/// table whose *current* `status` isn't AVAILABLE (it's for seating
/// someone right now) and writes straight into
/// `tableSelectionProvider`/`cartProvider`. Neither makes sense for
/// booking a table for a *future* date/time — a table OCCUPIED right now
/// may be free again well before a 7pm reservation, and this form has no
/// cart to write into. Every table stays tappable; the only per-table
/// signal shown is today's [TableReservationBadge] (informational only —
/// the backend still runs the authoritative conflict check on submit).
/// Adds section-filter chips, which the cart's sheet doesn't have.
Future<RestaurantTable?> showReservationTablePickerSheet(BuildContext context, WidgetRef ref) {
  Future.microtask(() => ref.read(tableProvider.notifier).search(isActive: true, size: 1000));
  Future.microtask(() => ref.read(reservationProvider.notifier).load(scope: 'today'));

  return showModalBottomSheet<RestaurantTable>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      return DraggableScrollableSheet(
        initialChildSize: 0.8,
        minChildSize: 0.4,
        maxChildSize: 0.95,
        expand: false,
        builder: (context, scrollController) {
          return Consumer(
            builder: (context, ref, _) {
              final state = ref.watch(tableProvider);
              final reservations = ref.watch(reservationProvider).reservations;
              return _ReservationTablePickerBody(
                l10n: l10n,
                state: state,
                reservations: reservations,
                scrollController: scrollController,
              );
            },
          );
        },
      );
    },
  );
}

class _ReservationTablePickerBody extends StatefulWidget {
  const _ReservationTablePickerBody({
    required this.l10n,
    required this.state,
    required this.reservations,
    required this.scrollController,
  });

  final dynamic l10n;
  final AsyncValue<TablePage> state;
  final List<Reservation> reservations;
  final ScrollController scrollController;

  @override
  State<_ReservationTablePickerBody> createState() => _ReservationTablePickerBodyState();
}

class _ReservationTablePickerBodyState extends State<_ReservationTablePickerBody> {
  String? _sectionFilter;

  List<String> _sections(List<RestaurantTable> tables) {
    final set = <String>{};
    for (final table in tables) {
      final section = table.section?.trim();
      if (section != null && section.isNotEmpty) set.add(section);
    }
    final list = set.toList()..sort();
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = widget.l10n;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            PosTheme.spacingLg,
            PosTheme.spacingMd,
            PosTheme.spacingSm,
            PosTheme.spacingSm,
          ),
          child: Text(
            l10n.reservationTable,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17),
          ),
        ),
        widget.state.when(
          loading: () => const SizedBox.shrink(),
          error: (e, _) => const SizedBox.shrink(),
          data: (page) {
            final sections = _sections(page.content);
            if (sections.isEmpty) return const SizedBox.shrink();
            final chips = <String?>[null, ...sections];
            return SizedBox(
              height: 36,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: PosTheme.spacingLg),
                children: chips.map((section) {
                  final selected = _sectionFilter == section;
                  return Padding(
                    padding: const EdgeInsets.only(right: PosTheme.spacingSm),
                    child: FilterChip(
                      label: Text(
                        section ?? l10n.commonAll,
                        style: TextStyle(fontSize: 12, color: selected ? Colors.white : Colors.black),
                      ),
                      selected: selected,
                      onSelected: (_) => setState(() => _sectionFilter = section),
                      selectedColor: PosTheme.primaryGreen,
                      checkmarkColor: Colors.white,
                      visualDensity: VisualDensity.compact,
                    ),
                  );
                }).toList(),
              ),
            );
          },
        ),
        const Divider(height: 1),
        Expanded(
          child: widget.state.when(
            loading: () => const GridTileSkeleton(),
            error: (e, _) => Center(
              child: Text('${l10n.commonError}: $e', style: TextStyle(color: PosTheme.errorRed)),
            ),
            data: (page) {
              final visible = _sectionFilter == null
                  ? page.content
                  : page.content.where((t) => t.section == _sectionFilter).toList();
              if (visible.isEmpty) {
                return Center(child: Text(l10n.tableSelectorEmpty));
              }
              return GridView.builder(
                controller: widget.scrollController,
                padding: const EdgeInsets.all(PosTheme.spacingMd),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 3,
                  mainAxisSpacing: PosTheme.spacingSm,
                  crossAxisSpacing: PosTheme.spacingSm,
                  childAspectRatio: 0.85,
                ),
                itemCount: visible.length,
                itemBuilder: (context, i) {
                  final table = visible[i];
                  return _PickableTableTile(
                    table: table,
                    reservation: findActiveReservationForTable(widget.reservations, table.id),
                    onTap: () => Navigator.of(context).pop(table),
                  );
                },
              );
            },
          ),
        ),
      ],
    );
  }
}

/// A table tile always tappable regardless of live status — see the class
/// doc on `showReservationTablePickerSheet` for why this can't reuse
/// `TableTile`.
class _PickableTableTile extends StatelessWidget {
  const _PickableTableTile({required this.table, required this.onTap, this.reservation});

  final RestaurantTable table;
  final VoidCallback onTap;
  final Reservation? reservation;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: PosTheme.backgroundCardOf(context),
      borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(PosTheme.spacingSm),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
            border: Border.all(color: PosTheme.borderColorOf(context)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.table_restaurant_rounded, color: PosTheme.primaryGreen, size: 20),
              const SizedBox(height: 6),
              Text(
                table.displayText,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                  color: PosTheme.textPrimaryOf(context),
                ),
              ),
              const SizedBox(height: 2),
              Row(
                children: [
                  Icon(Icons.people_outline, size: 12, color: PosTheme.textHintOf(context)),
                  const SizedBox(width: 2),
                  Text(
                    '${table.capacity}',
                    style: TextStyle(fontSize: 11, color: PosTheme.textHintOf(context)),
                  ),
                ],
              ),
              if (reservation != null) ...[
                const SizedBox(height: 4),
                TableReservationBadge(reservation: reservation!, dense: true),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
