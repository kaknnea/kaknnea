import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_config.dart';
import '../../../core/services/api_service.dart';
import '../models/table_models.dart';
// Consider using a result wrapper for error handling, e.g., Either/Result.
// import 'package:dartz/dartz.dart';

/// Abstract service for table-related operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class TableService {
  /// API service dependency
  final ApiService api;

  /// Constructor for TableService
  TableService(this.api);

  /// Searches for tables with optional filters.
  /// [search]: Search keyword
  /// [status]: Table status filter
  /// [section]: Section filter
  /// [isActive]: Active filter
  /// [page]: Page number (default 0)
  /// [size]: Page size (default 20)
  /// [sortBy]: Sort field
  /// Returns a [TablePage] or throws an exception on failure.
  Future<TablePage> searchTables({
    final String? search,
    final String? status,
    final String? section,
    final bool? isActive,
    final int page,
    final int size,
    final String? sortBy,
  });

  /// Gets table statistics.
  /// Returns a [TableStats] or throws an exception on failure.
  Future<TableStats> getStats();
}

// ══ ONLINE ═════════════════════════════════════════════════════════════
/// Concrete implementation of TableService using ApiService.
/// Hits the real backend (`/api/tables`, `/api/tables/stats`) over HTTP via
/// [ApiService]. Selected when `AppConfig.useApiTableService == true` (see
/// the SWITCH POINT provider at the bottom of this file). Used by
/// table_selection_provider.dart / table management screens whenever the
/// tableServiceProvider resolves to this class.
class ApiTableService extends TableService {
  /// Constructor for ApiTableService
  ApiTableService(super.api);

  @override
  Future<TablePage> searchTables({
    final String? search,
    final String? status,
    final String? section,
    final bool? isActive,
    final int page = 0,
    final int size = 20,
    final String? sortBy,
  }) async {
    // Example API call, adjust endpoint and parameters as needed
    final Map<String, dynamic> queryParameters = {
      if (search != null) 'search': search,
      if (status != null) 'status': status,
      if (section != null) 'section': section,
      if (isActive != null) 'isActive': isActive,
      'page': page,
      'size': size,
      if (sortBy != null) 'sortBy': sortBy,
    };
    final dynamic response = await api.get(
      '/api/tables',
      queryParameters: queryParameters,
    );
    return TablePage.fromJson(response as Map<String, dynamic>);
  }

  @override
  Future<TableStats> getStats() async {
    final dynamic response = await api.get('/api/tables/stats');
    return TableStats.fromJson(response as Map<String, dynamic>);
  }
}

// ══ OFFLINE ════════════════════════════════════════════════════════════
/// Simple local implementation returning sample data. Useful when the
/// backend isn't available (offline mode) and for widget tests.
/// NOTE: unlike the cart/held-ticket local services, this one does not use
/// SharedPreferences — it just returns static in-memory sample data
/// (`TablePage.sample()` / `TableStats.sample()`), since there is nothing to
/// persist across restarts. Selected when
/// `AppConfig.useApiTableService == false`.
class LocalTableService extends TableService {
  LocalTableService() : super(ApiService());

  @override
  Future<TablePage> searchTables({
    String? search,
    String? status,
    String? section,
    bool? isActive,
    int page = 0,
    int size = 20,
    String? sortBy,
  }) async {
    // ignore parameters for now; just return static sample
    return TablePage.sample();
  }

  @override
  Future<TableStats> getStats() async {
    return TableStats.sample();
  }
}

// ══ SWITCH POINT ═══════════════════════════════════════════════════════
/// Provider for TableService. Chooses between local (OFFLINE) and
/// network-backed (ONLINE) implementations depending on the
/// `AppConfig.useApiTableService` configuration flag. Tests can override this
/// value to exercise both paths. Every consumer just does
/// `ref.read(tableServiceProvider)` and calls the abstract TableService API —
/// they never know or care which implementation they got.
final Provider<TableService> tableServiceProvider =
    Provider<TableService>((final ref) {
  if (AppConfig.useApiTableService) {
    // -> ONLINE
    final ApiService api = ref.read(apiServiceProvider);
    return ApiTableService(api);
  }
  // -> OFFLINE
  return LocalTableService();
});

// For testing, create a FakeTableService or extend LocalTableService directly.
// Example:
// class FakeTableService extends TableService {
//   FakeTableService() : super(FakeApiService());
//   @override
//   Future<TablePage> searchTables({ ... }) async => TablePage.sample();
//   @override
//   Future<TableStats> getStats() async => TableStats.sample();
// }


// For testing, create a FakeTableService or MockTableService.
// Example:
// class FakeTableService extends TableService {
//   FakeTableService() : super(FakeApiService());
//   @override
//   Future<TablePage> searchTables({ ... }) async => TablePage(...);
//   @override
//   Future<TableStats> getStats() async => TableStats(...);
// }
