// Author: khetsothea
// Date: 2026-02-15
// Error handling: Propagate ApiService exceptions to callers; do not catch
// and swallow network errors here so the UI can present retries/fallbacks.
import '../../core/services/api_service.dart';
import '../models/table_models.dart';

class TableService {
  TableService(this._api);
  final ApiService _api;

  Future<List<RestaurantTable>> getActiveTables() async {
    final List<dynamic> response =
        await _api.get<List<dynamic>>('/api/tables/active');
    final List<dynamic> data = response;
    return data
        .map(
          (final json) =>
              RestaurantTable.fromJson(json as Map<String, dynamic>),
        )
        .toList();
  }

  Future<RestaurantTable> getTable(final int id) async {
    final Map<String, dynamic> response =
        await _api.get<Map<String, dynamic>>('/api/tables/$id');
    return RestaurantTable.fromJson(response);
  }

  Future<List<RestaurantTable>> updateTableStatuses(
    final List<int> tableIds,
    final String status,
  ) async {
    final List<dynamic> response = await _api.put<List<dynamic>>(
      '/api/tables/bulk/status',
      data: <String, Object>{
        'tableIds': tableIds,
        'status': status,
      },
    );
    final List<dynamic> data = response;
    return data
        .map(
          (final json) =>
              RestaurantTable.fromJson(json as Map<String, dynamic>),
        )
        .toList();
  }
}
