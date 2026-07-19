import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/pos_theme.dart';
import '../services/report_service.dart';
import '../models/report_models.dart';

/// Detailed Sales Report — individual sales with items, customers, payments.
class SalesReportScreen extends ConsumerStatefulWidget {
  const SalesReportScreen({super.key});

  @override
  ConsumerState<SalesReportScreen> createState() => _SalesReportScreenState();
}

class _SalesReportScreenState extends ConsumerState<SalesReportScreen> {
  String _from = _fmt(DateTime.now().subtract(const Duration(days: 7)));
  String _to = _fmt(DateTime.now());
  SalesReportResponse? _data;
  bool _loading = false;
  String? _error;

  static String _fmt(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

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
      final data = await svc.salesReport(from: _from, to: _to);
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

  Future<void> _pickRange() async {
    final from = DateTime.tryParse(_from) ?? DateTime.now();
    final to = DateTime.tryParse(_to) ?? DateTime.now();
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
      initialDateRange: DateTimeRange(start: from, end: to),
    );
    if (range != null) {
      setState(() {
        _from = _fmt(range.start);
        _to = _fmt(range.end);
      });
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales Details'),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
              icon: const Icon(Icons.date_range),
              onPressed: _pickRange,
              tooltip: 'Date range'),
          IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: _load,
              tooltip: 'Refresh'),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _errorView()
              : _buildContent(),
    );
  }

  Widget _errorView() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline,
                  size: 48, color: PosTheme.errorRed),
              const SizedBox(height: 12),
              Text(_error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: PosTheme.errorRed)),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );

  Widget _buildContent() {
    final data = _data;
    if (data == null) return const SizedBox();
    final s = data.summary;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ── Summary ──
          if (s != null)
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
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 12),
                    _sRow('Gross Sales', '\$${_fmtNum(s.totalGrossSales)}'),
                    _sRow('Net Sales', '\$${_fmtNum(s.totalNetSales)}',
                        bold: true, color: PosTheme.primaryGreen),
                    _sRow('Discounts', '\$${_fmtNum(s.totalDiscount)}'),
                    _sRow('Tax', '\$${_fmtNum(s.totalTax)}'),
                    const Divider(),
                    _sRow('Sales Count', '${s.totalSalesCount}'),
                    _sRow('Items Sold', '${s.totalItemsSold}'),
                    _sRow('Avg Sale', '\$${_fmtNum(s.averageSaleAmount)}'),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 16),

          // ── Payment breakdown ──
          if (data.paymentBreakdown.isNotEmpty) ...[
            const Text('Payment Methods',
                style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: PosTheme.textPrimary,
                    fontSize: 15)),
            const SizedBox(height: 8),
            ...data.paymentBreakdown.map((p) => Card(
                  margin: const EdgeInsets.only(bottom: 4),
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                    side: const BorderSide(color: PosTheme.dividerColor),
                  ),
                  child: ListTile(
                    dense: true,
                    title: Text(p.method),
                    trailing: Text('\$${_fmtNum(p.total)}',
                        style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${p.count} tx'),
                  ),
                )),
            const SizedBox(height: 16),
          ],

          // ── Individual sales ──
          if (data.sales.isNotEmpty) ...[
            const Text('Transactions',
                style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: PosTheme.textPrimary,
                    fontSize: 15)),
            const SizedBox(height: 8),
            ...data.sales.map((sale) => _saleCard(sale)),
          ] else
            const Center(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Text('No sales for this period',
                    style: TextStyle(color: PosTheme.textHint)),
              ),
            ),
        ],
      ),
    );
  }

  Widget _sRow(String label, String value, {bool bold = false, Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  fontSize: 14,
                  color: bold ? PosTheme.textPrimary : PosTheme.textSecondary)),
          Text(value,
              style: TextStyle(
                  fontSize: 14,
                  fontWeight: bold ? FontWeight.bold : FontWeight.w500,
                  color: color)),
        ],
      ),
    );
  }

  Widget _saleCard(SalesDetail sale) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: const BorderSide(color: PosTheme.dividerColor),
      ),
      child: ExpansionTile(
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 0),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        title: Row(
          children: [
            Expanded(
              child: Text(sale.saleNumber ?? '#${sale.saleId}',
                  style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                      color: PosTheme.textPrimary)),
            ),
            Text('\$${_fmtNum(sale.netAmount)}',
                style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                    color: PosTheme.primaryGreen)),
          ],
        ),
        subtitle: Text(
          '${sale.saleDate ?? ''}  ·  ${sale.cashierName ?? ''}  ·  ${sale.paymentMethod ?? ''}',
          style: const TextStyle(fontSize: 12, color: PosTheme.textHint),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        children: [
          if (sale.customerName != null)
            _detail('Customer', sale.customerName!),
          _detail('Gross', '\$${_fmtNum(sale.grossAmount)}'),
          _detail('Discount', '\$${_fmtNum(sale.discountAmount)}'),
          _detail('Tax', '\$${_fmtNum(sale.taxAmount)}'),
          _detail('Paid', '\$${_fmtNum(sale.paidAmount)}'),
          if (sale.balance > 0)
            _detail('Balance', '\$${_fmtNum(sale.balance)}',
                color: PosTheme.errorRed),
          if (sale.creditSale)
            const _Badge('Credit Sale', PosTheme.warningAmber),
          if (sale.items.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('Items',
                style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
            const SizedBox(height: 4),
            ...sale.items.map((item) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(item.productNameEn,
                            style: const TextStyle(fontSize: 13),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis),
                      ),
                      Text('x${_fmtNum(item.quantity)}',
                          style: const TextStyle(
                              fontSize: 12, color: PosTheme.textHint)),
                      const SizedBox(width: 8),
                      Text('\$${_fmtNum(item.totalPrice)}',
                          style: const TextStyle(
                              fontSize: 13, fontWeight: FontWeight.w600)),
                    ],
                  ),
                )),
          ],
        ],
      ),
    );
  }

  Widget _detail(String label, String value, {Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style:
                  const TextStyle(fontSize: 13, color: PosTheme.textSecondary)),
          Text(value,
              style: TextStyle(
                  fontSize: 13, fontWeight: FontWeight.w500, color: color)),
        ],
      ),
    );
  }

  String _fmtNum(double v) => v.toStringAsFixed(2);
}

class _Badge extends StatelessWidget {
  final String label;
  final Color color;
  const _Badge(this.label, this.color);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(label,
          style: TextStyle(
              fontSize: 11, color: color, fontWeight: FontWeight.w600)),
    );
  }
}
