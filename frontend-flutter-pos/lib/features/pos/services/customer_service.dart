import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Abstract service for customer operations in POS.
/// Extend this class to provide concrete implementations.
///
/// Consider returning a Result/Either type for error handling.
abstract class CustomerService {
  // Add customer-related methods here.
}

/// Concrete implementation of CustomerService using API calls.
class ApiCustomerService extends CustomerService {
  // You may want to inject an API service here
  ApiCustomerService();

  // Example method: fetch customer by ID
  Future<dynamic> fetchCustomer(int customerId) async {
    // Example: fetch from API
    // return await api.get('/customers/$customerId');
    return {};
  }
}

/// Provider for CustomerService using ApiCustomerService.
final Provider<CustomerService> customerServiceProvider =
    Provider<CustomerService>((final ref) {
  return ApiCustomerService();
});

// For testing, create a FakeCustomerService or MockCustomerService.
// Example:
// class FakeCustomerService extends CustomerService {
//   // Implement methods for testing.
// }