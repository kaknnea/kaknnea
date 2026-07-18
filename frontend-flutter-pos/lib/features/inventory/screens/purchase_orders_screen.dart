import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../pos/models/product_models.dart';
import '../../pos/providers/product_provider.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Purchase Orders screen — Loyverse-style.
class PurchaseOrdersScreen extends ConsumerStatefulWidget {
  const PurchaseOrdersScreen({super.key});

  @override
  ConsumerState<PurchaseOrdersScreen> createState() =>
      _PurchaseOrdersScreenState();
}

class _PurchaseOrdersScreenState extends ConsumerState<PurchaseOrdersScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(purchaseOrdersProvider.notifier).loadOrders());
  }

  @override
  Widget build(BuildContext context) {
    final ordersState = ref.watch(purchaseOrdersProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Purchase Orders'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            tooltip: 'New Purchase Order',
            onPressed: () => _showNewOrderDialog(context),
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
                  Icon(Icons.local_shipping, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No purchase orders yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Create First Order'),
                    onPressed: () => _showNewOrderDialog(context),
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
              return _PurchaseOrderCard(order: order);
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Failed to load: $e')),
      ),
    );
  }

  void _showNewOrderDialog(BuildContext context) {
    final products = ref.read(productsProvider).products;
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _CreatePurchaseOrderScreen(products: products),
      ),
    );
  }
}

class _PurchaseOrderCard extends StatelessWidget {
  final PurchaseOrder order;

  const _PurchaseOrderCard({required this.order});

