import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pos_core_commons/pos_core_commons.dart';

import '../../core/auth/auth_service.dart';
import '../../core/auth/session_provider.dart';
import '../../core/format/currency.dart';
import '../../core/widgets/data_view.dart';
import '../../core/widgets/period_picker.dart';
import '../employees/employee_form_screen.dart' show apiErrorText;
import 'report_api.dart';
import 'report_widgets.dart';

String _when(final DateTime? t) => t == null
    ? '—'
    : '${isoDate(t)} ${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

/// May [u] open the X report of a shift (the server's FOR_SHIFT guard)?
bool canViewXReport(final AdminUser? u) => u?.canAny(const ['SHIFTS_XREPORT_VIEW', 'SHIFTS_REPORTS_VIEW_ALL']) ?? false;
bool canViewZReport(final AdminUser? u) => u?.can('SHIFTS_ZREPORT_VIEW') ?? false;

/// Shift History (SHIFTS_HISTORY_VIEW), ported from the POS's `ShiftHistoryScreen` as a wide table: when each shift opened and closed, the
/// store and register, who ran it, opening / expected / counted cash, the variance and the sales - over the period picked, newest first.
/// A running shift opens its X report, a closed one its Z report (each with its own right). Store: the App Bar (report_api.dart).
class ShiftHistoryScreen extends ConsumerStatefulWidget {
  const ShiftHistoryScreen({super.key});

  @override
  ConsumerState<ShiftHistoryScreen> createState() => _ShiftHistoryScreenState();
}

class _ShiftHistoryScreenState extends ConsumerState<ShiftHistoryScreen> {
  DateSpan _span = PeriodPicker.presets()['week']!;
  String? _status;
  static const List<int> _pageSizes = [25, 50, 100];
  int _rowsPerPage = _pageSizes.first;

