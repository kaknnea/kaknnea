import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/pos_theme.dart';
import '../services/report_service.dart';
import '../models/report_models.dart';
import '../widgets/report_filter_bar.dart';
import '../widgets/report_pagination_bar.dart';
import '../widgets/report_charts.dart';

/// Sales Summary Report — daily breakdown with filters (like Loyverse).
class SalesSummaryReportScreen extends ConsumerStatefulWidget {
  const SalesSummaryReportScreen({super.key});

  @override
  ConsumerState<SalesSummaryReportScreen> createState() =>
      _SalesSummaryReportScreenState();
}

class _SalesSummaryReportScreenState
    extends ConsumerState<SalesSummaryReportScreen> {
  ReportFilterState _filter = ReportFilterState.initial().copyWith(
    period: ReportPeriod.thisWeek,
    from: DateTime.now().subtract(const Duration(days: 7)),
    to: DateTime.now(),
  );
  int _page = 0;
  static const _pageSize = 20;
  SalesSummaryReportResponse? _data;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final svc = ref.read(reportServiceProvider);
      final data = await svc.salesSummary(
        from: _filter.fromStr,
        to: _filter.toStr,
        fromHour: _filter.fromHour == 0 ? null : _filter.fromHour,
        toHour: _filter.toHour == 23 ? null : _filter.toHour,
        employeeId: _filter.employeeId,
        page: _page,
        size: _pageSize,
      );
      setState(() {
        _data = data;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  void _applyFilter(ReportFilterState filter) {
    setState(() {
      _filter = filter;
      _page = 0;
    });
    _load();
  }

  void _changePage(int page) {
    setState(() => _page = page);
    _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales Summary'),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: _load,
              tooltip: 'Refresh'),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ReportFilterBar(
              value: _filter,
              employees: _data?.cashiers ?? const [],
              onChanged: _applyFilter,
            ),
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null)
              _errorView()
            else
              _buildContent(),
          ],
        ),
      ),
    );
  }

  Widget _errorView() => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: PosTheme.errorRed),
            const SizedBox(height: 12),
            Text(_error!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: PosTheme.errorRed)),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: _load, child: const Text('Retry')),
          ],
        ),
      );

  Widget _buildContent() {
    final data = _data;
    if (data == null) return const SizedBox();
    final totals = data.totals;
    final chartData =
        data.rows.map((r) => (label: r.date, value: r.net)).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ── Totals card ──
        if (totals != null)
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: PosTheme.dividerColor),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                children: [
                  const Text('Summary',
                      style:
                          TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 16),
                  _totRow('Gross Sales', totals.gross),
                  _totRow('Discounts', totals.discount,
                      color: PosTheme.errorRed),
                  _totRow('Tax', totals.tax),
                  const Divider(),
                  _totRow('Net Sales', totals.net,
                      bold: true, color: PosTheme.primaryGreen),
                  const Divider(),
                  _totRow('Transactions', totals.orders.toDouble(),
                      isInt: true),
                  _totRow('Items Sold', totals.quantity.toDouble(),
                      isInt: true),
                  if (totals.orders > 0)
                    _totRow('Avg per Sale', totals.net / totals.orders,
                        prefix: '\$'),
                ],
              ),
            ),
          ),
        const SizedBox(height: 16),

        // ── Net sales trend ──
        if (data.rows.isNotEmpty) ...[
          const Text('Net Sales per Day',
              style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: PosTheme.textPrimary,
                  fontSize: 15)),
          const SizedBox(height: 8),
          ReportLineChart(data: chartData, valuePrefix: '\$'),
          const SizedBox(height: 16),
        ],

        // ── Daily rows table ──
        if (data.rows.isNotEmpty) ...[
          const Text('Daily Breakdown',
              style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: PosTheme.textPrimary,
                  fontSize: 15)),
          const SizedBox(height: 8),
          ...data.rows.map((r) => _rowCard(r)),
          ReportPaginationBar(meta: data.rowsMeta, onPageChange: _changePage),
        ] else
          const Center(
            child: Padding(
              padding: EdgeInsets.all(32),
              child: Text('No data for this period',
                  style: TextStyle(color: PosTheme.textHint)),
            ),
          ),
      ],
    );
  }

  Widget _totRow(String label, double value,
      {bool bold = false,
      bool isInt = false,
      String prefix = '',
      Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  fontSize: 14,
                  color: bold ? PosTheme.textPrimary : PosTheme.textSecondary)),
          Text(
            '$prefix${isInt ? value.toInt().toString() : '\$${_fmtNum(value)}'}',
            style: TextStyle(
                fontSize: 14,
                fontWeight: bold ? FontWeight.bold : FontWeight.w500,
                color: color),
          ),
        ],
      ),
    );
  }

  Widget _rowCard(SalesSummaryRow r) {
    return Card(
      margin: const EdgeInsets.only(bottom: 6),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: const BorderSide(color: PosTheme.dividerColor),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(r.date,
                style: const TextStyle(
                    fontWeight: FontWeight.w600, color: PosTheme.textPrimary)),
            const SizedBox(height: 6),
            Row(
              children: [
                _chip('Orders', '${r.orders}'),
                const SizedBox(width: 8),
                _chip('Gross', '\$${_fmtNum(r.gross)}'),
                const SizedBox(width: 8),
                _chip('Net', '\$${_fmtNum(r.net)}', bold: true),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _chip(String label, String value, {bool bold = false}) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 8),
        decoration: BoxDecoration(
          color: PosTheme.backgroundPage,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Column(
          children: [
            Text(value,
                style: TextStyle(
                    fontSize: 13,
                    fontWeight: bold ? FontWeight.bold : FontWeight.w600)),
            Text(label,
                style: const TextStyle(fontSize: 10, color: PosTheme.textHint)),
          ],
        ),
      ),
    );
  }

  String _fmtNum(double v) => v.toStringAsFixed(2);
}
