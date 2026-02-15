import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/pos/models/customer_models.dart';
import 'package:frontend_flutter_pos/pos/providers/customer_provider.dart';
import 'package:frontend_flutter_pos/pos/services/customer_service.dart';

class FakeCustomerService implements CustomerService {
  FakeCustomerService();

  @override
  Future<Customer> createCustomer(CreateCustomerRequest request) async {
    return Customer(
      id: 999,
      type: request.type ?? 'INDIVIDUAL',
      nameEn: request.nameEn,
      nameKm: request.nameKm,
      phone: request.phone,
      email: request.email,
      creditLimit: request.creditLimit ?? 0.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
  }

  @override
  Future<List<Customer>> getCustomers() async => <Customer>[];

  // Unused in this test but required by interface
  @override
  @override
  Future<Customer> getCustomer(int id) async {
    return Customer(
      id: id,
      type: 'INDIVIDUAL',
      nameEn: 'Existing',
      nameKm: 'Existing',
      phone: '000',
      email: 'existing@example.local',
      creditLimit: 10.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
  }

  @override
  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) async {
    return Customer(
      id: id,
      type: request.type ?? 'INDIVIDUAL',
      nameEn: request.nameEn ?? 'Updated',
      nameKm: request.nameKm ?? 'Updated',
      phone: request.phone ?? '000',
      email: request.email ?? 'updated@example.local',
      creditLimit: request.creditLimit ?? 0.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
  }

  @override
  Future<void> deleteCustomer(int id) async {
    // no-op for fake
    return;
  }
}

void main() {
  test(
      'CustomersNotifier.addCustomer returns created customer and updates state',
      () async {
    final fakeService = FakeCustomerService();
    final notifier = CustomersNotifier(fakeService);

    final request = CreateCustomerRequest(
      type: 'INDIVIDUAL',
      nameEn: 'Unit Test',
      email: 'unittest@example.local',
    );

    final created = await notifier.addCustomer(request);

    expect(created.id, 999);
    expect(created.nameEn, 'Unit Test');
    final state = notifier.state;
    expect(state, isA<AsyncValue<List<Customer>>>());
    expect(
        state.maybeWhen(data: (customers) => customers.length, orElse: () => 0),
        1);
  });

  test('CustomersNotifier.updateCustomer updates existing customer in state',
      () async {
    final fakeService = FakeCustomerService();
    final notifier = CustomersNotifier(fakeService);

    // Ensure initial load completes, then seed state
    await notifier.loadCustomers();
    final existing = Customer(
      id: 1,
      type: 'INDIVIDUAL',
      nameEn: 'Seed',
      nameKm: 'Seed',
      phone: '111',
      email: 'seed@example.local',
      creditLimit: 0.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
    notifier.state = AsyncValue.data(<Customer>[existing]);

    final request = CreateCustomerRequest(nameEn: 'Updated Name');
    await notifier.updateCustomer(1, request);

    final state = notifier.state;
    final customers =
        state.maybeWhen(data: (c) => c, orElse: () => <Customer>[]);
    expect(customers.length, 1);
    expect(customers[0].nameEn, 'Updated Name');
  });

  test('CustomersNotifier.deleteCustomer removes customer from state',
      () async {
    final fakeService = FakeCustomerService();
    final notifier = CustomersNotifier(fakeService);

    await notifier.loadCustomers();
    final c1 = Customer(
      id: 1,
      type: 'INDIVIDUAL',
      nameEn: 'One',
      nameKm: 'One',
      phone: '1',
      email: 'one@example.local',
      creditLimit: 0.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
    final c2 = Customer(
      id: 2,
      type: 'INDIVIDUAL',
      nameEn: 'Two',
      nameKm: 'Two',
      phone: '2',
      email: 'two@example.local',
      creditLimit: 0.0,
      creditBalance: 0.0,
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
    notifier.state = AsyncValue.data(<Customer>[c1, c2]);

    await notifier.deleteCustomer(1);
    final state = notifier.state;
    final customers =
        state.maybeWhen(data: (c) => c, orElse: () => <Customer>[]);
    expect(customers.length, 1);
    expect(customers[0].id, 2);
  });
}
