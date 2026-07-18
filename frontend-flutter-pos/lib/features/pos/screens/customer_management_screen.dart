import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/customer_models.dart';
import '../providers/customer_provider.dart';

class CustomerManagementScreen extends ConsumerStatefulWidget {
  const CustomerManagementScreen({super.key});

  @override
  ConsumerState<CustomerManagementScreen> createState() =>
      _CustomerManagementScreenState();
}

class _CustomerManagementScreenState
    extends ConsumerState<CustomerManagementScreen> {
  final TextEditingController _searchCtl = TextEditingController();

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(customerProvider.notifier).load());
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(customerProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Customers'),
        actions: [
          IconButton(
            onPressed: () => _showCustomerForm(context),
            icon: const Icon(Icons.person_add_alt_1),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _searchCtl,
              onSubmitted: (value) =>
                  ref.read(customerProvider.notifier).load(query: value.trim()),
              decoration: InputDecoration(
                hintText: 'Search customers',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  onPressed: () => ref
                      .read(customerProvider.notifier)
                      .load(query: _searchCtl.text.trim()),
                  icon: const Icon(Icons.search),
                ),
              ),
            ),
          ),
          Expanded(
            child: state.loading
                ? const Center(child: CircularProgressIndicator())
                : state.error != null
                    ? Center(child: Text(state.error!))
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: state.customers.length,
                        itemBuilder: (context, index) {
                          final customer = state.customers[index];
                          return Card(
                            child: ListTile(
                              title: Text(customer.resolvedDisplayName),
                              subtitle: Text(
                                [
                                  customer.phone,
                                  customer.email,
                                  'Credit \$${customer.creditBalance.toStringAsFixed(2)}',
                                ]
                                    .whereType<String>()
                                    .where((e) => e.isNotEmpty)
                                    .join(' • '),
                              ),
                              trailing: customer.overdue
                                  ? const Icon(
                                      Icons.warning_amber,
                                      color: Colors.orange,
                                    )
                                  : null,
                              onTap: () =>
                                  _showCustomerForm(context, customer: customer),
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }

  Future<void> _showCustomerForm(
    BuildContext context, {
    Customer? customer,
  }) async {
    final request = customer != null
        ? CreateCustomerRequest.fromCustomer(customer)
        : CreateCustomerRequest(type: 'WALK_IN', status: 'ACTIVE');
    final nameCtl = TextEditingController(text: request.nameEn ?? '');
    final phoneCtl = TextEditingController(text: request.phone ?? '');
    final emailCtl = TextEditingController(text: request.email ?? '');
    final addressCtl = TextEditingController(text: request.address ?? '');
    final creditCtl =
        TextEditingController(text: '${request.creditLimit ?? 0}');

    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(customer == null ? 'Add Customer' : 'Edit Customer'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _dialogField(nameCtl, 'Name'),
              const SizedBox(height: 12),
              _dialogField(phoneCtl, 'Phone'),
              const SizedBox(height: 12),
              _dialogField(emailCtl, 'Email'),
              const SizedBox(height: 12),
              _dialogField(addressCtl, 'Address'),
              const SizedBox(height: 12),
              _dialogField(
                creditCtl,
                'Credit Limit',
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                final payload = CreateCustomerRequest(
                  nameEn: nameCtl.text.trim(),
                  displayName: nameCtl.text.trim(),
                  phone: phoneCtl.text.trim().isEmpty
                      ? null
                      : phoneCtl.text.trim(),
                  email: emailCtl.text.trim().isEmpty
                      ? null
                      : emailCtl.text.trim(),
                  address: addressCtl.text.trim().isEmpty
                      ? null
                      : addressCtl.text.trim(),
                  type: request.type,
                  status: request.status,
                  creditLimit: double.tryParse(creditCtl.text.trim()) ?? 0,
                );
                if (customer == null) {
                  await ref.read(customerProvider.notifier).create(payload);
                } else {
                  await ref
                      .read(customerProvider.notifier)
                      .update(customer.id, payload);
                }
                if (mounted) Navigator.of(context).pop();
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Failed to save customer: $e')),
                );
              }
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  Widget _dialogField(
    TextEditingController controller,
    String label, {
    TextInputType? keyboardType,
  }) {
    return TextField(
      controller: controller,
      keyboardType: keyboardType,
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
      ),
    );
  }
}
