import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/api_service.dart';
import '../models/shift_model.dart';

/// Abstract service for shift operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class ShiftService {
  /// API service dependency
  final ApiService api;
  ShiftService(this.api);

  /// Gets the current shift, or null if none is open.
  Future<Shift?> getCurrentShift();

  /// Opens a new shift with the provided opening cash.
  Future<Shift> openShift(double openingCash);
}

/// Concrete implementation of ShiftService using ApiService.
class ApiShiftService extends ShiftService {
  ApiShiftService(super.api);

  @override
  Future<Shift?> getCurrentShift() async {
    final response = await api.get('/shift/current');
    if (response == null) return null;
    return Shift.fromJson(response);
  }

  @override
  Future<Shift> openShift(double openingCash) async {
    final response = await api.post(
      '/shift/open',
      data: {'openingCash': openingCash},
    );
    return Shift.fromJson(response);
  }
}

/// Provider for ShiftService using ApiShiftService.
final Provider<ShiftService> shiftServiceProvider =
    Provider<ShiftService>((final ref) {
  final ApiService api = ref.read(apiServiceProvider);
  return ApiShiftService(api);
});

// For testing, create a FakeShiftService or MockShiftService.
// Example:
// class FakeShiftService extends ShiftService {
//   FakeShiftService() : super(FakeApiService());
//   @override
//   Future<Shift?> getCurrentShift() async => null;
//   @override
//   Future<Shift> openShift(double openingCash) async => Shift(...);
// }
