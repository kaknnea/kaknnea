import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';

/// Loyverse-inspired navigation drawer with clean sections and icons.
class PosDrawer extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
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
                            fontSize: 13)),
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
                _navTile(Icons.history_rounded, 'Held Tickets', 'open-tickets', context),
                _navTile(Icons.inventory_2_rounded, 'Stock', 'inventory', context),
                _navTile(Icons.receipt_long_rounded, 'Receipts', 'receipts', context),
                const SizedBox(height: 8),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(color: PosTheme.dividerColor),
                ),
                const SizedBox(height: 8),
                _navTile(Icons.people_outline_rounded, 'Customers', 'customers', context),
                _navTile(Icons.table_restaurant_rounded, 'Tables', 'tables', context),
                _navTile(Icons.schedule_rounded, 'Shifts', 'shifts', context),
                const SizedBox(height: 8),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Divider(color: PosTheme.dividerColor),
                ),
                const SizedBox(height: 8),
                _navTile(Icons.settings_outlined, 'Settings', 'settings', context),
                _navTile(Icons.logout_rounded, 'Logout', '', context,
                    color: PosTheme.errorRed),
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

  Widget _navTile(IconData icon, String title, String route, BuildContext context,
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
      trailing: const Icon(Icons.chevron_right, size: 18, color: PosTheme.textHint),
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
}
