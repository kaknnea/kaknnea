import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/customer_models.dart';
import '../providers/customer_provider.dart';

class AddCustomerForm extends ConsumerStatefulWidget {
  const AddCustomerForm({super.key});

  @override
  ConsumerState<AddCustomerForm> createState() => _AddCustomerFormState();
}

class _AddCustomerFormState extends ConsumerState<AddCustomerForm> {
  late final TextEditingController _nameEnController;
  late final TextEditingController _nameKmController;
  late final TextEditingController _phoneController;
  late final TextEditingController _emailController;
  late final TextEditingController _creditLimitController;
  String _selectedType = 'INDIVIDUAL';

  @override
  void initState() {
    super.initState();
    _nameEnController = TextEditingController();
    _nameKmController = TextEditingController();
    _phoneController = TextEditingController();
    _emailController = TextEditingController();
    _creditLimitController = TextEditingController();
  }

  @override
  void dispose() {
    _nameEnController.dispose();
    _nameKmController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _creditLimitController.dispose();
    super.dispose();
  }

  Future<void> _onCreate() async {
    final CreateCustomerRequest request = CreateCustomerRequest(
      type: _selectedType,
      nameEn: _nameEnController.text.isNotEmpty ? _nameEnController.text : null,
      nameKm: _nameKmController.text.isNotEmpty ? _nameKmController.text : null,
      phone: _phoneController.text.isNotEmpty ? _phoneController.text : null,
      email: _emailController.text.isNotEmpty ? _emailController.text : null,
      creditLimit: _creditLimitController.text.isNotEmpty
          ? double.tryParse(_creditLimitController.text)
          : null,
    );

    try {
      final Customer created =
          await ref.read(customersProvider.notifier).addCustomer(request);
      if (mounted) {
        Navigator.of(context).pop(created);
      }
    } on Exception catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to create customer: $e')),
        );
      }
    }
  }

  @override
  Widget build(final BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          TextField(
            key: const Key('customer_name_en'),
            controller: _nameEnController,
            decoration: const InputDecoration(labelText: 'Name (EN)'),
          ),
          TextField(
            key: const Key('customer_name_km'),
            controller: _nameKmController,
            decoration: const InputDecoration(labelText: 'Name (KM)'),
          ),
          TextField(
            key: const Key('customer_phone'),
            controller: _phoneController,
            decoration: const InputDecoration(labelText: 'Phone'),
          ),
          TextField(
            key: const Key('customer_email'),
            controller: _emailController,
            decoration: const InputDecoration(labelText: 'Email'),
          ),
          TextField(
            key: const Key('customer_credit_limit'),
            controller: _creditLimitController,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'Credit Limit'),
          ),
          const SizedBox(height: 8),
          Row(
            children: <Widget>[
              const Text('Type:'),
              const SizedBox(width: 12),
              DropdownButton<String>(
                value: _selectedType,
                items: const [
                  DropdownMenuItem(
                    value: 'INDIVIDUAL',
                    child: Text('INDIVIDUAL'),
                  ),
                  DropdownMenuItem(
                    value: 'BUSINESS',
                    child: Text('BUSINESS'),
                  ),
                ],
                onChanged: (final String? v) {
                  if (v == null) return;
                  setState(() {
                    _selectedType = v;
                  });
                },
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: <Widget>[
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Cancel'),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                onPressed: _onCreate,
                child: const Text('Create'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
