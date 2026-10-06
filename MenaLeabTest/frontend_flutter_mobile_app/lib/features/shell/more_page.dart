import 'package:flutter/material.dart';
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
import '../pos/screens/employee_management_screen.dart';
import '../pos/screens/item_management_screen.dart';
import '../pos/screens/modifier_management.dart';
import '../pos/screens/order_audit_log_screen.dart';
import '../pos/screens/permission_screen.dart';
import '../pos/screens/pos_settings_screen.dart';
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
/// Like the desktop drawer, Discounts and the Order Audit Log are shown only
/// to OWNER and MANAGER (the backend rejects everyone else). The other areas
/// are listed for every signed-in user; the backend decides what each role
/// may actually open, and a refused request shows its error on the screen.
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
    final isOwnerOrManager =
        roles.contains('OWNER') || roles.contains('MANAGER');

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

    return Scaffold(
      appBar: AppBar(title: Text(l10n.mobileNavMore)),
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
          ExpansionTile(
            leading: const Icon(Icons.storefront_outlined),
            title: Text(l10n.navShifts),
            children: [
              sub(l10n.posDrawerManageShift, const ShiftScreen()),
              sub(l10n.posDrawerShiftHistory, const ShiftHistoryScreen()),
            ],
          ),
          ExpansionTile(
            leading: const Icon(Icons.table_restaurant_outlined),
            title: Text(l10n.navTables),
            children: [
              sub(l10n.posDrawerTableList, const TableManagementScreen()),
              sub(l10n.navReservations, const ReservationListScreen()),
            ],
          ),
          ExpansionTile(
            leading: const Icon(Icons.sell_outlined),
            title: Text(l10n.navItems),
            children: [
              sub(l10n.posDrawerItemList, const ItemManagementScreen()),
              sub(l10n.navCategories, const CategoryManagementScreen()),
              sub(l10n.posDrawerModifiers, const ModifierManagement()),
              sub(l10n.posDrawerUnits, const UnitManagementScreen()),
              if (isOwnerOrManager)
                sub(l10n.posDrawerDiscounts, const DiscountManagementScreen()),
            ],
          ),
          ExpansionTile(
            leading: const Icon(Icons.people_outline),
            title: Text(l10n.navCustomers),
            children: [
              sub(l10n.posDrawerCustomerList, const CustomerManagementScreen()),
              sub(l10n.rewardsManagementTitle, const RewardsManagementScreen()),
            ],
          ),
          ExpansionTile(
            leading: const Icon(Icons.inventory_2_outlined),
            title: Text(l10n.posDrawerInventoryManagement),
            children: [
              sub(l10n.posDrawerStockLookup, const InventoryHubScreen()),
              sub(l10n.posDrawerPurchaseOrders, const PurchaseOrdersScreen()),
              sub(l10n.posDrawerSuppliers, const SuppliersScreen()),
              sub(l10n.posDrawerTransferOrders, const TransferOrdersScreen()),
              sub(
                l10n.posDrawerStockAdjustments,
                const StockAdjustmentsScreen(),
              ),
              sub(l10n.posDrawerInventoryCounts, const InventoryCountsScreen()),
              sub(l10n.posDrawerProductions, const ProductionsScreen()),
              sub(
                l10n.posDrawerInventoryHistory,
                const InventoryHistoryScreen(),
              ),
              sub(
                l10n.posDrawerInventoryValuation,
                const InventoryValuationScreen(),
              ),
              sub(l10n.posDrawerDailyPurchases, const DailyPurchasesScreen()),
              sub(
                l10n.posDrawerInventorySummary,
                const InventorySummaryScreen(),
              ),
            ],
          ),
          item(Icons.show_chart, l10n.navReports, const ReportsHubScreen()),
          if (isOwnerOrManager)
            item(
              Icons.fact_check_outlined,
              l10n.posDrawerOrderAuditLog,
              const OrderAuditLogScreen(),
            ),
          ExpansionTile(
            leading: const Icon(Icons.badge_outlined),
            title: Text(l10n.posDrawerEmployees),
            children: [
              sub(
                l10n.posDrawerEmployeesList,
                const EmployeeManagementScreen(),
              ),
              sub(l10n.posDrawerUserAccount, const UserAccountScreen()),
              sub(l10n.posDrawerRole, const RoleManagementScreen()),
              sub(l10n.posDrawerPermission, const PermissionScreen()),
            ],
          ),
          ExpansionTile(
            leading: const Icon(Icons.settings_outlined),
            title: Text(l10n.navSettings),
            children: [
              sub(l10n.settingsTitle, const SettingsModulesScreen()),
              sub(l10n.settingsPosSettings, const PosSettingsScreen()),
              sub(l10n.mobilePrinterTitle, const PrinterSettingsPage()),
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
