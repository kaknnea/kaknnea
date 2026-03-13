import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';

/// Abstract service for receipt-related operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class ReceiptService {
  /// API service dependency
  final ApiService api;
  ReceiptService(this.api);
  // Add receipt-related methods here.
}

/// Concrete implementation of ReceiptService using ApiService.
class ApiReceiptService extends ReceiptService {
  ApiReceiptService(ApiService api) : super(api);

  // Example method: fetch receipt summary
  Future<dynamic> fetchReceiptSummary(int saleId) async {
    final response = await api.get('/receipts/$saleId');
    return response;
  }
}

/// Provider for ReceiptService using ApiReceiptService.
final Provider<ReceiptService> receiptServiceProvider =
    Provider<ReceiptService>((final ref) {
  final ApiService api = ref.read(apiServiceProvider);
  return ApiReceiptService(api);
});

// For testing, create a FakeReceiptService or MockReceiptService.
// Example:
// class FakeReceiptService extends ReceiptService {
//   FakeReceiptService() : super(FakeApiService());
//   // Implement methods for testing.
// }