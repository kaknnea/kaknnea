import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';

/// POS navigation drawer.
class PosDrawer extends ConsumerWidget {
  const PosDrawer({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Drawer(
      child: Column(
        children: [
          // ───────────────── Header ─────────────────
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 48, 16, 20),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  PosTheme.primaryGreen,
                  PosTheme.primaryGreenDark,
                ],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(4),
                  decoration: const BoxDecoration(
                    color: Colors.white24,
                    shape: BoxShape.circle,
                  ),
                  child: const CircleAvatar(
                    radius: 22,
                    backgroundColor: Colors.white,
                    child: Icon(
                      Icons.point_of_sale,
                      color: PosTheme.primaryGreen,
                      size: 26,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Kaknnea POS',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: Colors.greenAccent,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      'Online · Cashier',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.85),
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // ───────────────── Navigation ─────────────────
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                const SizedBox(height: 8),

                _navTile(
                  icon: Icons.dashboard_rounded,
                  title: 'Register',
                  route: 'pos',
                  context: context,
                ),

                _navTile(
                  icon: Icons.history_rounded,
                  title: 'Held Tickets',
                  route: 'open-tickets',
                  context: context,
                ),

                _navTile(
                  icon: Icons.inventory_2_rounded,
                  title: 'Stock Lookup',
                  route: 'inventory',
                  context: context,
                ),

                _navTile(
                  icon: Icons.receipt_long_rounded,
                  title: 'Receipts',
                  route: 'receipts',
                  context: context,
                ),

                // Clicking Reports expands its child menu.
                _reportsExpansionMenu(context),

                const SizedBox(height: 4),

                // Clicking Items expands its child menu.
                _itemsExpansionMenu(context),

                const SizedBox(height: 8),

                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(
                    color: PosTheme.dividerColor,
                  ),
                ),

                const SizedBox(height: 8),

                _navTile(
                  icon: Icons.people_outline_rounded,
                  title: 'Customers',
                  route: 'customers',
                  context: context,
                ),

                _navTile(
                  icon: Icons.table_restaurant_rounded,
                  title: 'Tables',
                  route: 'tables',
                  context: context,
                ),

                _navTile(
                  icon: Icons.schedule_rounded,
                  title: 'Shifts',
                  route: 'shifts',
                  context: context,
                ),

                const SizedBox(height: 8),

                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(
                    color: PosTheme.dividerColor,
                  ),
                ),

                const SizedBox(height: 8),

                _navTile(
                  icon: Icons.settings_outlined,
                  title: 'Settings',
                  route: 'settings',
                  context: context,
                ),

                _logoutTile(context, ref),
              ],
            ),
          ),