  Color _statusColor(PurchaseOrderStatus status) {
    switch (status) {
      case PurchaseOrderStatus.draft:
        return PosTheme.textHint;
      case PurchaseOrderStatus.sent:
        return PosTheme.accentBlue;
      case PurchaseOrderStatus.partiallyReceived:
        return PosTheme.warningAmber;
      case PurchaseOrderStatus.received:
        return PosTheme.primaryGreen;
      case PurchaseOrderStatus.cancelled:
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
              Text(
                order.orderNumber,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                  color: PosTheme.textPrimary,
                ),
              ),
              const Spacer(),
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
          const SizedBox(height: 8),
          if (order.supplierName != null) ...[
            Row(
              children: [
                Icon(Icons.business, size: 14, color: PosTheme.textHint),
                const SizedBox(width: 6),
                Text(
                  order.supplierName!,
                  style: const TextStyle(
                    fontSize: 13,
                    color: PosTheme.textSecondary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
          ],
          Row(
            children: [
              Text(
                '${order.totalItems} items',
                style: const TextStyle(
                  fontSize: 12,
                  color: PosTheme.textSecondary,
                ),
              ),
              const Spacer(),
              Text(
                '\$${order.totalCost.toStringAsFixed(2)}',
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: PosTheme.primaryGreen,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Full-screen create purchase order form.
class _CreatePurchaseOrderScreen extends ConsumerStatefulWidget {
  final List<Product> products;

  const _CreatePurchaseOrderScreen({required this.products});

  @override
  ConsumerState<_CreatePurchaseOrderScreen> createState() =>
      _CreatePurchaseOrderScreenState();
}

class _CreatePurchaseOrderScreenState
    extends ConsumerState<_CreatePurchaseOrderScreen> {
  final _orderNumberCtl = TextEditingController(
    text: 'PO-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}',
  );
  final _noteCtl = TextEditingController();
  final List<_OrderItemEntry> _items = [];

  @override
  void dispose() {
    _orderNumberCtl.dispose();
    _noteCtl.dispose();
    super.dispose();
  }

  double get _totalCost =>
      _items.fold(0.0, (sum, item) => sum + item.totalCost);

  void _addItem(Product product) {
    setState(() {
      _items.add(_OrderItemEntry(
        productId: product.id,
        productName: product.nameEn,
      ));
    });
  }

  void _submit() {
    if (_items.isEmpty) return;
    final order = PurchaseOrder(
      orderNumber: _orderNumberCtl.text.trim(),
      items: _items
          .map((i) => PurchaseOrderItem(
                productId: i.productId,
                productName: i.productName,
                quantityOrdered: i.quantity,
                unitCost: i.unitCost,
              ))
          .toList(),
      note: _noteCtl.text.isEmpty ? null : _noteCtl.text,
    );
    ref
        .read(purchaseOrdersProvider.notifier)
        .createOrder(order);
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('New Purchase Order'),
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
          // Order number
          TextField(
            controller: _orderNumberCtl,
            decoration: const InputDecoration(
              labelText: 'Order Number',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 16),

          // Add items button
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

          // Items list
          if (_items.isEmpty)
            Container(
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                color: PosTheme.backgroundPage,
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              child: const Center(
                child: Text(
                  'No items added yet',
                  style: TextStyle(color: PosTheme.textSecondary),
                ),
              ),
            )
          else
            ..._items.asMap().entries.map((entry) {
              final i = entry.key;
              final item = entry.value;
              return _OrderItemForm(
                item: item,
                onRemove: () => setState(() => _items.removeAt(i)),
                onChanged: () => setState(() {}),
              );
            }),

          const SizedBox(height: 16),

          // Total
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: PosTheme.backgroundPage,
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
            child: Row(
              children: [
                const Text(
                  'Total',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 16,
                    color: PosTheme.textPrimary,
                  ),
                ),
                const Spacer(),
                Text(
                  '\$${_totalCost.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 22,
                    color: PosTheme.primaryGreen,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Note
          TextField(
            controller: _noteCtl,
            decoration: const InputDecoration(
              labelText: 'Note (optional)',
              border: OutlineInputBorder(),
            ),
            maxLines: 3,
          ),
          const SizedBox(height: 24),

          // Submit button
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
                'Create Purchase Order',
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
                      subtitle: Text('\$${p.cost.toStringAsFixed(2)}'),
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

class _OrderItemEntry {
  final int productId;
  final String productName;
  int quantity;
  double unitCost;

  _OrderItemEntry({
    required this.productId,
    required this.productName,
    this.quantity = 1,
    this.unitCost = 0,
  });

  double get totalCost => quantity * unitCost;
}

class _OrderItemForm extends StatelessWidget {
  final _OrderItemEntry item;
  final VoidCallback onRemove;
  final VoidCallback onChanged;

  const _OrderItemForm({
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
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  item.productName,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: PosTheme.textPrimary,
                  ),
                ),
              ),
              IconButton(
                icon: const Icon(Icons.close, size: 18, color: PosTheme.errorRed),
                onPressed: onRemove,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              // Quantity
              Expanded(
                child: _NumberField(
                  label: 'Qty',
                  value: item.quantity,
                  onChanged: (v) {
                    item.quantity = v;
                    onChanged();
                  },
                ),
              ),
              const SizedBox(width: 12),
              // Unit cost
              Expanded(
                child: _NumberField(
                  label: 'Unit Cost',
                  value: item.unitCost.toInt(),
                  isCurrency: true,
                  onChanged: (v) {
                    item.unitCost = v.toDouble();
                    onChanged();
                  },
                ),
              ),
              const SizedBox(width: 12),
              Text(
                '\$${item.totalCost.toStringAsFixed(2)}',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                  color: PosTheme.primaryGreen,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NumberField extends StatelessWidget {
  final String label;
  final int value;
  final bool isCurrency;
  final ValueChanged<int> onChanged;

  const _NumberField({
    required this.label,
    required this.value,
    this.isCurrency = false,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        IconButton(
          icon: const Icon(Icons.remove_circle_outline, size: 18),
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(),
          onPressed: value > 0 ? () => onChanged(value - 1) : null,
        ),
        const SizedBox(width: 4),
        Text(
          isCurrency ? '\$$value' : '$value',
          style: const TextStyle(
            fontWeight: FontWeight.w600,
            fontSize: 14,
          ),
        ),
        const SizedBox(width: 4),
        IconButton(
          icon: const Icon(Icons.add_circle_outline, size: 18),
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(),
          onPressed: () => onChanged(value + 1),
        ),
      ],
    );
  }
}
