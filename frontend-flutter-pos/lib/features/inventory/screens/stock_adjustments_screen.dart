import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../pos/models/product_models.dart';
import '../../pos/providers/product_provider.dart';
import '../models/inventory_models.dart';
import '../providers/inventory_provider.dart';

/// Stock Adjustments screen — Loyverse-style.
///
/// Shows list of recent adjustments and allows creating new ones.
class StockAdjustmentsScreen extends ConsumerStatefulWidget {
  const StockAdjustmentsScreen({super.key});

  @override
  ConsumerState<StockAdjustmentsScreen> createState() =>
      _StockAdjustmentsScreenState();
}

class _StockAdjustmentsScreenState
    extends ConsumerState<StockAdjustmentsScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(
        () => ref.read(adjustmentsProvider.notifier).loadAdjustments());
  }

  @override
  Widget build(BuildContext context) {
    final adjustmentsState = ref.watch(adjustmentsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Stock Adjustments'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            tooltip: 'New Adjustment',
            onPressed: () => _showNewAdjustmentDialog(context),
          ),
        ],
      ),
      body: adjustmentsState.when(
        data: (adjustments) {
          if (adjustments.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.tune, size: 48, color: PosTheme.textHint),
                  const SizedBox(height: 16),
                  const Text(
                    'No adjustments yet',
                    style: TextStyle(
                      color: PosTheme.textSecondary,
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Create First Adjustment'),
                    onPressed: () => _showNewAdjustmentDialog(context),
                  ),
                ],
              ),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: adjustments.length,
            itemBuilder: (context, index) {
              final adj = adjustments[index];
              final isIncrease = adj.quantityChange > 0;
              return _AdjustmentCard(adjustment: adj, isIncrease: isIncrease);
            },
          );
        },
        loading: () =>
            const Center(child: CircularProgressIndicator()),
        error: (e, _) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.error_outline, color: PosTheme.errorRed, size: 40),
              const SizedBox(height: 12),
              Text('Failed to load: $e'),
              TextButton(
                onPressed: () => ref
                    .read(adjustmentsProvider.notifier)
                    .loadAdjustments(),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showNewAdjustmentDialog(BuildContext context) {
    final products = ref.read(productsProvider).products;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => _NewAdjustmentSheet(
        products: products,
        onCreate: (adj) {
          ref.read(adjustmentsProvider.notifier).createAdjustment(adj);
        },
      ),
    );
  }
}

class _AdjustmentCard extends StatelessWidget {
  final StockAdjustment adjustment;
  final bool isIncrease;

