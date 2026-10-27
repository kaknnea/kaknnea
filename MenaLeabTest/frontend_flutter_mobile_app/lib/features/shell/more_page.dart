import '../../core/widgets/store_switcher.dart';
import 'package:flutter/material.dart';
import '../pos/screens/needs_store_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/auth_provider.dart';
import '../../core/providers/company_provider.dart';
import '../../core/providers/language_provider.dart';
import '../../core/utils/l10n_extensions.dart';
import '../auth/widgets/server_address_sheet.dart';
import '../inventory/screens/daily_purchases_screen.dart';
import '../inventory/screens/inventory_counts_screen.dart';
import '../inventory/screens/inventory_history_screen.dart';
import '../inventory/screens/inventory_hub_screen.dart';
import '../inventory/screens/inventory_summary_screen.dart';
import '../inventory/screens/inventory_valuation_screen.dart';
import '../inventory/screens/productions_screen.dart';
import '../inventory/screens/purchase_orders_screen.dart';
import '../inventory/screens/stock_adjustments_screen.dart';
import '../inventory/screens/suppliers_screen.dart';
import '../inventory/screens/transfer_orders_screen.dart';
import '../pos/screens/category_management_screen.dart';
import '../pos/screens/customer_management_screen.dart';
import '../pos/screens/discount_management_screen.dart';
import '../pos/widgets/change_password_dialog.dart';
import '../../core/providers/theme_provider.dart';
import '../pos/screens/drawer_permissions.dart';
import '../pos/screens/employee_management_screen.dart';
import '../pos/screens/item_management_screen.dart';
import '../pos/screens/modifier_management.dart';
import '../pos/screens/order_audit_log_screen.dart';
import '../pos/screens/permission_screen.dart';
import '../pos/screens/pos_settings_screen.dart';
import '../pos/screens/store_settings_screen.dart';
import '../pos/screens/printer_settings_page.dart';
import '../pos/screens/reservation_list_screen.dart';
import '../pos/screens/rewards_management_screen.dart';
import '../pos/screens/role_management_screen.dart';
import '../pos/screens/settings_modules_screen.dart';
import '../pos/screens/shift_history_screen.dart';
import '../pos/screens/shift_screen.dart';
import '../pos/screens/table_management_screen.dart';
import '../pos/screens/unit_management_screen.dart';
import '../pos/screens/user_account_screen.dart';
import '../reports/screens/reports_hub_screen.dart';
import 'company_logo_avatar.dart';

