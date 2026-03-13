import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/cash_event_model.dart';

/// Abstract service for cash event operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class CashEventService {
  /// Fetch all events for the given shift id.
  Future<List<CashEvent>> fetchByShift(int shiftId);
}

class CashEventDto {}

/// Concrete implementation of CashEventService using API calls.
class ApiCashEventService extends CashEventService {
  // You may want to inject an API service here
  ApiCashEventService();

  @override
  Future<List<CashEvent>> fetchByShift(int shiftId) async {
    // Example network call; replace with real endpoint
    final response = await Future.value(<Map<String, dynamic>>[]);
    // parse into models
    return response.map((e) => CashEvent.fromJson(e)).toList();
  }
}

/// Provider for CashEventService using ApiCashEventService.
final Provider<CashEventService> cashEventServiceProvider =
    Provider<CashEventService>((final ref) {
  return ApiCashEventService();
});
