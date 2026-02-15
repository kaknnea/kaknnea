import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/pos/widgets/customer_selection_dialog.dart';
import 'package:frontend_flutter_pos/pos/widgets/table_selection_dialog.dart';
import 'package:frontend_flutter_pos/pos/models/customer_models.dart';
import 'package:frontend_flutter_pos/pos/models/table_models.dart';
import 'package:frontend_flutter_pos/pos/services/customer_service.dart';
import 'package:frontend_flutter_pos/pos/services/table_service.dart';
import 'package:frontend_flutter_pos/pos/widgets/add_customer_form.dart';
import 'package:frontend_flutter_pos/pos/providers/customer_provider.dart'
    show customerServiceProvider;
import 'package:frontend_flutter_pos/pos/providers/table_provider.dart'
    show tableServiceProvider;

// Fake implementations
class FakeCustomerService implements CustomerService {
  final List<Customer> _store = [];

  @override
  Future<Customer> createCustomer(CreateCustomerRequest request) async {
    final c = Customer(
      id: _store.length + 1,
      creditLimit: request.creditLimit?.toDouble() ?? 0.0,
      creditBalance: 0.0,
      type: request.type ?? 'INDIVIDUAL',
      nameEn: request.nameEn ?? '',
      nameKm: request.nameKm,
      phone: request.phone,
      email: request.email,
    );
    _store.add(c);
    return c;
  }

  // Unused in these tests
  @override
  Future<List<Customer>> getCustomers([String? query]) async => _store;

  @override
  Future<Customer> getCustomer(int id) async =>
      _store.firstWhere((c) => c.id == id);

  @override
  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) {
    throw UnimplementedError();
  }

  @override
  Future<void> deleteCustomer(int id) async {
    _store.removeWhere((c) => c.id == id);
  }
}

class FakeTableService implements TableService {
  final List<RestaurantTable> _tables = [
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

  @override
  Future<List<RestaurantTable>> getActiveTables() async => _tables;

  @override
  Future<RestaurantTable> getTable(int id) async =>
      _tables.firstWhere((t) => t.id == id);

  @override
  Future<List<RestaurantTable>> updateTableStatuses(
      List<int> tableIds, String status) async {
    for (var i = 0; i < _tables.length; i++) {
      if (tableIds.contains(_tables[i].id)) {
        _tables[i] = RestaurantTable(
          id: _tables[i].id,
          tableNumber: _tables[i].tableNumber,
          displayName: _tables[i].displayName,
          status: status,
          capacity: _tables[i].capacity,
          isActive: _tables[i].isActive,
          createdAt: _tables[i].createdAt,
          updatedAt: DateTime.now(),
        );
      }
    }
    return _tables;
  }
}

void main() {
  testWidgets('CustomerSelectionDialog - add new customer flow',
      (tester) async {
    final fakeService = FakeCustomerService();

    await tester.pumpWidget(ProviderScope(
      overrides: [customerServiceProvider.overrideWithValue(fakeService)],
      child: MaterialApp(
        home: Scaffold(
          body: Center(
            child: Builder(builder: (context) {
              return ElevatedButton(
                onPressed: () async {
                  // open the form in a dialog to simulate usage
                  await showDialog<Customer>(
                    context: context,
                    builder: (_) => AlertDialog(
                      content: const AddCustomerForm(),
                    ),
                  );
                },
                child: const Text('OpenForm'),
              );
            }),
          ),
        ),
      ),
    ));

    // Open the form dialog
    await tester.tap(find.text('OpenForm'));
    await tester.pumpAndSettle();

    // Fill the form fields
    await tester.enterText(find.byKey(const Key('customer_name_en')), 'Alice');
    await tester.enterText(find.byKey(const Key('customer_phone')), '+855123');
    await tester.enterText(
        find.byKey(const Key('customer_email')), 'alice@example.com');

    // Submit
    await tester.tap(find.text('Create'));
    await tester.pumpAndSettle();

    // Dialog should close after create
    expect(find.byType(AddCustomerForm), findsNothing);
  });

  testWidgets('TableSelectionDialog - select table', (tester) async {
    final fakeTable = FakeTableService();

    await tester.pumpWidget(ProviderScope(
      overrides: [tableServiceProvider.overrideWithValue(fakeTable)],
      child: MaterialApp(
        home: Builder(builder: (context) {
          return Scaffold(
            body: Center(
              child: ElevatedButton(
                onPressed: () async {
                  final result = await showDialog<RestaurantTable>(
                    context: context,
                    builder: (_) => ProviderScope(
                      overrides: [],
                      child: const TableSelectionDialog(),
                    ),
                  );
                },
                child: const Text('OpenTable'),
              ),
            ),
          );
        }),
      ),
    ));

    // Open dialog
    await tester.tap(find.text('OpenTable'));
    await tester.pumpAndSettle();

    // Table dialog should list tables by displayName
    expect(find.text('Table 1'), findsOneWidget);
    await tester.tap(find.text('Table 1'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));

    // Dialog should close after selection
    expect(find.text('Table 1'), findsNothing);
  });
}
