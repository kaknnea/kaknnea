import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/config/app_config.dart';
import '../models/customer_models.dart';
import '../providers/customer_provider.dart';
import 'add_customer_form.dart';

class CustomerSelectionDialog extends ConsumerStatefulWidget {
  const CustomerSelectionDialog({super.key});

  @override
  ConsumerState<CustomerSelectionDialog> createState() =>
      _CustomerSelectionDialogState();
}

class _CustomerSelectionDialogState
    extends ConsumerState<CustomerSelectionDialog> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(final BuildContext context) {
    final customersAsync = ref.watch(customersProvider);

    return Dialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
      ),
      child: Container(
        width: 600,
        height: 500,
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            // Header
            Row(
              children: <Widget>[
                const Text(
                  'Select Customer',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF0f172a),
                  ),
                ),
                const Spacer(),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                  padding: EdgeInsets.zero,
                ),
              ],
            ),
            const SizedBox(height: 16),

            // Search field
            TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Search customers...',
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: Color(0xFFe2e8f0)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: Color(0xFFe2e8f0)),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(
                    color: AppConfig.primaryColor,
                    width: 2,
                  ),
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
              ),
              onChanged: (final String value) {
                setState(() {
                  _searchQuery = value.toLowerCase();
                });
              },
            ),
            const SizedBox(height: 16),

            // Customer list
            Expanded(
              child: customersAsync.when(
                data: (final List<Customer> customers) {
                  final filteredCustomers =
                      customers.where((final Customer customer) {
                    final nameMatch = customer.displayName
                        .toLowerCase()
                        .contains(_searchQuery);
                    final phoneMatch = (customer.phone ?? '')
                        .toLowerCase()
                        .contains(_searchQuery);
                    final emailMatch = (customer.email ?? '')
                        .toLowerCase()
                        .contains(_searchQuery);
                    return nameMatch || phoneMatch || emailMatch;
                  }).toList();

                  if (filteredCustomers.isEmpty) {
                    return const Center(
                      child: Text(
                        'No customers found',
                        style: TextStyle(
                          color: Color(0xFF64748b),
                          fontSize: 16,
                        ),
                      ),
                    );
                  }

                  return ListView.builder(
                    itemCount: filteredCustomers.length,
                    itemBuilder: (final BuildContext context, final int index) {
                      final customer = filteredCustomers[index];
                      return _buildCustomerTile(customer);
                    },
                  );
                },
                loading: () => const Center(
                  child: CircularProgressIndicator(),
                ),
                error: (final Object error, final StackTrace stack) => Center(
                  child: Text(
                    'Error loading customers: $error',
                    style: const TextStyle(color: AppConfig.errorColor),
                  ),
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Action buttons
            Row(
              children: <Widget>[
                TextButton(
                  onPressed: () async {
                    final Customer? created =
                        await _showAddCustomerDialog(context);
                    if (created != null) Navigator.of(context).pop(created);
                  },
                  child: const Text('Add New'),
                ),
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Cancel'),
                ),
                const Spacer(),
                ElevatedButton(
                  onPressed: () {
                    // Clear customer selection
                    Navigator.of(context).pop();
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.grey[100],
                    foregroundColor: Colors.grey[700],
                  ),
                  child: const Text('Clear Selection'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<Customer?> _showAddCustomerDialog(
      final BuildContext parentContext) async {
    // The add-customer form handles its own controllers; no local controllers needed here.
    final result = await showDialog<Customer?>(
      context: parentContext,
      builder: (final BuildContext context) {
        return StatefulBuilder(builder: (context, setState) {
          return AlertDialog(
            title: const Text('Add Customer'),
            content: SingleChildScrollView(
              child: const AddCustomerForm(),
            ),
            actions: <Widget>[
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Cancel'),
              ),
            ],
          );
        });
      },
    );
    // no controllers to dispose
    return result;
  }

  Widget _buildCustomerTile(final Customer customer) => InkWell(
        onTap: () => Navigator.of(context).pop(customer),
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.all(12),
          margin: const EdgeInsets.only(bottom: 8),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: const Color(0xFFe2e8f0)),
          ),
          child: Row(
            children: <Widget>[
              // Customer avatar
              CircleAvatar(
                backgroundColor:
                    AppConfig.primaryColor.withAlpha((0.1 * 255).round()),
                child: Text(
                  customer.displayName.isNotEmpty
                      ? customer.displayName[0].toUpperCase()
                      : '?',
                  style: const TextStyle(
                    color: AppConfig.primaryColor,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 12),

              // Customer info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      customer.displayName,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF0f172a),
                      ),
                    ),
                    if (customer.phone != null) ...<Widget>[
                      const SizedBox(height: 2),
                      Text(
                        customer.phone!,
                        style: const TextStyle(
                          fontSize: 12,
                          color: Color(0xFF64748b),
                        ),
                      ),
                    ],
                  ],
                ),
              ),

              // Credit info
              if (customer.hasCreditLimit) ...<Widget>[
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: customer.availableCredit > 0
                        ? Colors.green.withAlpha((0.1 * 255).round())
                        : Colors.red.withAlpha((0.1 * 255).round()),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '\$${customer.availableCredit.toStringAsFixed(2)}',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: customer.availableCredit > 0
                          ? Colors.green[700]
                          : Colors.red[700],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      );
}
