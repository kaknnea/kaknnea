import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Inventory History screen — Loyverse-style.
///
/// Shows a chronological log of all inventory movements.
class InventoryHistoryScreen extends ConsumerStatefulWidget {
  final int? productId;

  const InventoryHistoryScreen({super.key, this.productId});

  @override
  ConsumerState<InventoryHistoryScreen> createState() =>
      _InventoryHistoryScreenState();
}

class _InventoryHistoryScreenState
    extends ConsumerState<InventoryHistoryScreen> {
  String _selectedType = 'all';

  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(inventoryHistoryProvider.notifier).loadHistory(
              productId: widget.productId,
            ));
  }

  @override
  Widget build(BuildContext context) {
    final historyState = ref.watch(inventoryHistoryProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory History'),
      ),
      body: historyState.when(
        data: (entries) {
          // Filter by event type
          final filtered = _selectedType == 'all'
              ? entries
              : entries
                  .where((e) => e.eventType.name == _selectedType)
                  .toList();

          if (filtered.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.history, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No inventory history yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Stock movements will appear here',
                    style: TextStyle(
                      color: PosTheme.textHint,
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            );
          }

          return Column(
            children: [
              // Filter chips
              Container(
                height: 48,
                color: Colors.white,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  children: [
                    _FilterChip(
                      label: 'All',
                      selected: _selectedType == 'all',
                      onTap: () => setState(() => _selectedType = 'all'),
                    ),
                    ...InventoryEventType.values.map((type) {
                      return _FilterChip(
                        label: type.label,
                        selected: _selectedType == type.name,
                        onTap: () =>
                            setState(() => _selectedType = type.name),
                      );
                    }),
                  ],
                ),
              ),
              const Divider(height: 1),
              // History list
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final entry = filtered[index];
                    return _HistoryEntryCard(entry: entry);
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

class _FilterChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: selected ? PosTheme.primaryGreen : PosTheme.backgroundPage,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: selected ? PosTheme.primaryGreen : PosTheme.borderColor,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              color: selected ? Colors.white : PosTheme.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}

class _HistoryEntryCard extends StatelessWidget {
  final InventoryHistoryEntry entry;

  const _HistoryEntryCard({required this.entry});

  Color _eventColor(InventoryEventType type) {
    switch (type) {
      case InventoryEventType.sale:
      case InventoryEventType.transferOut:
      case InventoryEventType.returnOut:
        return PosTheme.errorRed;
      case InventoryEventType.purchaseReceived:
      case InventoryEventType.transferIn:
      case InventoryEventType.returnIn:
      case InventoryEventType.production:
        return PosTheme.primaryGreen;
      case InventoryEventType.adjustment:
      case InventoryEventType.count:
        return PosTheme.accentBlue;
    }
  }

  IconData _eventIcon(InventoryEventType type) {
    switch (type) {
      case InventoryEventType.sale:
        return Icons.shopping_cart;
      case InventoryEventType.purchaseReceived:
        return Icons.local_shipping;
      case InventoryEventType.adjustment:
        return Icons.tune;
      case InventoryEventType.count:
        return Icons.assignment;
      case InventoryEventType.transferOut:
        return Icons.arrow_upward;
      case InventoryEventType.transferIn:
        return Icons.arrow_downward;
      case InventoryEventType.production:
        return Icons.build;
      case InventoryEventType.returnIn:
        return Icons.replay;
      case InventoryEventType.returnOut:
        return Icons.replay_circle_filled;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _eventColor(entry.eventType);
    final isIncrease = entry.quantityChange > 0;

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
          // Event icon
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
            ),
            child: Icon(_eventIcon(entry.eventType), color: color, size: 18),
          ),
          const SizedBox(width: 12),
          // Details
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  entry.productName,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: PosTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Text(
                      entry.eventType.label,
                      style: TextStyle(
                        fontSize: 11,
                        color: color,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    if (entry.referenceNumber != null) ...[
                      const SizedBox(width: 8),
                      Text(
                        'Ref: ${entry.referenceNumber}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: PosTheme.textHint,
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          // Quantity change
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${isIncrease ? '+' : ''}${entry.quantityChange}',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                  color: isIncrease ? PosTheme.primaryGreen : PosTheme.errorRed,
                ),
              ),
              Text(
                '→ ${entry.stockAfter}',
                style: const TextStyle(
                  fontSize: 11,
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
