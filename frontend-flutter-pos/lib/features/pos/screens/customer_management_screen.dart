import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/services/api_service.dart';
import '../models/customer_models.dart';
import '../providers/customer_provider.dart';
import '../services/customer_service.dart';

/// Full customer management screen — Loyverse-inspired.
///
/// Features:
/// - List/search customers with credit balance indicators
/// - Create / Edit / Delete customers
/// - Tap customer to view detail screen with purchase history & credit ledger
/// - Add customer to current POS sale (via callback)
class CustomerManagementScreen extends ConsumerStatefulWidget {
  /// Optional callback when a customer is selected for the POS sale.
  final void Function(Customer)? onCustomerSelected;

  const CustomerManagementScreen({super.key, this.onCustomerSelected});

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
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    await ref
        .read(customerProvider.notifier)
        .load(query: _searchCtl.text.trim());
  }

  void _search(String query) {
    ref.read(customerProvider.notifier).load(query: query.trim());
  }

  void _showCreateForm() {
    _showCustomerForm(context);
  }

  Future<void> _deleteCustomer(Customer customer) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Customer'),
        content: Text(
            'Remove "${customer.resolvedDisplayName}" from customer base?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: PosTheme.errorRed),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirm == true) {
      try {
        final service = ref.read(customerServiceProvider);
        await service.deleteCustomer(customer.id);
        _refresh();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('"${customer.resolvedDisplayName}" deleted'),
              backgroundColor: PosTheme.successGreen,
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Delete failed: $e'),
              backgroundColor: PosTheme.errorRed,
            ),
          );
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(customerProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Customers'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _refresh,
          ),
          IconButton(
            onPressed: _showCreateForm,
            icon: const Icon(Icons.person_add_alt_1),
          ),
        ],
      ),
      body: Column(
        children: [
          // Search bar
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            color: PosTheme.backgroundCard,
            child: TextField(
              controller: _searchCtl,
              onChanged: (v) => _search(v),
              decoration: InputDecoration(
                hintText: 'Search by name, phone or email...',
                prefixIcon: const Icon(Icons.search, size: 20),
                suffixIcon: _searchCtl.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear, size: 18),
                        onPressed: () {
                          _searchCtl.clear();
                          _search('');
                        },
                      )
                    : null,
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                contentPadding:
                    const EdgeInsets.symmetric(vertical: 0, horizontal: 12),
                isDense: true,
              ),
              style: const TextStyle(fontSize: 14),
            ),
          ),
          // List
          Expanded(
            child: state.loading
                ? const Center(child: CircularProgressIndicator())
                : state.error != null
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.error_outline,
                                color: PosTheme.errorRed, size: 40),
                            const SizedBox(height: 12),
                            Text(state.error!),
                            const SizedBox(height: 12),
                            OutlinedButton.icon(
                              onPressed: _refresh,
                              icon: const Icon(Icons.refresh),
                              label: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : state.customers.isEmpty
                        ? Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.people_outline,
                                    size: 48, color: PosTheme.textHint),
                                const SizedBox(height: 12),
                                const Text('No customers found',
                                    style: TextStyle(
                                        color: PosTheme.textSecondary,
                                        fontSize: 16)),
                                const SizedBox(height: 4),
                                const Text('Tap + to add a new customer',
                                    style: TextStyle(
                                        color: PosTheme.textHint,
                                        fontSize: 13)),
                              ],
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _refresh,
                            child: ListView.builder(
                              padding: const EdgeInsets.all(12),
                              itemCount: state.customers.length,
                              itemBuilder: (context, index) {
                                final c = state.customers[index];
                                return _CustomerListTile(
                                  customer: c,
                                  onTap: () => _openCustomerDetail(c),
                                  onSelect: widget.onCustomerSelected != null
                                      ? () {
                                          widget.onCustomerSelected!(c);
                                          Navigator.of(context).pop();
                                        }
                                      : null,
                                  onLongPress: () => _deleteCustomer(c),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showCreateForm,
        icon: const Icon(Icons.add),
        label: const Text('Add Customer'),
        backgroundColor: PosTheme.primaryGreen,
        foregroundColor: Colors.white,
      ),
    );
  }

  void _openCustomerDetail(Customer customer) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _CustomerDetailScreen(customerId: customer.id),
      ),
    );
  }

  Future<void> _showCustomerForm(
    BuildContext context, {
    Customer? customer,
  }) async {
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => _CustomerFormScreen(customer: customer),
      ),
    );
    if (result == true) _refresh();
  }
}

