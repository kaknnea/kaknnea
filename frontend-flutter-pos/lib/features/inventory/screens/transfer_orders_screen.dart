import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../pos/models/product_models.dart';
import '../../pos/providers/product_provider.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Transfer Orders screen — Loyverse-style.
///
/// Allows transferring stock between store locations.
class TransferOrdersScreen extends ConsumerStatefulWidget {
  const TransferOrdersScreen({super.key});

  @override
  ConsumerState<TransferOrdersScreen> createState() =>
      _TransferOrdersScreenState();
}

class _TransferOrdersScreenState extends ConsumerState<TransferOrdersScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(transferOrdersProvider.notifier).loadOrders());
  }

  @override
  Widget build(BuildContext context) {
    final ordersState = ref.watch(transferOrdersProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Transfer Orders'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            tooltip: 'New Transfer',
            onPressed: () => _showNewTransferDialog(context),
          ),
        ],
      ),
      body: ordersState.when(
        data: (orders) {
          if (orders.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.swap_horiz, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No transfer orders yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Create First Transfer'),
                    onPressed: () => _showNewTransferDialog(context),
                  ),
                ],
              ),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: orders.length,
            itemBuilder: (context, index) {
              final order = orders[index];
              return _TransferOrderCard(order: order);
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Failed to load: $e')),
      ),
    );
  }

  void _showNewTransferDialog(BuildContext context) {
    final products = ref.read(productsProvider).products;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _CreateTransferScreen(products: products),
      ),
    );
  }
}

class _TransferOrderCard extends StatelessWidget {
  final TransferOrder order;

  const _TransferOrderCard({required this.order});