/// "More" tab: the account header, language, server address, every
/// management area (grouped), and logout.
///
/// Like the desktop drawer, every entry is shown by permission (see DrawerPermissions); the backend still checks
/// every request, and a refused request shows its error on the screen.
class MorePage extends ConsumerWidget {
  const MorePage({super.key});

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final l10n = context.l10n;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.authLogout),
        content: Text(l10n.mobileLogoutConfirm),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.authLogout),
          ),
        ],
      ),
    );
    if (ok == true) await ref.read(authProvider.notifier).logout();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final user = ref.watch(authProvider).valueOrNull;
    final lang = ref.watch(appLanguageProvider);
    final profile = ref.watch(companyProfileProvider).valueOrNull;
    final company = watchCompanyName(ref, fallback: l10n.appName);
    final roles = user?.roles ?? const <String>[];
    bool shows(String route) => DrawerPermissions.canOpen(user, route);

    void open(Widget page) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => page));

    Widget item(IconData icon, String title, Widget page) => ListTile(
      leading: Icon(icon),
      title: Text(title),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => open(page),
    );

    Widget sub(String title, Widget page) => ListTile(
      contentPadding: const EdgeInsets.only(left: 72, right: 16),
      title: Text(title),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => open(page),
    );

    // A menu with only the entries this user may open; nothing at all when none is left.
    List<Widget> group(IconData icon, String title, List<(String, String, Widget)> entries) {
      final visible = entries.where((e) => shows(e.$2)).toList();
      if (visible.isEmpty) return const <Widget>[];
      return [
        ExpansionTile(
          leading: Icon(icon),
          title: Text(title),
          children: [for (final e in visible) sub(e.$1, e.$3)],
        ),
      ];
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.mobileNavMore), actions: const [StoreSwitcher(), SizedBox(width: 8)]),
      body: ListView(
        children: [
          ListTile(
            contentPadding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            leading: CompanyLogoAvatar(
              logoUrl: profile?['logoUrl'] as String?,
              radius: 26,
            ),
            title: Text(company, maxLines: 1, overflow: TextOverflow.ellipsis),
            subtitle: Text(
              [
                user?.fullName ?? '',
                if (roles.isNotEmpty) roles.join(', '),
              ].where((t) => t.isNotEmpty).join(' · '),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          // the store switcher (several stores only): the current store for every screen
          const Padding(padding: EdgeInsets.symmetric(horizontal: 16), child: Align(alignment: Alignment.centerLeft, child: StoreSwitcher())),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.language),
            title: Text(l10n.settingsLanguage),
            trailing: SegmentedButton<AppLanguage>(
              showSelectedIcon: false,
              segments: const [
                ButtonSegment(value: AppLanguage.en, label: Text('EN')),
                ButtonSegment(value: AppLanguage.km, label: Text('ខ្មែរ')),
              ],
              selected: {lang},
              onSelectionChanged: (s) =>
                  ref.read(appLanguageProvider.notifier).setLanguage(s.first),
            ),
          ),
          ListTile(
            leading: const Icon(Icons.dns_outlined),
            title: Text(l10n.mobileServerAddress),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => showServerAddressSheet(context),
          ),
          const Divider(),
          // Every entry is shown by permission only (see DrawerPermissions): staff never see a tile that would 403, and no
          // role name is looked at. A menu with no usable entry is hidden.
          ...group(Icons.storefront_outlined, l10n.navShifts, [
            (l10n.posDrawerManageShift, 'shifts', const ShiftScreen()),
            (l10n.posDrawerShiftHistory, 'shift-history', const ShiftHistoryScreen()),
          ]),
          ...group(Icons.table_restaurant_outlined, l10n.navTables, [
            (l10n.posDrawerTableList, 'tables', const TableManagementScreen()),
            (l10n.navReservations, 'reservations', const ReservationListScreen()),
            (l10n.needsStoreTitle, 'needs-store', const NeedsStoreScreen()),
          ]),
          ...group(Icons.sell_outlined, l10n.navItems, [
            (l10n.posDrawerItemList, 'items', const ItemManagementScreen()),
            (l10n.navCategories, 'categories', const CategoryManagementScreen()),
            (l10n.posDrawerModifiers, 'modifiers', const ModifierManagement()),
            (l10n.posDrawerUnits, 'units', const UnitManagementScreen()),
            (l10n.posDrawerDiscounts, 'discounts', const DiscountManagementScreen()),
          ]),
          ...group(Icons.people_outline, l10n.navCustomers, [
            (l10n.posDrawerCustomerList, 'customers', const CustomerManagementScreen()),
            (l10n.rewardsManagementTitle, 'customers', const RewardsManagementScreen()),
          ]),
          ...group(Icons.inventory_2_outlined, l10n.posDrawerInventoryManagement, [
            (l10n.posDrawerStockLookup, 'inventory', const InventoryHubScreen()),
            (l10n.posDrawerPurchaseOrders, 'purchase-orders', const PurchaseOrdersScreen()),
            (l10n.posDrawerSuppliers, 'suppliers', const SuppliersScreen()),
            (l10n.posDrawerTransferOrders, 'transfer-orders', const TransferOrdersScreen()),
            (l10n.posDrawerStockAdjustments, 'stock-adjustments', const StockAdjustmentsScreen()),
            (l10n.posDrawerInventoryCounts, 'inventory-counts', const InventoryCountsScreen()),
            (l10n.posDrawerProductions, 'productions', const ProductionsScreen()),
            (l10n.posDrawerInventoryHistory, 'inventory-history', const InventoryHistoryScreen()),
            (l10n.posDrawerInventoryValuation, 'inventory-valuation', const InventoryValuationScreen()),
            (l10n.posDrawerDailyPurchases, 'daily-purchases', const DailyPurchasesScreen()),
            (l10n.posDrawerInventorySummary, 'inventory-summary', const InventorySummaryScreen()),
          ]),
          if (shows('report-sales-summary') || shows('report-profit-loss') || shows('expenses'))
            item(Icons.show_chart, l10n.navReports, const ReportsHubScreen()),
          if (shows('order-audit-log'))
            item(
              Icons.fact_check_outlined,
              l10n.posDrawerOrderAuditLog,
              const OrderAuditLogScreen(),
            ),
          ...group(Icons.badge_outlined, l10n.posDrawerEmployees, [
            (l10n.posDrawerEmployeesList, 'employeelist', const EmployeeManagementScreen()),
            (l10n.posDrawerUserAccount, 'useraccount', const UserAccountScreen()),
            (l10n.posDrawerRole, 'accessRole', const RoleManagementScreen()),
            (l10n.posDrawerPermission, 'permission', const PermissionScreen()),
          ]),
          ...group(Icons.settings_outlined, l10n.navSettings, [
            (l10n.settingsTitle, 'settings', const SettingsModulesScreen()),
            (l10n.settingsPosSettings, 'settings', const PosSettingsScreen()),
            (l10n.storeSettingsTitle, 'settings', const StoreSettingsScreen()),
          ]),
          // Every signed-in user: their own account and password, appearance, and this device's printer. Company, store,
          // limits, roles and modules stay behind SETTINGS_MANAGE in the Settings menu above.
          if (shows('my-account'))
            ExpansionTile(
              key: const ValueKey('my-account-device'),
              leading: const Icon(Icons.manage_accounts_outlined),
              title: Text(l10n.myAccountDeviceTitle),
              children: [
                sub(l10n.mobilePrinterTitle, const PrinterSettingsPage()),
                ListTile(
                  contentPadding: const EdgeInsets.only(left: 72, right: 16),
                  title: Text(l10n.myAccountChangePasswordButton),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => showChangePasswordDialog(context, ref),
                ),
                SwitchListTile(
                  contentPadding: const EdgeInsets.only(left: 72, right: 16),
                  title: Text(l10n.settingsDarkMode),
                  value: ref.watch(themeModeProvider).value == ThemeMode.dark,
                  onChanged: (_) => ref.read(themeModeProvider.notifier).toggle(),
                ),
              ],
            ),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.logout, color: Colors.red),
            title: Text(
              l10n.authLogout,
              style: const TextStyle(color: Colors.red),
            ),
            onTap: () => _confirmLogout(context, ref),
          ),
        ],
      ),
    );
  }
}
