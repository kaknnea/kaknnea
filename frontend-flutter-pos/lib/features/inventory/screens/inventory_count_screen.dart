import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../pos/providers/product_provider.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Inventory Count screen — Loyverse-style.
///
/// Allows creating and managing inventory count sessions.
class InventoryCountScreen extends ConsumerStatefulWidget {
  const InventoryCountScreen({super.key});

  @override
  ConsumerState<InventoryCountScreen> createState() =>
      _InventoryCountScreenState();
}

class _InventoryCountScreenState extends ConsumerState<InventoryCountScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(inventoryCountsProvider.notifier).loadCounts());
  }

  @override
  Widget build(BuildContext context) {
    final countsState = ref.watch(inventoryCountsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory Count'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            tooltip: 'New Count',
            onPressed: () => _showNewCountDialog(context),
          ),
        ],
      ),
      body: countsState.when(
        data: (counts) {
          if (counts.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.assignment, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No inventory counts yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Start New Count'),
                    onPressed: () => _showNewCountDialog(context),
                  ),
                ],
              ),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: counts.length,
            itemBuilder: (context, index) {
              final count = counts[index];
              return _CountCard(
                count: count,
                onTap: () => _openCountDetail(context, count),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Failed to load: $e')),
      ),
    );
  }

  void _showNewCountDialog(BuildContext context) {
    final nameCtl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Inventory Count'),
        content: TextField(
          controller: nameCtl,
          decoration: const InputDecoration(
            labelText: 'Count Title',
            hintText: 'e.g., Monthly Count - June 2026',
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              if (nameCtl.text.trim().isEmpty) return;
              final products = ref.read(productsProvider).products;
              final count = InventoryCount(
                title: nameCtl.text.trim(),
                items: products
                    .map((p) => InventoryCountItem(
                          productId: p.id,
                          productName: p.nameEn,
                          expectedStock: p.stock.toInt(),
                          countedStock: p.stock.toInt(),
                        ))
                    .toList(),
              );
              ref.read(inventoryCountsProvider.notifier).createCount(count);
              Navigator.pop(ctx);
            },
            child: const Text('Start Count'),
          ),
        ],
      ),
    );
  }

  void _openCountDetail(BuildContext context, InventoryCount count) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _CountDetailScreen(count: count),
      ),
    );
  }
}

class _CountCard extends StatelessWidget {
  final InventoryCount count;
  final VoidCallback onTap;

  const _CountCard({required this.count, required this.onTap});

