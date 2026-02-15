import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/customer_models.dart';
import '../services/customer_service.dart';

// Customer service provider
final customerServiceProvider = Provider<CustomerService>((ref) {
  return CustomerService();
});

// Customers state provider
final customersProvider =
    StateNotifierProvider<CustomersNotifier, AsyncValue<List<Customer>>>((ref) {
  final service = ref.watch(customerServiceProvider);
  return CustomersNotifier(service);
});

// Selected customer provider
final selectedCustomerProvider =
    StateNotifierProvider<SelectedCustomerNotifier, Customer?>((ref) {
  return SelectedCustomerNotifier();
});

class CustomersNotifier extends StateNotifier<AsyncValue<List<Customer>>> {
  final CustomerService _service;

  CustomersNotifier(this._service) : super(const AsyncValue.loading()) {
    loadCustomers();
  }

  Future<void> loadCustomers() async {
    state = const AsyncValue.loading();
    try {
      final customers = await _service.getCustomers();
      state = AsyncValue.data(customers);
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> addCustomer(CreateCustomerRequest request) async {
    try {
      final newCustomer = await _service.createCustomer(request);
      state = state.maybeWhen(
        data: (customers) => AsyncValue.data([...customers, newCustomer]),
        orElse: () => AsyncValue.data([newCustomer]),
      );
    } catch (error, stackTrace) {
      state = AsyncValue.error(error, stackTrace);
    }
  }
}

class SelectedCustomerNotifier extends StateNotifier<Customer?> {
  SelectedCustomerNotifier() : super(null);

  void selectCustomer(Customer? customer) {
    state = customer;
  }

  void clearSelection() {
    state = null;
  }
}