  Color _statusColor(TransferOrderStatus status) {
    switch (status) {
      case TransferOrderStatus.draft:
        return PosTheme.textHint;
      case TransferOrderStatus.inTransit:
        return PosTheme.accentBlue;
      case TransferOrderStatus.received:
        return PosTheme.primaryGreen;
      case TransferOrderStatus.cancelled:
        return PosTheme.errorRed;
    }
  }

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
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order.transferNumber,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 15,
                    color: PosTheme.textPrimary,
                  ),
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: _statusColor(order.status).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  order.status.label,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: _statusColor(order.status),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: PosTheme.backgroundPage,
                  borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                ),
                child: Text(
                  order.fromLocation,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: PosTheme.textSecondary,
                  ),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 8),
                child: Icon(Icons.arrow_forward, size: 16, color: PosTheme.textHint),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: PosTheme.primaryGreenLight,
                  borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                ),
                child: Text(
                  order.toLocation,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: PosTheme.primaryGreen,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                '${order.totalItems} items',
                style: const TextStyle(
                  fontSize: 12,
                  color: PosTheme.textSecondary,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CreateTransferScreen extends ConsumerStatefulWidget {
  final List<Product> products;

  const _CreateTransferScreen({required this.products});

  @override
  ConsumerState<_CreateTransferScreen> createState() =>
      _CreateTransferScreenState();
}

class _CreateTransferScreenState extends ConsumerState<_CreateTransferScreen> {
  final _transferNumberCtl = TextEditingController(
    text: 'TR-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}',
  );
  final _noteCtl = TextEditingController();
  final List<_TransferItemEntry> _items = [];
  String _fromLocation = 'Main Store';
  String _toLocation = 'Warehouse B';

  static const _locations = ['Main Store', 'Warehouse B', 'Warehouse C', 'Pop-up Store'];

  @override
  void dispose() {
    _transferNumberCtl.dispose();
    _noteCtl.dispose();
    super.dispose();
  }

  void _addItem(Product product) {
    setState(() {
      _items.add(_TransferItemEntry(
        productId: product.id,
        productName: product.nameEn,
        maxStock: product.stock.toInt(),
      ));
    });
  }

  void _submit() {
    if (_items.isEmpty) return;
    if (_fromLocation == _toLocation) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Source and destination must be different')),
      );
      return;
    }
    final order = TransferOrder(
      transferNumber: _transferNumberCtl.text.trim(),
      fromLocation: _fromLocation,
      toLocation: _toLocation,
      items: _items
          .map((i) => TransferOrderItem(
                productId: i.productId,
                productName: i.productName,
                quantity: i.quantity,
              ))
          .toList(),
      note: _noteCtl.text.isEmpty ? null : _noteCtl.text,
    );
    ref.read(transferOrdersProvider.notifier).createOrder(order);
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('New Transfer Order'),
        actions: [
          TextButton(
            onPressed: _items.isEmpty ? null : _submit,
            child: const Text('Save', style: TextStyle(fontWeight: FontWeight.w600)),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Transfer number
          TextField(
            controller: _transferNumberCtl,
            decoration: const InputDecoration(
              labelText: 'Transfer Number',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 16),

          // Locations
          Row(
            children: [
              Expanded(
                child: _LocationDropdown(
                  label: 'From',
                  value: _fromLocation,
                  locations: _locations.where((l) => l != _toLocation).toList(),
                  onChanged: (v) => setState(() => _fromLocation = v!),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 8),
                child: Icon(Icons.arrow_forward, color: PosTheme.textHint),
              ),
              Expanded(
                child: _LocationDropdown(
                  label: 'To',
                  value: _toLocation,
                  locations: _locations.where((l) => l != _fromLocation).toList(),
                  onChanged: (v) => setState(() => _toLocation = v!),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Items
          Row(
            children: [
              const Text(
                'Items',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  fontSize: 16,
                  color: PosTheme.textPrimary,
                ),
              ),
              const Spacer(),
              TextButton.icon(
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add Item'),
                onPressed: () => _showProductPicker(),
              ),
            ],
          ),
          const SizedBox(height: 8),

          if (_items.isEmpty)
            Container(
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                color: PosTheme.backgroundPage,
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              child: const Center(
                child: Text(
                  'No items to transfer',
                  style: TextStyle(color: PosTheme.textSecondary),
                ),
              ),
            )
          else
            ..._items.map((item) => _TransferItemCard(
                  item: item,
                  onRemove: () => setState(() => _items.remove(item)),
                  onChanged: () => setState(() {}),
                )),

          const SizedBox(height: 16),

          TextField(
            controller: _noteCtl,
            decoration: const InputDecoration(
              labelText: 'Note (optional)',
              border: OutlineInputBorder(),
            ),
            maxLines: 2,
          ),
          const SizedBox(height: 24),

          SizedBox(
            height: 52,
            child: ElevatedButton(
              onPressed: _items.isEmpty ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.primaryGreen,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
              child: const Text(
                'Create Transfer Order',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showProductPicker() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Select Product'),
        content: SizedBox(
          width: 300,
          child: ListView(
            shrinkWrap: true,
            children: widget.products
                .where((p) => !_items.any((i) => i.productId == p.id))
                .map((p) => ListTile(
                      title: Text(p.nameEn),
                      subtitle: Text('Stock: ${p.stock.toInt()}'),
                      onTap: () {
                        _addItem(p);
                        Navigator.pop(ctx);
                      },
                    ))
                .toList(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
        ],
      ),
    );
  }
}

class _LocationDropdown extends StatelessWidget {
  final String label;
  final String value;
  final List<String> locations;
  final ValueChanged<String?> onChanged;

  const _LocationDropdown({
    required this.label,
    required this.value,
    required this.locations,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return DropdownButtonFormField<String>(
      value: value,
      decoration: InputDecoration(
        labelText: label,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      ),
      items: locations
          .map((l) => DropdownMenuItem(value: l, child: Text(l)))
          .toList(),
      onChanged: onChanged,
    );
  }
}

class _TransferItemEntry {
  final int productId;
  final String productName;
  int quantity;
  final int maxStock;

  _TransferItemEntry({
    required this.productId,
    required this.productName,
    this.quantity = 1,
    required this.maxStock,
  });
}

class _TransferItemCard extends StatelessWidget {
  final _TransferItemEntry item;
  final VoidCallback onRemove;
  final VoidCallback onChanged;

  const _TransferItemCard({
    required this.item,
    required this.onRemove,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.productName,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: PosTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Available: ${item.maxStock}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: PosTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          Row(
            children: [
              IconButton(
                icon: const Icon(Icons.remove_circle_outline, size: 20),
                onPressed: item.quantity > 1
                    ? () {
                        item.quantity--;
                        onChanged();
                      }
                    : null,
              ),
              Text(
                '${item.quantity}',
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
              IconButton(
                icon: const Icon(Icons.add_circle_outline, size: 20),
                onPressed: item.quantity < item.maxStock
                    ? () {
                        item.quantity++;
                        onChanged();
                      }
                    : null,
              ),
              const SizedBox(width: 4),
              IconButton(
                icon: const Icon(Icons.close, size: 18, color: PosTheme.errorRed),
                onPressed: onRemove,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
