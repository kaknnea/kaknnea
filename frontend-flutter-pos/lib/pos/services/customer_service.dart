// Author: khetsothea
// Date: 2026-02-15
// Error handling: Propagate ApiService exceptions to callers; do not catch
// and swallow network errors here so the UI can present retries/fallbacks.
import '../../core/services/api_service.dart';
import '../models/customer_models.dart';

class CustomerService {
  CustomerService(this._api);
  final ApiService _api;

  Future<List<Customer>> getCustomers() async {
    final response = await _api.get<List<dynamic>>('/api/customers');
    final data = response;
    return data
        .map((final json) => Customer.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<Customer> getCustomer(final int id) async {
    final response = await _api.get<Map<String, dynamic>>('/api/customers/$id');
    return Customer.fromJson(response);
  }

  Future<Customer> createCustomer(final CreateCustomerRequest request) async {
    final response = await _api.post<Map<String, dynamic>>(
      '/api/customers',
      data: request.toJson(),
    );
    return Customer.fromJson(response);
  }

  Future<Customer> updateCustomer(
    final int id,
    final CreateCustomerRequest request,
  ) async {
    final response = await _api.put<Map<String, dynamic>>(
      '/api/customers/$id',
      data: request.toJson(),
    );
    return Customer.fromJson(response);
  }

  Future<void> deleteCustomer(final int id) async {
    await _api.delete<void>('/api/customers/$id');
  }
}