          // ───────────────── Footer ─────────────────
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              border: Border(
                top: BorderSide(
                  color: PosTheme.dividerColor,
                ),
              ),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.store_outlined,
                  size: 16,
                  color: PosTheme.textHint,
                ),
                SizedBox(width: 8),
                Text(
                  'Kaknnea Store',
                  style: TextStyle(
                    fontSize: 12,
                    color: PosTheme.textHint,
                  ),
                ),
                Spacer(),
                Text(
                  'v1.0',
                  style: TextStyle(
                    fontSize: 11,
                    color: PosTheme.textHint,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ───────────────── Reports expandable menu ─────────────────

  Widget _reportsExpansionMenu(BuildContext context) {
    return ExpansionTile(
      key: const PageStorageKey<String>('reports-expansion-menu'),

      // Reports is collapsed when first displayed.
      initiallyExpanded: false,

      leading: const Icon(
        Icons.trending_up_rounded,
        color: PosTheme.textPrimary,
        size: 22,
      ),

      title: const Text(
        'Reports',
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          color: PosTheme.textPrimary,
        ),
      ),

      iconColor: PosTheme.primaryGreen,
      collapsedIconColor: PosTheme.textHint,

      tilePadding: const EdgeInsets.symmetric(
        horizontal: 16,
      ),

      childrenPadding: const EdgeInsets.only(
        left: 20,
        right: 4,
        bottom: 8,
      ),

      // Removes the default borders.
      shape: const Border(),
      collapsedShape: const Border(),

      children: [
        _subNavTile(
          context: context,
          icon: Icons.date_range_rounded,
          title: 'Sales Summary',
          route: 'report-sales-summary',
        ),
        _subNavTile(
          context: context,
          icon: Icons.inventory_rounded,
          title: 'Sales by Item',
          route: 'report-sales-by-item',
        ),
        _subNavTile(
          context: context,
          icon: Icons.category_rounded,
          title: 'Sales by Category',
          route: 'report-sales-by-category',
        ),
        _subNavTile(
          context: context,
          icon: Icons.person_rounded,
          title: 'Sales by Employee',
          route: 'report-sales-by-employee',
        ),
        _subNavTile(
          context: context,
          icon: Icons.payment_rounded,
          title: 'Sales by Payment Type',
          route: 'report-sales-by-payment-type',
        ),
        _subNavTile(
          context: context,
          icon: Icons.receipt_long_rounded,
          title: 'Receipts',
          route: 'report-receipts',
        ),
        _subNavTile(
          context: context,
          icon: Icons.tune_rounded,
          title: 'Sales by Modifier',
          route: 'report-sales-by-modifier',
        ),
        _subNavTile(
          context: context,
          icon: Icons.discount_rounded,
          title: 'Discounts',
          route: 'report-discounts',
        ),
        _subNavTile(
          context: context,
          icon: Icons.request_quote_rounded,
          title: 'Taxes',
          route: 'report-taxes',
        ),
      ],
    );
  }

  // ───────────────── Items expandable menu ─────────────────

  Widget _itemsExpansionMenu(BuildContext context) {
    return ExpansionTile(
      key: const PageStorageKey<String>('items-expansion-menu'),

      // Items is collapsed when first displayed.
      initiallyExpanded: false,

      leading: const Icon(
        Icons.sell_rounded,
        color: PosTheme.textPrimary,
        size: 22,
      ),

      title: const Text(
        'Items',
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          color: PosTheme.textPrimary,
        ),
      ),

      iconColor: PosTheme.primaryGreen,
      collapsedIconColor: PosTheme.textHint,

      tilePadding: const EdgeInsets.symmetric(
        horizontal: 16,
      ),

      childrenPadding: const EdgeInsets.only(
        left: 20,
        right: 4,
        bottom: 8,
      ),

      // Removes the default borders.
      shape: const Border(),
      collapsedShape: const Border(),

      children: [
        _subNavTile(
          context: context,
          icon: Icons.list_alt_rounded,
          title: 'Item List',
          route: 'items',
        ),
        _subNavTile(
          context: context,
          icon: Icons.add_box_outlined,
          title: 'Add Item',
          route: 'add-item',
        ),
        _subNavTile(
          context: context,
          icon: Icons.category_outlined,
          title: 'Categories',
          route: 'categories',
        ),
        _subNavTile(
          context: context,
          icon: Icons.tune_rounded,
          title: 'Modifiers',
          route: 'modifiers',
        ),
        _subNavTile(
          context: context,
          icon: Icons.straighten_rounded,
          title: 'Units',
          route: 'units',
        ),
      ],
    );
  }

  // ───────────────── Normal navigation item ─────────────────

  Widget _navTile({
    required IconData icon,
    required String title,
    required String route,
    required BuildContext context,
    Color? color,
  }) {
    final tileColor = color ?? PosTheme.textPrimary;

    return ListTile(
      leading: Icon(
        icon,
        color: tileColor,
        size: 22,
      ),
      title: Text(
        title,
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          color: tileColor,
        ),
      ),
      trailing: const Icon(
        Icons.chevron_right,
        size: 18,
        color: PosTheme.textHint,
      ),
      onTap: () {
        final navigator = Navigator.of(context);

        // Close the drawer.
        navigator.pop();

        if (route.isNotEmpty) {
          navigator.pushNamed('/$route');
        }
      },
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
      contentPadding: const EdgeInsets.symmetric(
        horizontal: 16,
      ),
      horizontalTitleGap: 12,
      dense: true,
    );
  }

  // child navigation item

  Widget _subNavTile({
    required BuildContext context,
    required IconData icon,
    required String title,
    required String route,
  }) {
    return ListTile(
      leading: Icon(
        icon,
        size: 19,
        color: PosTheme.textHint,
      ),
      title: Text(
        title,
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: PosTheme.textPrimary,
        ),
      ),
      trailing: const Icon(
        Icons.chevron_right,
        size: 16,
        color: PosTheme.textHint,
      ),
      dense: true,
      horizontalTitleGap: 10,
      contentPadding: const EdgeInsets.only(
        left: 20,
        right: 16,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
      // onTap: () {
      //   final navigator = Navigator.of(context);

      //   // Close the drawer.
      //   navigator.pop();

      //   // Navigate to the selected child page.
      //   navigator.pushNamed('/$route');
      // },

      onTap: () async {
        final navigator = Navigator.of(context);

        // Do not close the drawer here.
        await navigator.pushNamed('/$route');

        // After pressing Back, the previous drawer remains open.
      },
    );
  }

  // ───────────────── Logout ─────────────────

  Widget _logoutTile(
    BuildContext context,
    WidgetRef ref,
  ) {
    return ListTile(
      leading: const Icon(
        Icons.logout_rounded,
        color: PosTheme.errorRed,
        size: 22,
      ),
      title: const Text(
        'Logout',
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          color: PosTheme.errorRed,
        ),
      ),
      trailing: const Icon(
        Icons.chevron_right,
        size: 18,
        color: PosTheme.textHint,
      ),
      onTap: () async {
        final authNotifier = ref.read(authProvider.notifier);
        final navigator = Navigator.of(context);

        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) {
            return AlertDialog(
              title: const Text('Logout'),
              content: const Text(
                'Are you sure you want to logout?',
              ),
              actions: [
                TextButton(
                  onPressed: () {
                    Navigator.of(dialogContext).pop(false);
                  },
                  child: const Text('Cancel'),
                ),
                ElevatedButton(
                  onPressed: () {
                    Navigator.of(dialogContext).pop(true);
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: PosTheme.errorRed,
                    foregroundColor: Colors.white,
                  ),
                  child: const Text('Logout'),
                ),
              ],
            );
          },
        );

        if (confirmed != true) {
          return;
        }

        await authNotifier.logout();

        if (!navigator.mounted) {
          return;
        }

        navigator.pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      },
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
      contentPadding: const EdgeInsets.symmetric(
        horizontal: 16,
      ),
      horizontalTitleGap: 12,
      dense: true,
    );
  }
}
