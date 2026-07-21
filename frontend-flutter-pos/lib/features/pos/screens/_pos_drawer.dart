import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';

/// Loyverse-inspired navigation drawer with clean sections and icons.
class PosDrawer extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Drawer(
      child: Column(
        children: [
          // ── Header ──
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
                    child: Icon(Icons.point_of_sale,
                        color: PosTheme.primaryGreen, size: 26),
                  ),
                ),
                const SizedBox(height: 16),
                const Text('Kaknnea POS',
                    style: TextStyle(
                        color: Colors.white,
                        fontSize: 20,
                        fontWeight: FontWeight.bold)),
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
                    Text('Online · Cashier',
                        style: TextStyle(
                            color: Colors.white.withOpacity(0.85),
                            fontSize: 13),),
                  ],
                ),
              ],
            ),
          ),
          // ── Navigation items ──
          Expanded(
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                const SizedBox(height: 8),
                _navTile(Icons.dashboard_rounded, 'Register', 'pos', context),
                _navTile(Icons.history_rounded, 'Held Tickets', 'open-tickets',
                    context),
                _navTile(Icons.inventory_2_rounded, 'Stock Lookup', 'inventory',
                    context),
                _navTile(Icons.receipt_long_rounded, 'Receipts', 'receipts',
                    context),
                _navTile(
                    Icons.trending_up_rounded, 'Reports', 'reports', context),
                const SizedBox(height: 4),
                _navTile(Icons.sell_rounded, 'Items', 'items', context),
                _navTile(Icons.category_rounded, 'Categories', 'categories',
                    context),
                const SizedBox(height: 8),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(color: PosTheme.dividerColor),
                ),
                const SizedBox(height: 8),
                _navTile(Icons.people_outline_rounded, 'Customers', 'customers',
                    context),
                _navTile(Icons.table_restaurant_rounded, 'Tables', 'tables',
                    context),
                _navTile(Icons.schedule_rounded, 'Shifts', 'shifts', context),
                const SizedBox(height: 8),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(color: PosTheme.dividerColor),
                ),
                const SizedBox(height: 8),
                _navTile(
                    Icons.settings_outlined, 'Settings', 'settings', context),
                _logoutTile(context, ref),
              ],
            ),
          ),
          // ── Footer ──
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              border: Border(
                top: BorderSide(color: PosTheme.dividerColor),
              ),
            ),
            child: Row(
              children: [
                Icon(Icons.store_outlined, size: 16, color: PosTheme.textHint),
                const SizedBox(width: 8),
                const Text(
                  'Kaknnea Store',
                  style: TextStyle(
                    fontSize: 12,
                    color: PosTheme.textHint,
                  ),
                ),
                const Spacer(),
                const Text(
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

  Widget _navTile(
      IconData icon, String title, String route, BuildContext context,
      {Color? color}) {
    final tileColor = color ?? PosTheme.textPrimary;
    return ListTile(
      leading: Icon(icon, color: tileColor, size: 22),
      title: Text(
        title,
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w500,
          color: tileColor,
        ),
      ),
      trailing:
          const Icon(Icons.chevron_right, size: 18, color: PosTheme.textHint),
      onTap: () {
        Navigator.pop(context);
        if (route.isNotEmpty) {
          Navigator.of(context).pushNamed('/$route');
        }
      },
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 0),
      horizontalTitleGap: 12,
      dense: true,
    );
  }

  /// Logout tile with confirmation dialog.
  // Widget _logoutTile(BuildContext context, WidgetRef ref) {
  //   return ListTile(
  //     leading:
  //         const Icon(Icons.logout_rounded, color: PosTheme.errorRed, size: 22),
  //     title: const Text(
  //       'Logout',
  //       style: TextStyle(
  //         fontSize: 15,
  //         fontWeight: FontWeight.w500,
  //         color: PosTheme.errorRed,
  //       ),
  //     ),
  //     trailing:
  //         const Icon(Icons.chevron_right, size: 18, color: PosTheme.textHint),
  //     onTap: () {
  //       Navigator.pop(context);
  //       showDialog<bool>(
  //         context: context,
  //         builder: (ctx) => AlertDialog(
  //           title: const Text('Logout'),
  //           content: const Text('Are you sure you want to logout?'),
  //           actions: [
  //             TextButton(
  //               onPressed: () => Navigator.of(ctx).pop(false),
  //               child: const Text('Cancel'),
  //             ),
  //             ElevatedButton(
  //               onPressed: () {
  //                 Navigator.of(ctx).pop(true);
  //                 // Logout clears auth state → MaterialApp's home
  //                 // auto-switches to LoginScreen.
  //                 ref.read(authProvider.notifier).logout();
  //               },
  //               style: ElevatedButton.styleFrom(
  //                 backgroundColor: PosTheme.errorRed,
  //                 foregroundColor: Colors.white,
  //               ),
  //               child: const Text('Logout'),
  //             ),
  //           ],
  //         ),
  //       );
  //     },
  //     shape: RoundedRectangleBorder(
  //       borderRadius: BorderRadius.circular(8),
  //     ),
  //     contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 0),
  //     horizontalTitleGap: 12,
  //     dense: true,
  //   );
  // }
  Widget _logoutTile(BuildContext context, WidgetRef ref) {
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
        // Capture these while PosDrawer is still mounted.
        final authNotifier = ref.read(authProvider.notifier);
        final navigator = Navigator.of(context);

        // Do not close the drawer before showing the dialog.
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Logout'),
            content: const Text('Are you sure you want to logout?'),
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
          ),
        );

        if (confirmed != true) return;

        await authNotifier.logout();

        if (!navigator.mounted) return;

        navigator.pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      },
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16),
      horizontalTitleGap: 12,
      dense: true,
    );
  }
}
