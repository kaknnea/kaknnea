// Short-term: silence non-critical analyzer rules to keep onboarding focused.
// Remove or tighten these ignores later when polishing providers.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   omit_local_variable_types, avoid_catches_without_on_clauses, directives_ordering

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/table_models.dart';
import '../services/table_service.dart';
import '../../core/services/api_service.dart';

// Provider for table service
final Provider<TableService> tableServiceProvider = Provider<TableService>(
  (final Ref ref) => TableService(ref.watch(apiServiceProvider)),
);

// Provider for active tables
final StateNotifierProvider<ActiveTablesNotifier,
        AsyncValue<List<RestaurantTable>>> activeTablesProvider =
    StateNotifierProvider<ActiveTablesNotifier,
        AsyncValue<List<RestaurantTable>>>(
  (final Ref ref) {
    final service = ref.watch(tableServiceProvider);
    return ActiveTablesNotifier(service);
  },
);

class ActiveTablesNotifier
    extends StateNotifier<AsyncValue<List<RestaurantTable>>> {
  ActiveTablesNotifier(this._service) : super(const AsyncValue.loading()) {
    loadTables();
  }
  final TableService _service;

  Future<void> loadTables() async {
    state = const AsyncValue.loading();
    try {
      final tables = await _service.getActiveTables();
      state = AsyncValue.data(tables);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> updateTableStatus(final int tableId, final String status) async {
    try {
      await _service.updateTableStatuses(<int>[tableId], status);
      // Reload tables to get updated status
      await loadTables();
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> updateMultipleTableStatuses(
    final List<int> tableIds,
    final String status,
  ) async {
    try {
      await _service.updateTableStatuses(tableIds, status);
      // Reload tables to get updated statuses
      await loadTables();
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

// Provider for selected table
final StateNotifierProvider<SelectedTableNotifier, RestaurantTable?>
    selectedTableProvider =
    StateNotifierProvider<SelectedTableNotifier, RestaurantTable?>(
  (final Ref ref) => SelectedTableNotifier(),
);

class SelectedTableNotifier extends StateNotifier<RestaurantTable?> {
  SelectedTableNotifier() : super(null);

  void selectTable(final RestaurantTable table) {
    state = table;
  }

  void clearSelection() {
    state = null;
  }
}
