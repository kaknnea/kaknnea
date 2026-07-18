import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../pos/providers/product_provider.dart';

/// Inventory Management Hub — Loyverse-style entry point for all
/// advanced inventory features.
///
/// Shows:
/// - Quick overview cards (total products, low stock, value)
/// - Navigation tiles for each inventory feature
class InventoryHubScreen extends ConsumerWidget {
  const InventoryHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(productsProvider).products;
    final totalProducts = products.length;
    final lowStockCount = products.where((p) => p.stock <= 5 && p.stock > 0).length;
    final outOfStockCount = products.where((p) => p.stock == 0).length;
    final totalValue =
        products.fold(0.0, (sum, p) => sum + (p.stock * p.cost));

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory Management'),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            onPressed: () {},
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ── Overview Cards ──
          Text(
            'Overview',
            style: TextStyle(
              fontSize: PosTheme.fontSizeSm,
              fontWeight: FontWeight.w600,
              color: PosTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              _OverviewCard(
                icon: Icons.inventory_2,
                label: 'Total Products',
                value: '$totalProducts',
                color: PosTheme.accentBlue,
                flex: 2,
              ),
              const SizedBox(width: 8),
              _OverviewCard(
                icon: Icons.warning_amber_rounded,
                label: 'Low Stock',
                value: '$lowStockCount',
                color: PosTheme.warningAmber,
              ),
              const SizedBox(width: 8),
              _OverviewCard(
                icon: Icons.block,
                label: 'Out of Stock',
                value: '$outOfStockCount',
                color: PosTheme.errorRed,
              ),
            ],
          ),
          const SizedBox(height: 8),
          _ValuationCard(totalValue: totalValue),
          const SizedBox(height: 24),

          // ── Feature Navigation ──
          Text(
            'Inventory Actions',
            style: TextStyle(
              fontSize: PosTheme.fontSizeSm,
              fontWeight: FontWeight.w600,
              color: PosTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 12),
          _FeatureTile(
            icon: Icons.tune,
            title: 'Stock Adjustments',
            subtitle: 'Add, remove, or correct stock quantities',
            color: PosTheme.accentBlue,
            onTap: () => _navigate(context, '/inventory/stock-adjustments'),
          ),
          _FeatureTile(
            icon: Icons.assignment,
            title: 'Inventory Count',
            subtitle: 'Count physical inventory and reconcile',
            color: PosTheme.primaryGreen,
            onTap: () => _navigate(context, '/inventory/counts'),
          ),
          _FeatureTile(
            icon: Icons.local_shipping,
            title: 'Purchase Orders',
            subtitle: 'Create and manage orders with suppliers',
            color: PosTheme.warningAmber,
            onTap: () => _navigate(context, '/inventory/purchase-orders'),
          ),
          _FeatureTile(
            icon: Icons.swap_horiz,
            title: 'Transfer Orders',
            subtitle: 'Transfer stock between store locations',
            color: Colors.purple,
            onTap: () => _navigate(context, '/inventory/transfers'),
          ),
          _FeatureTile(
            icon: Icons.history,
            title: 'Inventory History',
            subtitle: 'View all inventory movements and changes',
            color: PosTheme.textSecondary,
            onTap: () => _navigate(context, '/inventory/history'),
          ),
          _FeatureTile(
            icon: Icons.assessment,
            title: 'Inventory Valuation',
            subtitle: 'View inventory value report',
            color: PosTheme.textPrimary,
            onTap: () => _navigate(context, '/inventory/valuation'),
          ),
          _FeatureTile(
            icon: Icons.business,
            title: 'Suppliers',
            subtitle: 'Manage supplier information',
            color: PosTheme.primaryGreenDark,
            onTap: () => _navigate(context, '/inventory/suppliers'),
          ),
        ],
      ),
    );
  }

  void _navigate(BuildContext context, String route) {
    Navigator.of(context).pushNamed(route);
  }
}

class _OverviewCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color color;
  final int flex;

  const _OverviewCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
    this.flex = 1,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      flex: flex,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
          border: Border.all(color: PosTheme.borderColor),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
              ),
              child: Icon(icon, color: color, size: 18),
            ),
            const SizedBox(height: 8),
            Text(
              value,
              style: TextStyle(
                fontSize: PosTheme.fontSizeXl,
                fontWeight: FontWeight.w800,
                color: PosTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontSize: PosTheme.fontSizeXs,
                color: PosTheme.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ValuationCard extends StatelessWidget {
  final double totalValue;

  const _ValuationCard({required this.totalValue});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [PosTheme.primaryGreen, PosTheme.primaryGreenDark],
        ),
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(PosTheme.radiusSmall),
            ),
            child: const Icon(Icons.attach_money, color: Colors.white, size: 24),
          ),
          const SizedBox(width: 16),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Inventory Value',
                style: TextStyle(
                  color: Colors.white.withOpacity(0.8),
                  fontSize: PosTheme.fontSizeSm,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '\$${totalValue.toStringAsFixed(2)}',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FeatureTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color color;
  final VoidCallback onTap;

  const _FeatureTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.color,
    required this.onTap,
  });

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
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                  child: Icon(icon, color: color, size: 24),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                          color: PosTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        style: const TextStyle(
                          fontSize: 12,
                          color: PosTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(
                  Icons.chevron_right,
                  color: PosTheme.textHint,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