  const _AdjustmentCard({
    required this.adjustment,
    required this.isIncrease,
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
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: isIncrease
                  ? PosTheme.primaryGreenLight
                  : PosTheme.errorRed.withOpacity(0.1),
              borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
            ),
            child: Icon(
              isIncrease ? Icons.add_circle_outline : Icons.remove_circle_outline,
              color: isIncrease ? PosTheme.primaryGreen : PosTheme.errorRed,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  adjustment.productName,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: PosTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  adjustment.reason.label,
                  style: const TextStyle(
                    fontSize: 12,
                    color: PosTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${isIncrease ? '+' : ''}${adjustment.quantityChange}',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 16,
                  color: isIncrease ? PosTheme.primaryGreen : PosTheme.errorRed,
                ),
              ),
              Text(
                '${adjustment.newStock} in stock',
                style: const TextStyle(
                  fontSize: 11,
                  color: PosTheme.textHint,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NewAdjustmentSheet extends StatefulWidget {
  final List<Product> products;
  final Function(StockAdjustment) onCreate;

  const _NewAdjustmentSheet({
    required this.products,
    required this.onCreate,
  });

  @override
  State<_NewAdjustmentSheet> createState() => _NewAdjustmentSheetState();
}

class _NewAdjustmentSheetState extends State<_NewAdjustmentSheet> {
  Product? _selectedProduct;
  int _quantity = 1;
  AdjustmentReason _reason = AdjustmentReason.manual;
  final _noteCtl = TextEditingController();
  bool _isIncrease = true;

  @override
  void dispose() {
    _noteCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        24,
        24,
        24,
        24 + MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: PosTheme.accentBlueLight,
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
                child: const Icon(Icons.tune,
                    color: PosTheme.accentBlue, size: 20),
              ),
              const SizedBox(width: 12),
              const Text(
                'New Stock Adjustment',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: PosTheme.textPrimary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Product selector
          const Text('Product',
              style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: PosTheme.textSecondary)),
          const SizedBox(height: 6),
          DropdownButtonFormField<Product>(
            value: _selectedProduct,
            decoration: InputDecoration(
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              hintText: 'Select product...',
            ),
            items: widget.products
                .map((p) => DropdownMenuItem(
                      value: p,
                      child: Text('${p.nameEn} (Stock: ${p.stock})'),
                    ))
                .toList(),
            onChanged: (val) => setState(() => _selectedProduct = val),
          ),
          const SizedBox(height: 16),

          // Increase/Decrease toggle
          Row(
            children: [
              Expanded(
                child: _ToggleButton(
                  label: 'Increase',
                  icon: Icons.add_circle_outline,
                  selected: _isIncrease,
                  color: PosTheme.primaryGreen,
                  onTap: () => setState(() => _isIncrease = true),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _ToggleButton(
                  label: 'Decrease',
                  icon: Icons.remove_circle_outline,
                  selected: !_isIncrease,
                  color: PosTheme.errorRed,
                  onTap: () => setState(() => _isIncrease = false),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Quantity
          const Text('Quantity',
              style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: PosTheme.textSecondary)),
          const SizedBox(height: 6),
          Row(
            children: [
              IconButton(
                icon: const Icon(Icons.remove_circle_outline),
                onPressed: _quantity > 1
                    ? () => setState(() => _quantity--)
                    : null,
              ),
              Container(
                width: 80,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  border: Border.all(color: PosTheme.borderColor),
                  borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
                ),
                child: Text(
                  '$_quantity',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              IconButton(
                icon: const Icon(Icons.add_circle_outline),
                onPressed: () => setState(() => _quantity++),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Reason
          const Text('Reason',
              style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: PosTheme.textSecondary)),
          const SizedBox(height: 6),
          DropdownButtonFormField<AdjustmentReason>(
            value: _reason,
            decoration: InputDecoration(
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            ),
            items: AdjustmentReason.values
                .map((r) => DropdownMenuItem(
                      value: r,
                      child: Text(r.label),
                    ))
                .toList(),
            onChanged: (val) =>
                setState(() => _reason = val ?? AdjustmentReason.manual),
          ),
          const SizedBox(height: 16),

          // Note
          TextField(
            controller: _noteCtl,
            decoration: InputDecoration(
              hintText: 'Optional note...',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
              ),
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            ),
            maxLines: 2,
          ),
          const SizedBox(height: 20),

          // Submit
          SizedBox(
            height: 48,
            child: ElevatedButton(
              onPressed: _selectedProduct == null
                  ? null
                  : () {
                      final change = _isIncrease ? _quantity : -_quantity;
                      final adj = StockAdjustment(
                        productId: _selectedProduct!.id,
                        productName: _selectedProduct!.nameEn,
                        previousStock: _selectedProduct!.stock.toInt(),
                        newStock: (_selectedProduct!.stock.toInt() + change)
                            .clamp(0, 999999) as int,
                        quantityChange: change,
                        reason: _reason,
                        note: _noteCtl.text.isEmpty ? null : _noteCtl.text,
                      );
                      widget.onCreate(adj);
                      Navigator.of(context).pop();
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: PosTheme.primaryGreen,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
              ),
              child: const Text(
                'Create Adjustment',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ToggleButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final Color color;
  final VoidCallback onTap;

  const _ToggleButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
        decoration: BoxDecoration(
          color: selected ? color.withOpacity(0.1) : Colors.white,
          borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
          border: Border.all(
            color: selected ? color : PosTheme.borderColor,
            width: selected ? 2 : 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon,
                color: selected ? color : PosTheme.textHint, size: 20),
            const SizedBox(width: 8),
            Text(
              label,
              style: TextStyle(
                fontWeight: FontWeight.w600,
                color: selected ? color : PosTheme.textHint,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
