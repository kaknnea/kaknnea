import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Suppliers management screen — Loyverse-style.
class SuppliersScreen extends ConsumerStatefulWidget {
  const SuppliersScreen({super.key});

  @override
  ConsumerState<SuppliersScreen> createState() => _SuppliersScreenState();
}

class _SuppliersScreenState extends ConsumerState<SuppliersScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(suppliersProvider.notifier).loadSuppliers());
  }

  @override
  Widget build(BuildContext context) {
    final suppliersState = ref.watch(suppliersProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Suppliers'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            tooltip: 'Add Supplier',
            onPressed: () => _showSupplierForm(context, null),
          ),
        ],
      ),
      body: suppliersState.when(
        data: (suppliers) {
          if (suppliers.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.business, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No suppliers yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Add First Supplier'),
                    onPressed: () => _showSupplierForm(context, null),
                  ),
                ],
              ),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: suppliers.length,
            itemBuilder: (context, index) {
              final supplier = suppliers[index];
              return _SupplierCard(
                supplier: supplier,
                onTap: () => _showSupplierForm(context, supplier),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Failed to load: $e')),
      ),
    );
  }

  void _showSupplierForm(BuildContext context, Supplier? existing) {
    final nameCtl = TextEditingController(text: existing?.name ?? '');
    final contactCtl =
        TextEditingController(text: existing?.contactPerson ?? '');
    final emailCtl = TextEditingController(text: existing?.email ?? '');
    final phoneCtl = TextEditingController(text: existing?.phone ?? '');
    final addressCtl = TextEditingController(text: existing?.address ?? '');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(existing != null ? 'Edit Supplier' : 'Add Supplier'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtl,
                decoration: const InputDecoration(
                  labelText: 'Supplier Name *',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: contactCtl,
                decoration: const InputDecoration(
                  labelText: 'Contact Person',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: emailCtl,
                decoration: const InputDecoration(
                  labelText: 'Email',
                  border: OutlineInputBorder(),
                ),
                keyboardType: TextInputType.emailAddress,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: phoneCtl,
                decoration: const InputDecoration(
                  labelText: 'Phone',
                  border: OutlineInputBorder(),
                ),
                keyboardType: TextInputType.phone,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: addressCtl,
                decoration: const InputDecoration(
                  labelText: 'Address',
                  border: OutlineInputBorder(),
                ),
                maxLines: 2,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              if (nameCtl.text.trim().isEmpty) return;
              final supplier = Supplier(
                id: existing?.id,
                name: nameCtl.text.trim(),
                contactPerson:
                    contactCtl.text.isEmpty ? null : contactCtl.text.trim(),
                email: emailCtl.text.isEmpty ? null : emailCtl.text.trim(),
                phone: phoneCtl.text.isEmpty ? null : phoneCtl.text.trim(),
                address:
                    addressCtl.text.isEmpty ? null : addressCtl.text.trim(),
              );
              if (existing != null) {
                ref
                    .read(suppliersProvider.notifier)
                    .updateSupplier(supplier);
              } else {
                ref
                    .read(suppliersProvider.notifier)
                    .createSupplier(supplier);
              }
              Navigator.pop(ctx);
            },
            child: Text(existing != null ? 'Update' : 'Add'),
          ),
        ],
      ),
    );
  }
}

class _SupplierCard extends StatelessWidget {
  final Supplier supplier;
  final VoidCallback onTap;

  const _SupplierCard({required this.supplier, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        onTap: onTap,
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: PosTheme.accentBlueLight,
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              child: const Icon(Icons.business,
                  color: PosTheme.accentBlue, size: 22),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    supplier.name,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 15,
                      color: PosTheme.textPrimary,
                    ),
                  ),
                  if (supplier.contactPerson != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      supplier.contactPerson!,
                      style: const TextStyle(
                        fontSize: 13,
                        color: PosTheme.textSecondary,
                      ),
                    ),
                  ],
                  if (supplier.email != null || supplier.phone != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      [supplier.email, supplier.phone]
                          .where((e) => e != null)
                          .join(' | '),
                      style: const TextStyle(
                        fontSize: 12,
                        color: PosTheme.textHint,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: PosTheme.textHint),
          ],
        ),
      ),
    );
  }
}
