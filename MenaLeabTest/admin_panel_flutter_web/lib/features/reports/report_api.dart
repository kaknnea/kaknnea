// The detailed reports and shift reports: the endpoints the POS's report screens use, ported for the web panel.
//
//   GET /api/reports/sales-summary?from=&to=&storeId=&page=&size=      one row per day + totals (REPORTS_SALES_VIEW)
//   GET /api/reports/sales?from=&to=&storeId=&page=&size=              every sale, a server-side PAGE + the period's summary (REPORTS_SALES_VIEW)
//   GET /api/reports/profit-loss?from=&to=&storeId=&includeDailyPurchases=   the P&L statement (REPORTS_PROFIT_VIEW)
//   GET /api/shifts/history?storeId=                                   every shift (SHIFTS_HISTORY_VIEW)
//   GET /api/shifts/{id}/x-report                                      a shift's running X report (SHIFTS_XREPORT_VIEW or SHIFTS_REPORTS_VIEW_ALL);
//                                                                      the web has no register, so /x-report/current never applies here
//   GET /api/shifts/z-report/history?storeId=&limit=, /{id}/z-report   the finalized shifts and their stored Z snapshot (SHIFTS_ZREPORT_VIEW)
//
// Store: every read sends storeQueryProvider (the App Bar's store; nothing on "All stores" - an all-stores caller then gets every store;
// nothing for a branch manager - the server answers with theirs). The reports' store scope on the server decides again.
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/session_provider.dart';
import '../../core/stores/store_scope.dart';
import '../../core/widgets/period_picker.dart';

double _d(final Object? v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}') ?? 0;
double? _dn(final Object? v) => v == null ? null : _d(v);
int? _i(final Object? v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');
DateTime? _t(final Object? v) => v == null ? null : DateTime.tryParse('$v')?.toLocal();
Map<String, dynamic> _m(final Object? v) => v is Map<String, dynamic> ? v : const {};
List<Map<String, dynamic>> _l(final Object? v) => v is List ? v.whereType<Map<String, dynamic>>().toList() : const [];

// ── Sales summary ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class SalesDay {
  const SalesDay({required this.date, this.orders = 0, this.quantity = 0, this.gross = 0, this.discount = 0, this.tax = 0, this.net = 0});

  factory SalesDay.fromJson(final Map<String, dynamic> j) => SalesDay(
        date: '${j['date'] ?? ''}',
        orders: _i(j['orders']) ?? 0,
        quantity: _d(j['quantity']),
        gross: _d(j['gross']),
        discount: _d(j['discount']),
        tax: _d(j['tax']),
        net: _d(j['net']),
      );

  final String date;
  final int orders;
  final double quantity;
  final double gross;
  final double discount;
  final double tax;
  final double net;
}

class SalesSummary {
  const SalesSummary({required this.totals, this.days = const []});

  /// The period's totals (its [SalesDay.date] is empty).
  final SalesDay totals;
  final List<SalesDay> days;
}

final salesSummaryProvider = FutureProvider.autoDispose.family<SalesSummary, DateSpan>((ref, span) async {
  final Map<String, dynamic> store = ref.watch(storeQueryProvider);
  final response = await ref.watch(authServiceProvider).client.get<Map<String, dynamic>>('/api/reports/sales-summary',
      // one page holds a year of days
      queryParameters: {...span.query, ...store, 'page': 0, 'size': 400});
  final Map<String, dynamic> j = response.data ?? const {};
  return SalesSummary(
    totals: SalesDay.fromJson({'date': '', ..._m(j['totals'])}),
    days: [for (final r in _l(_m(j['rows'])['content'])) SalesDay.fromJson(r)],
  );
});

