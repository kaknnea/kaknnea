import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Inventory Valuation Report screen — Loyverse-style.
///
/// Shows total inventory value broken down by product.
class InventoryValuationScreen extends ConsumerStatefulWidget {
  const InventoryValuationScreen({super.key});

  @override
  ConsumerState<InventoryValuationScreen> createState() =>
      _InventoryValuationScreenState();
}

class _InventoryValuationScreenState
    extends ConsumerState<InventoryValuationScreen> {
  String _sortBy = 'value';
  bool _sortAsc = false;

  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(inventoryValuationProvider.notifier).loadReport());
  }

  @override
  Widget build(BuildContext context) {
    final reportState = ref.watch(inventoryValuationProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory Valuation'),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.sort),
            onSelected: (val) {
              setState(() {
                if (_sortBy == val) {
                  _sortAsc = !_sortAsc;
                } else {
                  _sortBy = val;
                  _sortAsc = false;
                }
              });
            },
            itemBuilder: (_) => [
              PopupMenuItem(
                value: 'name',
                child: Row(
                  children: [
                    if (_sortBy == 'name') const Icon(Icons.check, size: 18),
                    const SizedBox(width: 8),
                    const Text('Sort by Name'),
                  ],
                ),
              ),
              PopupMenuItem(
                value: 'value',
                child: Row(
                  children: [
                    if (_sortBy == 'value') const Icon(Icons.check, size: 18),
                    const SizedBox(width: 8),
                    const Text('Sort by Value'),
                  ],
                ),
              ),
              PopupMenuItem(
                value: 'stock',
                child: Row(
                  children: [
                    if (_sortBy == 'stock') const Icon(Icons.check, size: 18),
                    const SizedBox(width: 8),
                    const Text('Sort by Stock'),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
      body: reportState.when(
        data: (report) {
          if (report == null) {
            return const Center(child: Text('No valuation data available'));
          }

          var items = List<InventoryValuationItem>.from(report.items);
          switch (_sortBy) {
            case 'name':
              items.sort((a, b) => _sortAsc
                  ? a.productName.compareTo(b.productName)
                  : b.productName.compareTo(a.productName));
              break;
            case 'value':
              items.sort((a, b) => _sortAsc
                  ? a.totalValue.compareTo(b.totalValue)
                  : b.totalValue.compareTo(a.totalValue));
              break;
            case 'stock':
              items.sort((a, b) => _sortAsc
                  ? a.stock.compareTo(b.stock)
                  : b.stock.compareTo(a.stock));
              break;
          }

          return Column(
            children: [
              // Summary header
              Container(
                padding: const EdgeInsets.all(16),
                color: Colors.white,
                child: Row(
                  children: [
                    _SummaryStat(
                      label: 'Total Value',
                      value: '\$${report.totalValue.toStringAsFixed(2)}',
                      color: PosTheme.primaryGreen,
                    ),
                    const SizedBox(width: 24),
                    _SummaryStat(
                      label: 'Total Items',
                      value: '${report.totalItems}',
                      color: PosTheme.accentBlue,
                    ),
                    const SizedBox(width: 24),
                    _SummaryStat(
                      label: 'Products',
                      value: '${report.totalProducts}',
                      color: PosTheme.textSecondary,
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              // Column headers
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                color: PosTheme.backgroundPage,
                child: const Row(
                  children: [
                    Expanded(flex: 3, child: Text('Product',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: PosTheme.textSecondary))),
                    Expanded(flex: 1, child: Text('SKU',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: PosTheme.textSecondary))),
                    Expanded(flex: 1, child: Text('Stock',
                        textAlign: TextAlign.right,
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: PosTheme.textSecondary))),
                    Expanded(flex: 1, child: Text('Cost',
                        textAlign: TextAlign.right,
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: PosTheme.textSecondary))),
                    Expanded(flex: 1, child: Text('Value',
                        textAlign: TextAlign.right,
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: PosTheme.textSecondary))),
                  ],
                ),
              ),
              // Items list
              Expanded(
                child: ListView.builder(
                  itemCount: items.length,
                  itemBuilder: (context, index) {
                    final item = items[index];
                    return Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        border: Border(
                          bottom: BorderSide(
                            color: PosTheme.dividerColor,
                            width: 0.5,
                          ),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            flex: 3,
                            child: Text(
                              item.productName,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                                color: PosTheme.textPrimary,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 1,
                            child: Text(
                              item.sku,
                              style: const TextStyle(
                                fontSize: 12,
                                color: PosTheme.textSecondary,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 1,
                            child: Text(
                              '${item.stock}',
                              textAlign: TextAlign.right,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: PosTheme.textPrimary,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 1,
                            child: Text(
                              '\$${item.cost.toStringAsFixed(2)}',
                              textAlign: TextAlign.right,
                              style: const TextStyle(
                                fontSize: 12,
                                color: PosTheme.textSecondary,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 1,
                            child: Text(
                              '\$${item.totalValue.toStringAsFixed(2)}',
                              textAlign: TextAlign.right,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: PosTheme.primaryGreen,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(child: Text('Failed to load: $e')),
      ),
    );
  }
}

class _SummaryStat extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _SummaryStat({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 20,
            color: color,
          ),
        ),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11,
            color: PosTheme.textSecondary,
          ),
        ),
      ],
    );
  }
}
