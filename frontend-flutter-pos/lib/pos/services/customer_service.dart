import '../../core/services/api_service.dart';
import '../models/customer_models.dart';

class CustomerService {
  final ApiService _api;

  CustomerService() : _api = ApiService();

  Future<List<Customer>> getCustomers() async {
    final response = await _api.get('/api/customers');
    final data = response as List<dynamic>;
    return data
        .map((json) => Customer.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<Customer> getCustomer(int id) async {
    final response = await _api.get('/api/customers/$id');
    return Customer.fromJson(response as Map<String, dynamic>);
  }

  Future<Customer> createCustomer(CreateCustomerRequest request) async {
    final response = await _api.post('/api/customers', data: request.toJson());
    return Customer.fromJson(response as Map<String, dynamic>);
  }

  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) async {
    final response =
        await _api.put('/api/customers/$id', data: request.toJson());
    return Customer.fromJson(response as Map<String, dynamic>);
  }

  Future<void> deleteCustomer(int id) async {
    await _api.delete('/api/customers/$id');
  }
}