  @override
  Widget build(final BuildContext context) {
    final AdminUser? me = ref.watch(currentUserProvider);
    final AsyncValue<List<ShiftRow>> shifts = ref.watch(shiftHistoryProvider);
    final String currency = ref.watch(currencyCodeProvider).valueOrNull ?? 'KHR';
    final filters = <Widget>[
      PeriodPicker(span: _span, onChanged: (s) => setState(() => _span = s)),
      SizedBox(
        width: 220,
        child: DropdownButtonFormField<String>(
          key: const ValueKey('shift-status'),
          initialValue: _status ?? '',
          isExpanded: true,
          decoration: const InputDecoration(isDense: true, border: OutlineInputBorder(), prefixIcon: Icon(Icons.filter_list, size: 18)),
          items: [
            const DropdownMenuItem(value: '', child: Text('Every status')),
            for (final s in ['OPEN', 'PENDING_APPROVAL', 'CLOSED']) DropdownMenuItem(value: s, child: Text(s.replaceAll('_', ' '))),
          ],
          onChanged: (v) => setState(() => _status = (v == null || v.isEmpty) ? null : v),
        ),
      ),
      Chip(key: const ValueKey('report-scope'), avatar: const Icon(Icons.store_outlined, size: 18), label: Text(reportScopeLabel(ref))),
    ];
    final actions = [
      IconButton(key: const ValueKey('report-refresh'), tooltip: 'Refresh', onPressed: () => ref.invalidate(shiftHistoryProvider), icon: const Icon(Icons.refresh)),
    ];
    return shifts.when(
      skipLoadingOnReload: true,
      loading: () => DataView(filters: filters, actions: actions, child: const Center(child: Padding(padding: EdgeInsets.all(48), child: CircularProgressIndicator()))),
      error: (e, _) => DataView(filters: filters, actions: actions,
          child: DataViewMessage(icon: Icons.cloud_off_outlined, title: 'Could not load the shifts', body: apiErrorText(e), onRetry: () => ref.invalidate(shiftHistoryProvider))),
      data: (all) {
        final visible = [
          for (final s in all)
            if ((s.openedAt == null || _span.contains(s.openedAt!)) && (_status == null || s.status == _status)) s,
        ];
        if (visible.isEmpty) {
          return DataView(filters: filters, actions: actions, child: const DataViewMessage(key: ValueKey('shifts-empty'), icon: Icons.schedule, title: 'No shift in this period'));
        }
        return DataView(
          filters: filters,
          actions: actions,
          child: PaginatedDataTable(
            key: const ValueKey('shifts-table'),
            header: Text('${visible.length} shifts', key: const ValueKey('shifts-count')),
            rowsPerPage: visible.length <= _pageSizes.first ? visible.length : _rowsPerPage,
            availableRowsPerPage: _pageSizes,
            onRowsPerPageChanged: visible.length <= _pageSizes.first ? null : (n) => setState(() => _rowsPerPage = n ?? _rowsPerPage),
            showFirstLastButtons: true,
            // the report button first: the table is wide and it must not hide past the right edge
            columns: const [
              DataColumn(label: Text('Report')),
              DataColumn(label: Text('Opened')),
              DataColumn(label: Text('Closed')),
              DataColumn(label: Text('Store')),
              DataColumn(label: Text('Register')),
              DataColumn(label: Text('Opened by')),
              DataColumn(label: Text('Status')),
              DataColumn(label: Text('Opening'), numeric: true),
              DataColumn(label: Text('Expected'), numeric: true),
              DataColumn(label: Text('Counted'), numeric: true),
              DataColumn(label: Text('Variance'), numeric: true),
              DataColumn(label: Text('Sales'), numeric: true),
            ],
            source: _ShiftSource(visible, currency, Theme.of(context).colorScheme, canViewXReport(me), canViewZReport(me),
                (s, kind) => showShiftReportDialog(context, kind, s.id, '${kind.toUpperCase()} report · ${s.register ?? 'shift #${s.id}'}')),
          ),
        );
      },
    );
  }
}

class _ShiftSource extends DataTableSource {
  _ShiftSource(this.rows, this.currency, this.scheme, this.x, this.z, this.open);

  final List<ShiftRow> rows;
  final String currency;
  final ColorScheme scheme;
  final bool x;
  final bool z;
  final void Function(ShiftRow, String) open;

  String _m(final double? v) => v == null ? '—' : formatAmount(v, currency);

  @override
  DataRow? getRow(final int index) {
    if (index >= rows.length) return null;
    final ShiftRow s = rows[index];
    final double v = s.variance ?? 0;
    return DataRow.byIndex(index: index, cells: [
      DataCell(s.isOpen
          ? (x ? TextButton(key: ValueKey('shift-x-${s.id}'), onPressed: () => open(s, 'x'), child: const Text('X report')) : const SizedBox.shrink())
          : (z ? TextButton(key: ValueKey('shift-z-${s.id}'), onPressed: () => open(s, 'z'), child: const Text('Z report')) : const SizedBox.shrink())),
      DataCell(Text(_when(s.openedAt))),
      DataCell(Text(_when(s.closedAt))),
      DataCell(Text(s.storeName ?? '—')),
      DataCell(Text(s.register ?? '—')),
      DataCell(Text(s.openedBy ?? '—')),
      DataCell(Chip(visualDensity: VisualDensity.compact, label: Text(s.status.replaceAll('_', ' '), style: const TextStyle(fontSize: 12)))),
      DataCell(Text(_m(s.openingCash))),
      DataCell(Text(_m(s.expectedCash))),
      DataCell(Text(_m(s.closingCash))),
      DataCell(Text(_m(s.variance), style: TextStyle(color: v < 0 ? scheme.error : (v > 0 ? Colors.orange.shade800 : null)))),
      DataCell(Text('${_m(s.salesTotal)} · ${s.salesCount}')),
    ]);
  }

  @override
  bool get isRowCountApproximate => false;

  @override
  int get rowCount => rows.length;

  @override
  int get selectedRowCount => 0;
}

/// A shift's X or Z report in a wide dialog.
Future<void> showShiftReportDialog(final BuildContext context, final String kind, final int shiftId, final String title) => showDialog<void>(
      context: context,
      builder: (c) => HeaderedAlertDialog(
        key: const ValueKey('shift-report-dialog'),
        title: Text(title),
        content: SizedBox(width: 900, height: 600, child: ShiftReportView(kind: kind, shiftId: shiftId)),
        actions: [TextButton(onPressed: () => Navigator.of(c).pop(), child: const Text('Close'))],
      ),
    );

/// X Report (SHIFTS_XREPORT_VIEW): the running shifts on the left, the chosen one's live X report on the right. The web panel has no register
/// of its own, so the shift is chosen from the list (`GET /api/shifts/{id}/x-report`) - listing the shifts needs SHIFTS_HISTORY_VIEW.
class XReportScreen extends ConsumerStatefulWidget {
  const XReportScreen({super.key});

  @override
  ConsumerState<XReportScreen> createState() => _XReportScreenState();
}

class _XReportScreenState extends ConsumerState<XReportScreen> {
  int? _shift;

  @override
  Widget build(final BuildContext context) {
    if (!(ref.watch(currentUserProvider)?.can('SHIFTS_HISTORY_VIEW') ?? false)) {
      return const DataView(filters: [], child: DataViewMessage(key: ValueKey('x-needs-history'), icon: Icons.lock_outline,
          title: 'Choosing a shift needs the Shift History right', body: 'The web panel has no register: an X report is opened from the list of running shifts.'));
    }
    final AsyncValue<List<ShiftRow>> shifts = ref.watch(shiftHistoryProvider);
    return shifts.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => DataView(filters: const [], child: DataViewMessage(icon: Icons.cloud_off_outlined, title: 'Could not load the shifts', body: apiErrorText(e), onRetry: () => ref.invalidate(shiftHistoryProvider))),
      data: (all) {
        final open = [for (final s in all) if (s.isOpen) s];
        return _MasterDetail(
          listTitle: '${open.length} running shifts · ${reportScopeLabel(ref)}',
          empty: 'No shift is running',
          items: [
            for (final s in open)
              (s.id, '${s.register ?? 'Shift #${s.id}'} · ${s.storeName ?? ''}', 'Opened ${_when(s.openedAt)} by ${s.openedBy ?? '—'}'),
          ],
          selected: _shift,
          onSelect: (id) => setState(() => _shift = id),
          detail: _shift == null || !open.any((s) => s.id == _shift) ? null : ShiftReportView(key: ValueKey('x-$_shift'), kind: 'x', shiftId: _shift!),
          keyPrefix: 'x',
        );
      },
    );
  }
}

/// Z Report (SHIFTS_ZREPORT_VIEW): the finalized shifts of the period on the left (`GET /api/shifts/z-report/history`), the chosen one's
/// stored Z snapshot on the right - never a recalculation.
class ZReportScreen extends ConsumerStatefulWidget {
  const ZReportScreen({super.key});

  @override
  ConsumerState<ZReportScreen> createState() => _ZReportScreenState();
}

class _ZReportScreenState extends ConsumerState<ZReportScreen> {
  DateSpan _span = PeriodPicker.presets()['week']!;
  int? _shift;

  @override
  Widget build(final BuildContext context) {
    final AsyncValue<List<ZListItem>> list = ref.watch(zReportListProvider);
    final String currency = ref.watch(currencyCodeProvider).valueOrNull ?? 'KHR';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
        child: Wrap(spacing: 12, runSpacing: 12, crossAxisAlignment: WrapCrossAlignment.center, children: [
          PeriodPicker(span: _span, onChanged: (s) => setState(() => _span = s)),
          Chip(key: const ValueKey('report-scope'), avatar: const Icon(Icons.store_outlined, size: 18), label: Text(reportScopeLabel(ref))),
        ]),
      ),
      Expanded(
        child: list.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => DataView(filters: const [], child: DataViewMessage(icon: Icons.cloud_off_outlined, title: 'Could not load the Z reports', body: apiErrorText(e), onRetry: () => ref.invalidate(zReportListProvider))),
          data: (all) {
            final shown = [for (final z in all) if (z.finalizedAt == null || _span.contains(z.finalizedAt!)) z];
            return _MasterDetail(
              listTitle: '${shown.length} Z reports',
              empty: 'No shift was closed in this period',
              items: [
                for (final z in shown)
                  (z.shiftId, '${z.number ?? 'Z #${z.shiftId}'} · ${z.register ?? ''}',
                      '${z.storeName ?? ''} · ${_when(z.finalizedAt)} · counted ${z.closingCash == null ? '—' : formatAmount(z.closingCash!, currency)}'),
              ],
              selected: _shift,
              onSelect: (id) => setState(() => _shift = id),
              detail: _shift == null || !shown.any((z) => z.shiftId == _shift) ? null : ShiftReportView(key: ValueKey('z-$_shift'), kind: 'z', shiftId: _shift!),
              keyPrefix: 'z',
            );
          },
        ),
      ),
    ]);
  }
}

