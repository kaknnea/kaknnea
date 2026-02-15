// Short-term: silence non-critical analyzer rules to keep onboarding focused.
// Remove or tighten these ignores later when polishing providers.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   omit_local_variable_types, avoid_catches_without_on_clauses, directives_ordering

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/customer_models.dart';
import '../services/customer_service.dart';
import '../../core/services/api_service.dart';

// Customer service provider
final Provider<CustomerService> customerServiceProvider =
    Provider<CustomerService>(
  (final Ref ref) => CustomerService(ref.watch(apiServiceProvider)),
);

// Customers state provider
final StateNotifierProvider<CustomersNotifier, AsyncValue<List<Customer>>>
    customersProvider =
    StateNotifierProvider<CustomersNotifier, AsyncValue<List<Customer>>>(
  (final Ref ref) {
    final service = ref.watch(customerServiceProvider);
    return CustomersNotifier(service);
  },
);

// Selected customer provider
final StateNotifierProvider<SelectedCustomerNotifier, Customer?>
    selectedCustomerProvider =
    StateNotifierProvider<SelectedCustomerNotifier, Customer?>(
  (final Ref ref) => SelectedCustomerNotifier(),
);

class CustomersNotifier extends StateNotifier<AsyncValue<List<Customer>>> {
  CustomersNotifier(this._service) : super(const AsyncValue.loading()) {
    loadCustomers();
  }
  final CustomerService _service;

  Future<void> loadCustomers() async {
    state = const AsyncValue.loading();
    try {
      final customers = await _service.getCustomers();
      state = AsyncValue.data(customers);
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<Customer> addCustomer(final CreateCustomerRequest request) async {
    try {
      final newCustomer = await _service.createCustomer(request);
      state = state.maybeWhen(
        data: (final List<Customer> customers) =>
            AsyncValue.data(<Customer>[...customers, newCustomer]),
        orElse: () => AsyncValue.data(<Customer>[newCustomer]),
      );
      return newCustomer;
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
      rethrow;
    }
  }

  Future<void> updateCustomer(
      final int id, final CreateCustomerRequest request) async {
    try {
      final updated = await _service.updateCustomer(id, request);
      state = state.maybeWhen(
        data: (final List<Customer> customers) {
          final idx = customers.indexWhere((final c) => c.id == id);
          if (idx == -1) return AsyncValue.data(customers);
          final updatedList = <Customer>[...customers];
          updatedList[idx] = updated;
          return AsyncValue.data(updatedList);
        },
        orElse: () => AsyncValue.data(<Customer>[updated]),
      );
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> deleteCustomer(final int id) async {
    try {
      await _service.deleteCustomer(id);
      state = state.maybeWhen(
        data: (final List<Customer> customers) =>
            AsyncValue.data(customers.where((final c) => c.id != id).toList()),
        orElse: () => const AsyncValue.data(<Customer>[]),
      );
    } on Exception catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

class SelectedCustomerNotifier extends StateNotifier<Customer?> {
  SelectedCustomerNotifier() : super(null);

  void selectCustomer(final Customer? customer) {
    state = customer;
  }

  void clearSelection() {
    state = null;
  }
}
