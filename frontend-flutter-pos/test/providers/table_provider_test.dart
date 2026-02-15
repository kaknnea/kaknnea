import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/pos/models/table_models.dart';
import 'package:frontend_flutter_pos/pos/providers/table_provider.dart';
import 'package:frontend_flutter_pos/pos/services/table_service.dart';

class FakeTableService implements TableService {
  FakeTableService();

  List<RestaurantTable> _tables = <RestaurantTable>[
    RestaurantTable(
      id: 1,
      tableNumber: 'T1',
      displayName: 'Table 1',
      status: 'AVAILABLE',
      capacity: 4,
      isActive: true,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    ),
    RestaurantTable(
      id: 2,
      tableNumber: 'T2',
      displayName: 'Table 2',
      status: 'AVAILABLE',
      capacity: 4,
      isActive: true,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    ),
  ];

  // instrumentation for tests
  int getCalled = 0;
  int updateCalled = 0;
  List<int> lastUpdatedIds = [];
  String? lastUpdatedStatus;

  @override
  Future<List<RestaurantTable>> getActiveTables() async {
    getCalled += 1;
    return _tables;
  }

  @override
  Future<RestaurantTable> getTable(int id) async =>
      _tables.firstWhere((final t) => t.id == id);

  @override
  Future<List<RestaurantTable>> updateTableStatuses(
      List<int> tableIds, String status) async {
    updateCalled += 1;
    lastUpdatedIds = List<int>.from(tableIds);
    lastUpdatedStatus = status;
    _tables = _tables.map((final t) {
      if (tableIds.contains(t.id)) {
        return RestaurantTable(
          id: t.id,
          tableNumber: t.tableNumber,
          displayName: t.displayName,
          status: status,
          capacity: t.capacity,
          isActive: t.isActive,
          createdAt: t.createdAt,
          updatedAt: DateTime.now(),
        );
      }
      return t;
    }).toList();
    return _tables;
  }
}

void main() {
  test('ActiveTablesNotifier.loadTables calls service', () async {
    final fake = FakeTableService();
    final notifier = ActiveTablesNotifier(fake);
    // initial load happens in constructor
    await Future.delayed(Duration.zero);
    expect(fake.getCalled, greaterThan(0));
  });

  test('ActiveTablesNotifier.updateTableStatus calls service and passes args',
      () async {
    final fake = FakeTableService();
    final notifier = ActiveTablesNotifier(fake);
    await Future.delayed(Duration.zero);
    await notifier.updateTableStatus(1, 'OCCUPIED');
    expect(fake.updateCalled, 1);
    expect(fake.lastUpdatedStatus, 'OCCUPIED');
    expect(fake.lastUpdatedIds, contains(1));
  });
}