class _MasterDetail extends StatelessWidget {
  const _MasterDetail({required this.listTitle, required this.empty, required this.items, required this.selected, required this.onSelect, required this.detail, required this.keyPrefix});

  final String listTitle;
  final String empty;

  /// (id, title, subtitle).
  final List<(int, String, String)> items;
  final int? selected;
  final ValueChanged<int> onSelect;
  final Widget? detail;
  final String keyPrefix;

  @override
  Widget build(final BuildContext context) => Padding(
        padding: const EdgeInsets.all(20),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(
            width: 380,
            child: Card(
              margin: EdgeInsets.zero,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Padding(padding: const EdgeInsets.all(16), child: Text(listTitle, key: ValueKey('$keyPrefix-list-title'), style: Theme.of(context).textTheme.titleMedium)),
                const Divider(height: 1),
                if (items.isEmpty)
                  ReportEmpty(empty)
                else
                  Flexible(
                    child: ListView(shrinkWrap: true, children: [
                      for (final (id, title, sub) in items)
                        ListTile(
                          key: ValueKey('$keyPrefix-item-$id'),
                          selected: id == selected,
                          title: Text(title),
                          subtitle: Text(sub),
                          onTap: () => onSelect(id),
                        ),
                    ]),
                  ),
              ]),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: detail ??
                Card(margin: EdgeInsets.zero, child: ReportEmpty(items.isEmpty ? empty : 'Choose a shift on the left to see its report')),
          ),
        ]),
      );
}