// ── Detailed sales ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class SaleRow {
  const SaleRow({
    required this.id,
    this.number,
    this.date = '',
    this.customer,
    this.cashier,
    this.payment,
    this.gross = 0,
    this.discount = 0,
    this.tax = 0,
    this.net = 0,
    this.paid = 0,
    this.balance = 0,
    this.status = '',
    this.items = 0,
  });

  factory SaleRow.fromJson(final Map<String, dynamic> j) => SaleRow(
        id: _i(j['saleId']) ?? 0,
        number: (j['billNumber'] ?? j['saleNumber']) as String?,
        date: '${j['saleDate'] ?? ''}',
        customer: j['customerName'] as String?,
        cashier: j['cashierName'] as String?,
        payment: j['paymentMethod'] as String?,
        gross: _d(j['grossAmount']),
        discount: _d(j['discountAmount']),
        tax: _d(j['taxAmount']),
        net: _d(j['netAmount']),
        paid: _d(j['paidAmount']),
        balance: _d(j['balance']),
        status: '${j['status'] ?? ''}',
        items: _l(j['items']).length,
      );

  final int id;
  final String? number;
  final String date;
  final String? customer;
  final String? cashier;
  final String? payment;
  final double gross;
  final double discount;
  final double tax;
  final double net;
  final double paid;
  final double balance;
  final String status;
  final int items;
}

class SalesPage {
  const SalesPage({this.rows = const [], this.total = 0, this.count = 0, this.netSales = 0, this.grossSales = 0, this.average = 0});

  final List<SaleRow> rows;

  /// Every sale of the period (all pages).
  final int total;
  final int count;
  final double netSales;
  final double grossSales;
  final double average;
}

/// One page of the period's sales: `(period, page)`; [salesPageSize] a page.
const int salesPageSize = 50;

final salesPageProvider = FutureProvider.autoDispose.family<SalesPage, (DateSpan, int)>((ref, key) async {
  final Map<String, dynamic> store = ref.watch(storeQueryProvider);
  final response = await ref.watch(authServiceProvider).client.get<Map<String, dynamic>>('/api/reports/sales',
      queryParameters: {...key.$1.query, ...store, 'page': key.$2, 'size': salesPageSize});
  final Map<String, dynamic> j = response.data ?? const {};
  final Map<String, dynamic> page = _m(j['sales']);
  final Map<String, dynamic> s = _m(j['summary']);
  return SalesPage(
    rows: [for (final r in _l(page['content'])) SaleRow.fromJson(r)],
    total: _i(page['totalElements']) ?? 0,
    count: _i(s['totalSalesCount']) ?? 0,
    netSales: _d(s['totalNetSales']),
    grossSales: _d(s['totalGrossSales']),
    average: _d(s['averageSaleAmount']),
  );
});

// ── Profit & loss ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

class ProfitLoss {
  const ProfitLoss({required this.totals, this.daily = const [], this.expenseByCategory = const [], this.byStore = const [], this.storeName});

  /// The statement (ProfitLossTotals, as the server sends it: salesRevenue, cogs, grossProfit, operatingExpenses, netProfit, ...).
  final Map<String, dynamic> totals;
  final List<Map<String, dynamic>> daily;
  final List<Map<String, dynamic>> expenseByCategory;

  /// Every store's own figures (on "All stores").
  final List<Map<String, dynamic>> byStore;
  final String? storeName;

  double of(final String field) => _d(totals[field]);
}

/// `(period, include day-to-day purchases)`.
final profitLossProvider = FutureProvider.autoDispose.family<ProfitLoss, (DateSpan, bool)>((ref, key) async {
  final Map<String, dynamic> store = ref.watch(storeQueryProvider);
  final response = await ref.watch(authServiceProvider).client.get<Map<String, dynamic>>('/api/reports/profit-loss',
      queryParameters: {...key.$1.query, ...store, 'includeDailyPurchases': key.$2});
  final Map<String, dynamic> j = response.data ?? const {};
  return ProfitLoss(
    totals: _m(j['totals']),
    daily: _l(j['daily']),
    expenseByCategory: _l(j['expenseByCategory']),
    byStore: _l(j['byStore']),
    storeName: j['storeName'] as String?,
  );
});

// ── Shifts and their X / Z reports ─────────────────────────────────────────────────────────────────────────────────────────────────

class ShiftRow {
  const ShiftRow({
    required this.id,
    this.status = '',
    this.openedAt,
    this.closedAt,
    this.storeName,
    this.register,
    this.openedBy,
    this.closedBy,
    this.openingCash,
    this.expectedCash,
    this.closingCash,
    this.variance,
    this.salesTotal,
    this.salesCount = 0,
  });

