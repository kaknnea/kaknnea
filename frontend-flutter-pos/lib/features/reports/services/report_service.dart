import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/services/api_service.dart';
import '../models/report_models.dart';

/// Abstract service for POS reports.
abstract class ReportService {
  /// Daily / X-Report
  Future<DailyReportResponse> dailyReport(String date);

  /// Sales summary with filters
  Future<SalesSummaryReportResponse> salesSummary({
    required String from,
    required String to,
    int? storeId,
    int? cashierId,
    String? payment,
  });

  /// Detailed sales report
  Future<SalesReportResponse> salesReport({
    required String from,
    required String to,
    int? customerId,
    int? storeId,
    int? cashierId,
    String? payment,
  });

  /// Category performance
  Future<List<CategoryPerformance>> categoryPerformance({
    required String from,
    required String to,
  });

  /// Monthly sales for a year
  Future<List<MonthlySales>> monthlySales(int year);

  /// Tax report for a date
  Future<TaxReport> taxReport(String date);

  /// Top products
  Future<List<TopProduct>> topProducts({
    String? date,
    String? from,
    String? to,
  });

  /// Payment mix
  Future<List<PaymentBreakdown>> paymentMix({
    required String from,
    required String to,
  });

  /// Cashier performance
  Future<List<CashierPerformance>> cashierPerformance(String date);

  /// Stock movements
  Future<List<StockMovementRow>> stockMovements({
    required String from,
    required String to,
  });

  /// Inventory valuation
  Future<Map<String, dynamic>> inventoryValuation(int? storeId);
}

/// API implementation of ReportService.
class ApiReportService extends ReportService {
  ApiReportService(this._api);

  final ApiService _api;

  @override
  Future<DailyReportResponse> dailyReport(String date) async {
    final resp = await _api.get<Map<String, dynamic>>(
      '/api/reports/daily',
      queryParameters: {'date': date},
    );
    return DailyReportResponse.fromJson(resp);
  }

  @override
  Future<SalesSummaryReportResponse> salesSummary({
    required String from,
    required String to,
    int? storeId,
    int? cashierId,
    String? payment,
  }) async {
    final params = <String, dynamic>{
      'from': from,
      'to': to,
      if (storeId != null) 'storeId': storeId.toString(),
      if (cashierId != null) 'cashierId': cashierId.toString(),
      if (payment != null) 'payment': payment,
    };
    final resp = await _api.get<Map<String, dynamic>>(
      '/api/reports/sales-summary',
      queryParameters: params,
    );
    return SalesSummaryReportResponse.fromJson(resp);
  }

  @override
  Future<SalesReportResponse> salesReport({
    required String from,
    required String to,
    int? customerId,
    int? storeId,
    int? cashierId,
    String? payment,
  }) async {
    final params = <String, dynamic>{
      'from': from,
      'to': to,
      if (customerId != null) 'customerId': customerId.toString(),
      if (storeId != null) 'storeId': storeId.toString(),
      if (cashierId != null) 'cashierId': cashierId.toString(),
      if (payment != null) 'payment': payment,
    };
    final resp = await _api.get<Map<String, dynamic>>(
      '/api/reports/sales',
      queryParameters: params,
    );
    return SalesReportResponse.fromJson(resp);
  }

  @override
  Future<List<CategoryPerformance>> categoryPerformance({
    required String from,
    required String to,
  }) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/category-performance',
      queryParameters: {'from': from, 'to': to},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => CategoryPerformance.fromJson(e))
        .toList();
  }

  @override
  Future<List<MonthlySales>> monthlySales(int year) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/monthly',
      queryParameters: {'year': year.toString()},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => MonthlySales.fromJson(e))
        .toList();
  }

  @override
  Future<TaxReport> taxReport(String date) async {
    final resp = await _api.get<Map<String, dynamic>>(
      '/api/reports/tax',
      queryParameters: {'date': date},
    );
    return TaxReport.fromJson(resp);
  }

  @override
  Future<List<TopProduct>> topProducts({
    String? date,
    String? from,
    String? to,
  }) async {
    final params = <String, dynamic>{
      if (date != null) 'date': date,
      if (from != null) 'from': from,
      if (to != null) 'to': to,
    };
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/top-products',
      queryParameters: params,
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => TopProduct.fromJson(e))
        .toList();
  }

  @override
  Future<List<PaymentBreakdown>> paymentMix({
    required String from,
    required String to,
  }) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/payment-mix',
      queryParameters: {'from': from, 'to': to},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => PaymentBreakdown.fromJson(e))
        .toList();
  }

  @override
  Future<List<CashierPerformance>> cashierPerformance(String date) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/cashier-performance',
      queryParameters: {'date': date},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => CashierPerformance.fromJson(e))
        .toList();
  }

  @override
  Future<List<StockMovementRow>> stockMovements({
    required String from,
    required String to,
  }) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/reports/stock-movements',
      queryParameters: {'from': from, 'to': to},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => StockMovementRow.fromJson(e))
        .toList();
  }

  @override
  Future<Map<String, dynamic>> inventoryValuation(int? storeId) async {
    final params = <String, dynamic>{};
    if (storeId != null) params['storeId'] = storeId.toString();
    return await _api.get<Map<String, dynamic>>(
      '/api/reports/inventory-valuation',
      queryParameters: params,
    );
  }
}

// ── Providers ──

final reportServiceProvider = Provider<ReportService>((ref) {
  final api = ref.read(apiServiceProvider);
  return ApiReportService(api);
});