/// Styled customer list tile with credit info.
class _CustomerListTile extends StatelessWidget {
  final Customer customer;
  final VoidCallback onTap;
  final VoidCallback? onSelect;
  final VoidCallback? onLongPress;

  const _CustomerListTile({
    required this.customer,
    required this.onTap,
    this.onSelect,
    this.onLongPress,
  });

  @override
  Widget build(BuildContext context) {
    final c = customer;
    final hasCredit = c.creditBalance > 0;
    final isOverdue = c.overdue;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(
          color: isOverdue
              ? PosTheme.errorRed.withOpacity(0.3)
              : PosTheme.borderColor,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        onTap: onTap,
        onLongPress: onLongPress,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              // Avatar
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: isOverdue
                      ? PosTheme.errorRed.withOpacity(0.1)
                      : PosTheme.primaryGreen.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  isOverdue ? Icons.warning_amber : Icons.person,
                  color: isOverdue ? PosTheme.errorRed : PosTheme.primaryGreen,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              // Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      c.resolvedDisplayName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        if (c.phone != null && c.phone!.isNotEmpty)
                          Text(c.phone!,
                              style: const TextStyle(
                                  fontSize: 12, color: PosTheme.textSecondary)),
                        if (c.phone != null &&
                            c.phone!.isNotEmpty &&
                            c.email != null &&
                            c.email!.isNotEmpty)
                          const Text(' · ',
                              style: TextStyle(
                                  fontSize: 12, color: PosTheme.textHint)),
                        if (c.email != null && c.email!.isNotEmpty)
                          Text(c.email!,
                              style: const TextStyle(
                                  fontSize: 12, color: PosTheme.textSecondary)),
                      ],
                    ),
                  ],
                ),
              ),
              // Credit badge
              if (hasCredit)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: isOverdue
                        ? PosTheme.errorRed.withOpacity(0.1)
                        : PosTheme.warningAmber.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '\$${c.creditBalance.toStringAsFixed(0)}',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color:
                          isOverdue ? PosTheme.errorRed : PosTheme.warningAmber,
                    ),
                  ),
                ),
              if (onSelect != null) ...[
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: onSelect,
                  style: ElevatedButton.styleFrom(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    backgroundColor: PosTheme.primaryGreen,
                    foregroundColor: Colors.white,
                    textStyle: const TextStyle(
                        fontSize: 12, fontWeight: FontWeight.w600),
                    minimumSize: Size.zero,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                    ),
                  ),
                  child: const Text('Select'),
                ),
              ],
              if (onSelect == null)
                const Padding(
                  padding: EdgeInsets.only(left: 4),
                  child: Icon(Icons.chevron_right,
                      size: 18, color: PosTheme.textHint),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Full-screen customer form (create / edit).
class _CustomerFormScreen extends ConsumerStatefulWidget {
  final Customer? customer;

  const _CustomerFormScreen({this.customer});

  @override
  ConsumerState<_CustomerFormScreen> createState() =>
      _CustomerFormScreenState();
}

class _CustomerFormScreenState extends ConsumerState<_CustomerFormScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtl;
  late final TextEditingController _phoneCtl;
  late final TextEditingController _emailCtl;
  late final TextEditingController _addressCtl;
  late final TextEditingController _creditCtl;
  late final TextEditingController _notesCtl;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final c = widget.customer;
    _nameCtl = TextEditingController(
        text: c?.displayName.isNotEmpty == true
            ? c!.displayName
            : c?.nameEn ?? '');
    _phoneCtl = TextEditingController(text: c?.phone ?? '');
    _emailCtl = TextEditingController(text: c?.email ?? '');
    _addressCtl = TextEditingController(text: c?.address ?? '');
    _creditCtl = TextEditingController(
        text: c != null ? c.creditLimit.toStringAsFixed(2) : '0');
    _notesCtl = TextEditingController(text: c?.notes ?? '');
  }

  @override
  void dispose() {
    _nameCtl.dispose();
    _phoneCtl.dispose();
    _emailCtl.dispose();
    _addressCtl.dispose();
    _creditCtl.dispose();
    _notesCtl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final payload = CreateCustomerRequest(
        nameEn: _nameCtl.text.trim(),
        displayName: _nameCtl.text.trim(),
        phone: _phoneCtl.text.trim().isEmpty ? null : _phoneCtl.text.trim(),
        email: _emailCtl.text.trim().isEmpty ? null : _emailCtl.text.trim(),
        address:
            _addressCtl.text.trim().isEmpty ? null : _addressCtl.text.trim(),
        notes: _notesCtl.text.trim().isEmpty ? null : _notesCtl.text.trim(),
        type: 'WALK_IN',
        status: 'ACTIVE',
        creditLimit: double.tryParse(_creditCtl.text.trim()) ?? 0,
      );
      if (widget.customer == null) {
        await ref.read(customerProvider.notifier).create(payload);
      } else {
        await ref
            .read(customerProvider.notifier)
            .update(widget.customer!.id, payload);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(widget.customer == null
                ? 'Customer created'
                : 'Customer updated'),
            backgroundColor: PosTheme.successGreen,
          ),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to save: $e'),
            backgroundColor: PosTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.customer != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(isEdit ? 'Edit Customer' : 'New Customer'),
        actions: [
          TextButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Save'),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextFormField(
              controller: _nameCtl,
              decoration: const InputDecoration(
                labelText: 'Customer Name *',
                border: OutlineInputBorder(),
              ),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phoneCtl,
              decoration: const InputDecoration(
                labelText: 'Phone',
                hintText: '+855 12 345 678',
                border: OutlineInputBorder(),
              ),
              keyboardType: TextInputType.phone,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _emailCtl,
              decoration: const InputDecoration(
                labelText: 'Email',
                hintText: 'customer@example.com',
                border: OutlineInputBorder(),
              ),
              keyboardType: TextInputType.emailAddress,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _addressCtl,
              decoration: const InputDecoration(
                labelText: 'Address',
                border: OutlineInputBorder(),
              ),
              maxLines: 2,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _creditCtl,
              decoration: const InputDecoration(
                labelText: 'Credit Limit (\$)',
                border: OutlineInputBorder(),
              ),
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _notesCtl,
              decoration: const InputDecoration(
                labelText: 'Notes',
                border: OutlineInputBorder(),
              ),
              maxLines: 2,
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton.icon(
                onPressed: _saving ? null : _save,
                icon: _saving
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.save),
                label: Text(_saving
                    ? 'Saving...'
                    : (isEdit ? 'Update Customer' : 'Create Customer')),
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.primaryGreen,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Customer detail screen with purchase history and credit info.
class _CustomerDetailScreen extends ConsumerStatefulWidget {
  final int customerId;

  const _CustomerDetailScreen({required this.customerId});

  @override
  ConsumerState<_CustomerDetailScreen> createState() =>
      _CustomerDetailScreenState();
}

class _CustomerDetailScreenState extends ConsumerState<_CustomerDetailScreen> {
  Customer? _customer;
  List<Map<String, dynamic>> _history = [];
  Map<String, dynamic>? _ledger;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    Future.microtask(_load);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = ref.read(apiServiceProvider);
      final c = await api
          .get<Map<String, dynamic>>('/api/customers/${widget.customerId}');
      final h = await api
          .get<List<dynamic>>('/api/customers/${widget.customerId}/history');
      Map<String, dynamic>? l;
      try {
        l = await api.get<Map<String, dynamic>>(
            '/api/customers/${widget.customerId}/credit-ledger');
      } catch (_) {}

      setState(() {
        _customer = Customer.fromJson(c);
        _history = h.cast<Map<String, dynamic>>();
        _ledger = l;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_customer?.resolvedDisplayName ?? 'Customer'),
        actions: [
          if (_customer != null)
            IconButton(
              icon: const Icon(Icons.edit),
              onPressed: () async {
                final result = await Navigator.of(context).push<bool>(
                  MaterialPageRoute(
                    builder: (_) => _CustomerFormScreen(customer: _customer),
                  ),
                );
                if (result == true) _load();
              },
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      _buildInfoCard(),
                      const SizedBox(height: 16),
                      if (_ledger != null) _buildCreditCard(),
                      const SizedBox(height: 16),
                      _buildHistorySection(),
                    ],
                  ),
                ),
    );
  }

  Widget _buildInfoCard() {
    final c = _customer!;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(color: PosTheme.borderColor),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: PosTheme.primaryGreen.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.person,
                      color: PosTheme.primaryGreen, size: 26),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c.resolvedDisplayName,
                          style: const TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 18)),
                      if (c.phone != null || c.email != null)
                        Text(
                          [c.phone, c.email].whereType<String>().join(' · '),
                          style: const TextStyle(
                              fontSize: 13, color: PosTheme.textSecondary),
                        ),
                    ],
                  ),
                ),
              ],
            ),
            if (c.address != null && c.address!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text('📍 ${c.address}',
                  style: const TextStyle(
                      fontSize: 13, color: PosTheme.textSecondary)),
            ],
            if (c.notes != null && c.notes!.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text('📝 ${c.notes}',
                  style: const TextStyle(
                      fontSize: 13,
                      color: PosTheme.textSecondary,
                      fontStyle: FontStyle.italic)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildCreditCard() {
    final balance = (_ledger!['creditBalance'] as num?)?.toDouble() ??
        _customer!.creditBalance;
    final limit = _customer!.creditLimit;
    final usagePercent = limit > 0 ? (balance / limit * 100) : 0;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        side: BorderSide(color: PosTheme.borderColor),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.credit_card, size: 20, color: PosTheme.warningAmber),
                SizedBox(width: 8),
                Text('Credit Account',
                    style:
                        TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Balance',
                    style:
                        TextStyle(fontSize: 13, color: PosTheme.textSecondary)),
                Text('\$${balance.toStringAsFixed(2)}',
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 18,
                      color: balance > 0
                          ? (balance > limit * 0.8
                              ? PosTheme.errorRed
                              : PosTheme.warningAmber)
                          : PosTheme.successGreen,
                    )),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Limit: \$${limit.toStringAsFixed(2)}',
                    style: const TextStyle(
                        fontSize: 12, color: PosTheme.textHint)),
                Text('${usagePercent.toStringAsFixed(0)}% used',
                    style: const TextStyle(
                        fontSize: 12, color: PosTheme.textHint)),
              ],
            ),
            if (limit > 0) ...[
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: (usagePercent / 100).clamp(0.0, 1.0),
                  backgroundColor: PosTheme.dividerColor,
                  color: usagePercent > 80
                      ? PosTheme.errorRed
                      : usagePercent > 50
                          ? PosTheme.warningAmber
                          : PosTheme.successGreen,
                  minHeight: 6,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildHistorySection() {
    if (_history.isEmpty) {
      return const Card(
        elevation: 0,
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Center(
            child: Text('No purchase history',
                style: TextStyle(color: PosTheme.textSecondary)),
          ),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.only(bottom: 8),
          child: Text('Purchase History',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
        ),
        ..._history.map((sale) {
          final id = sale['saleId'] ?? sale['id'];
          final total = (sale['grandTotal'] as num?)?.toDouble() ?? 0;
          final status = sale['status'] as String? ?? '';
          final date = sale['createdAt'] as String? ?? '';
          return Card(
            margin: const EdgeInsets.only(bottom: 6),
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
              side: BorderSide(color: PosTheme.borderColor),
            ),
            child: ListTile(
              dense: true,
              title: Text('Sale #$id',
                  style: const TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text(
                  '${date.length >= 10 ? date.substring(0, 10) : date} · $status'),
              trailing: Text('\$${total.toStringAsFixed(2)}',
                  style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: PosTheme.primaryGreen)),
            ),
          );
        }),
      ],
    );
  }
}
