import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/payment_models.dart';

/// Abstract service for payment operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class PaymentService {
  /// API service dependency
  final ApiService api;
  PaymentService(this.api);

  /// Processes a payment request.
  /// Returns a [PaymentProcessResponse] or throws an exception on failure.
  Future<PaymentProcessResponse> processPayment(PaymentProcessRequest request);
}

/// Concrete implementation of PaymentService using ApiService.
class ApiPaymentService extends PaymentService {
  ApiPaymentService(ApiService api) : super(api);

  @override
  Future<PaymentProcessResponse> processPayment(
      PaymentProcessRequest request) async {
    // Create a payment first, then process it
    final created = await api.post<Map<String, dynamic>>(
      '/api/payments',
      data: request.toJson(),
    );
    final paymentId = created['id'] as int;
    final processed = await api.post<Map<String, dynamic>>(
      '/api/payments/$paymentId/process',
    );
    return PaymentProcessResponse.fromJson(processed);
  }
}

/// Provider for PaymentService using ApiPaymentService.
final Provider<PaymentService> paymentServiceProvider =
    Provider<PaymentService>((final ref) {
  final ApiService api = ref.read(apiServiceProvider);
  return ApiPaymentService(api);
});

// For testing, create a FakePaymentService or MockPaymentService.
// Example:
// class FakePaymentService extends PaymentService {
//   FakePaymentService() : super(FakeApiService());
//   @override
//   Future<PaymentProcessResponse> processPayment(PaymentProcessRequest request) async => PaymentProcessResponse(...);
// }