  Color _statusColor(CountStatus status) {
    switch (status) {
      case CountStatus.draft:
        return PosTheme.textHint;
      case CountStatus.inProgress:
        return PosTheme.accentBlue;
      case CountStatus.completed:
        return PosTheme.primaryGreen;
      case CountStatus.cancelled:
        return PosTheme.errorRed;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        child: InkWell(
          borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              border: Border.all(color: PosTheme.borderColor),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: _statusColor(count.status).withOpacity(0.1),
                    borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                  ),
                  child: Icon(Icons.assignment,
                      color: _statusColor(count.status), size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        count.title,
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          color: PosTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Text(
                            '${count.itemCount} items',
                            style: const TextStyle(
                              fontSize: 12,
                              color: PosTheme.textSecondary,
                            ),
                          ),
                          if (count.totalDiscrepancies > 0) ...[
                            const SizedBox(width: 12),
                            Text(
                              '${count.totalDiscrepancies} discrepancies',
                              style: const TextStyle(
                                fontSize: 12,
                                color: PosTheme.warningAmber,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _statusColor(count.status).withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    count.status.label,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: _statusColor(count.status),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CountDetailScreen extends ConsumerStatefulWidget {
  final InventoryCount count;

  const _CountDetailScreen({required this.count});

  @override
  ConsumerState<_CountDetailScreen> createState() => _CountDetailScreenState();
}

class _CountDetailScreenState extends ConsumerState<_CountDetailScreen> {
  late InventoryCount _count;
  final _searchCtl = TextEditingController();
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _count = widget.count;
    _searchCtl.addListener(() {
      setState(() => _searchQuery = _searchCtl.text.toLowerCase());
    });
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final filteredItems = _count.items.where((item) {
      if (_searchQuery.isEmpty) return true;
      return item.productName.toLowerCase().contains(_searchQuery);
    }).toList();

    final discrepancies = _count.items
        .where((item) => item.actualDiscrepancy != 0)
        .length;

    return Scaffold(
      appBar: AppBar(
        title: Text(_count.title),
        actions: [
          if (_count.status != CountStatus.completed)
            IconButton(
              icon: const Icon(Icons.check_circle_outline),
              tooltip: 'Complete Count',
              onPressed: _count.items.any((i) => i.countedStock != i.expectedStock)
                  ? () => _completeCount()
                  : null,
            ),
        ],
      ),
      body: Column(
        children: [
          // Summary bar
          Container(
            padding: const EdgeInsets.all(16),
            color: Colors.white,
            child: Row(
              children: [
                _SummaryChip(
                    icon: Icons.inventory_2,
                    label: '${_count.itemCount} items'),
                const SizedBox(width: 12),
                _SummaryChip(
                    icon: Icons.warning_amber_rounded,
                    label: '$discrepancies discrepancies',
                    color: discrepancies > 0
                        ? PosTheme.warningAmber
                        : PosTheme.primaryGreen),
                const Spacer(),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: PosTheme.primaryGreenLight,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _count.status.label,
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: PosTheme.primaryGreen,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // Search
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: 'Search items...',
                prefixIcon: const Icon(Icons.search, size: 20),
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius:
                      BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
                isDense: true,
              ),
            ),
          ),

          // Items list
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: filteredItems.length,
              itemBuilder: (context, index) {
                final item = filteredItems[index];
                final hasDiscrepancy = item.actualDiscrepancy != 0;
                return _CountItemCard(
                  item: item,
                  hasDiscrepancy: hasDiscrepancy,
                  isEditable: _count.status != CountStatus.completed,
                  onUpdate: (newCounted) {
                    setState(() {
                      final idx = _count.items.indexOf(item);
                      _count.items[idx] = InventoryCountItem(
                        productId: item.productId,
                        productName: item.productName,
                        expectedStock: item.expectedStock,
                        countedStock: newCounted,
                      );
                    });
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  void _completeCount() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Complete Inventory Count'),
        content: Text(
            'This will update stock levels for ${_count.items.where((i) => i.actualDiscrepancy != 0).length} items with discrepancies. Continue?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              final updated = InventoryCount(
                id: _count.id,
                title: _count.title,
                status: CountStatus.completed,
                items: _count.items,
                createdAt: _count.createdAt,
                completedAt: DateTime.now(),
              );
              ref
                  .read(inventoryCountsProvider.notifier)
                  .updateCount(updated);
              Navigator.pop(ctx);
              Navigator.pop(context);
            },
            child: const Text('Complete'),
          ),
        ],
      ),
    );
  }
}

class _SummaryChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color? color;

  const _SummaryChip({
    required this.icon,
    required this.label,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final c = color ?? PosTheme.textSecondary;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: c),
        const SizedBox(width: 4),
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: c,
          ),
        ),
      ],
    );
  }
}

class _CountItemCard extends StatelessWidget {
  final InventoryCountItem item;
  final bool hasDiscrepancy;
  final bool isEditable;
  final void Function(int newCounted) onUpdate;

  const _CountItemCard({
    required this.item,
    required this.hasDiscrepancy,
    required this.isEditable,
    required this.onUpdate,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(
          color: hasDiscrepancy
              ? PosTheme.warningAmber.withOpacity(0.5)
              : PosTheme.borderColor,
        ),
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
                Row(
                  children: [
                    Text(
                      'Expected: ${item.expectedStock}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: PosTheme.textSecondary,
                      ),
                    ),
                    if (hasDiscrepancy) ...[
                      const SizedBox(width: 12),
                      Text(
                        'Δ ${item.actualDiscrepancy > 0 ? '+' : ''}${item.actualDiscrepancy}',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: item.actualDiscrepancy > 0
                              ? PosTheme.primaryGreen
                              : PosTheme.errorRed,
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          if (isEditable)
            Row(
              children: [
                _QtyButton(
                  icon: Icons.remove_circle_outline,
                  onTap: item.countedStock > 0
                      ? () => onUpdate(item.countedStock - 1)
                      : null,
                ),
                const SizedBox(width: 8),
                Text(
                  '${item.countedStock}',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: PosTheme.textPrimary,
                  ),
                ),
                const SizedBox(width: 8),
                _QtyButton(
                  icon: Icons.add_circle_outline,
                  onTap: () => onUpdate(item.countedStock + 1),
                ),
              ],
            )
          else
            Text(
              '${item.countedStock}',
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: PosTheme.textPrimary,
              ),
            ),
        ],
      ),
    );
  }
}

class _QtyButton extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;

  const _QtyButton({required this.icon, this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: PosTheme.backgroundPage,
      borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
      child: InkWell(
        borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(4),
          child: Icon(icon, size: 20, color: PosTheme.textSecondary),
        ),
      ),
    );
  }
}