/// A shift's X (running) or Z (stored) report, section by section: the shift, sales, payments, refunds, credit repayments and the cash
/// drawer, each a two-column list of its figures (payment methods as their own lines).
class ShiftReportView extends ConsumerWidget {
  const ShiftReportView({super.key, required this.kind, required this.shiftId});

  /// 'x' or 'z'.
  final String kind;
  final int shiftId;

  static const Map<String, String> _titles = {
    'sales': 'Sales',
    'payments': 'Payments',
    'refunds': 'Refunds',
    'repayments': 'Credit repayments',
    'cashDrawer': 'Cash drawer',
  };

  static String _label(final String field) =>
      field.replaceAllMapped(RegExp('([A-Z])'), (m) => ' ${m[1]!.toLowerCase()}').replaceFirstMapped(RegExp('^.'), (m) => m[0]!.toUpperCase());

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final AsyncValue<ShiftReport> report = ref.watch(shiftReportProvider((kind, shiftId)));
    final String currency = ref.watch(currencyCodeProvider).valueOrNull ?? 'KHR';
    String fmt(final String field, final Object? v) {
      if (v == null) return '—';
      if (v is num) return field.toLowerCase().endsWith('count') ? '$v' : formatAmount(v.toDouble(), currency);
      return '$v';
    }

    return report.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Card(margin: EdgeInsets.zero, child: DataViewMessage(icon: Icons.cloud_off_outlined, title: 'Could not load the ${kind.toUpperCase()} report', body: apiErrorText(e))),
      data: (r) {
        final Map<String, dynamic> shift = r.shift;
        return SingleChildScrollView(
          key: ValueKey('shift-report-$kind-$shiftId'),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Card(
              margin: EdgeInsets.zero,
              child: ListTile(
                leading: Icon(kind == 'x' ? Icons.receipt_long_rounded : Icons.lock_clock_rounded),
                title: Text('${kind.toUpperCase()} report${r.number == null ? '' : ' ${r.number}'} · ${shift['registerName'] ?? shift['registerCode'] ?? ''}'),
                subtitle: Text('${shift['storeName'] ?? ''} · opened ${shift['openedAt'] ?? '—'} by ${shift['openedBy'] ?? '—'}'
                    '${shift['closedAt'] == null ? '' : ' · closed ${shift['closedAt']}'}'),
              ),
            ),
            const SizedBox(height: 12),
            Wrap(spacing: 12, runSpacing: 12, children: [
              for (final MapEntry(key: name, value: section) in r.sections.entries)
                if (section.isNotEmpty)
                  SizedBox(
                    width: 420,
                    child: Card(
                      key: ValueKey('section-$name'),
                      margin: EdgeInsets.zero,
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                          Text(_titles[name] ?? name, style: Theme.of(context).textTheme.titleMedium),
                          const SizedBox(height: 8),
                          for (final MapEntry(key: field, value: v) in section.entries)
                            if (v is List)
                              // the payment methods of the section, one line each
                              for (final m in v.whereType<Map>())
                                _line('  ${'${m['method'] ?? ''}'.replaceAll('_', ' ')} (${m['count'] ?? 0})', formatAmount((m['total'] as num?)?.toDouble() ?? 0, currency))
                            else
                              _line(_label(field), fmt(field, v), id: '$kind-$name-$field'),
                        ]),
                      ),
                    ),
                  ),
            ]),
          ]),
        );
      },
    );
  }

  static Widget _line(final String label, final String v, {String? id}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(children: [Expanded(child: Text(label)), Text(v, key: id == null ? null : ValueKey(id))]),
      );
}