  factory ShiftRow.fromJson(final Map<String, dynamic> j) => ShiftRow(
        id: _i(j['id'] ?? j['shiftId']) ?? 0,
        status: '${j['status'] ?? ''}',
        openedAt: _t(j['openedAt']),
        closedAt: _t(j['closedAt']),
        storeName: j['storeName'] as String?,
        register: (j['registerName'] ?? j['registerCode']) as String?,
        // openedBy / closedBy are user ids on a shift: the names are separate fields
        openedBy: j['openedByName'] as String?,
        closedBy: j['closedByName'] as String?,
        openingCash: _dn(j['openingCash']),
        expectedCash: _dn(j['expectedCash']),
        closingCash: _dn(j['closingCash']),
        variance: _dn(j['variance']),
        salesTotal: _dn(j['salesTotal']),
        salesCount: _i(j['salesCount']) ?? 0,
      );

  final int id;
  final String status;
  final DateTime? openedAt;
  final DateTime? closedAt;
  final String? storeName;
  final String? register;
  final String? openedBy;
  final String? closedBy;
  final double? openingCash;
  final double? expectedCash;
  final double? closingCash;
  final double? variance;
  final double? salesTotal;
  final int salesCount;

  /// Still running (an X report is its live view).
  bool get isOpen => status == 'OPEN' || status == 'PENDING_APPROVAL';
}

final shiftHistoryProvider = FutureProvider.autoDispose<List<ShiftRow>>((ref) async {
  final Map<String, dynamic> store = ref.watch(storeQueryProvider);
  final response = await ref.watch(authServiceProvider).client.get<List<dynamic>>('/api/shifts/history', queryParameters: store);
  final rows = [for (final r in response.data ?? const []) if (r is Map<String, dynamic>) ShiftRow.fromJson(r)];
  rows.sort((a, b) => (b.openedAt ?? DateTime(0)).compareTo(a.openedAt ?? DateTime(0)));
  return rows;
});

class ZListItem {
  const ZListItem({required this.shiftId, this.number, this.finalizedAt, this.storeName, this.register, this.openedBy, this.closingCash, this.variance});

  factory ZListItem.fromJson(final Map<String, dynamic> j) => ZListItem(
        shiftId: _i(j['shiftId']) ?? 0,
        number: j['reportNumber'] as String?,
        finalizedAt: _t(j['finalizedAt']),
        storeName: j['storeName'] as String?,
        register: (j['registerName'] ?? j['registerCode']) as String?,
        openedBy: j['openedBy'] as String?,
        closingCash: _dn(j['closingCash']),
        variance: _dn(j['variance']),
      );

  final int shiftId;
  final String? number;
  final DateTime? finalizedAt;
  final String? storeName;
  final String? register;
  final String? openedBy;
  final double? closingCash;
  final double? variance;
}

final zReportListProvider = FutureProvider.autoDispose<List<ZListItem>>((ref) async {
  final Map<String, dynamic> store = ref.watch(storeQueryProvider);
  final response = await ref.watch(authServiceProvider).client.get<List<dynamic>>('/api/shifts/z-report/history',
      queryParameters: {...store, 'limit': 500});
  return [for (final r in response.data ?? const []) if (r is Map<String, dynamic>) ZListItem.fromJson(r)];
});

/// A shift report - X (running) or Z (the stored snapshot) - as the sections both share: shift, sales, payments, refunds, repayments and
/// the cash drawer. Kept as the server's maps: the view prints them field by field.
class ShiftReport {
  const ShiftReport({this.number, this.shift = const {}, this.sections = const {}});

  factory ShiftReport.fromJson(final Map<String, dynamic> j) => ShiftReport(
        number: j['reportNumber'] as String?,
        shift: _m(j['shift']),
        sections: {for (final s in ['sales', 'payments', 'refunds', 'repayments', 'cashDrawer']) s: _m(j[s])},
      );

  final String? number;
  final Map<String, dynamic> shift;
  final Map<String, Map<String, dynamic>> sections;
}

/// `('x' | 'z', shift id)`.
final shiftReportProvider = FutureProvider.autoDispose.family<ShiftReport, (String, int)>((ref, key) async {
  final response = await ref.watch(authServiceProvider).client.get<Map<String, dynamic>>('/api/shifts/${key.$2}/${key.$1}-report');
  return ShiftReport.fromJson(response.data ?? const {});
});
