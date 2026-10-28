import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_config.dart';
import '../../../core/config/app_version.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../core/providers/company_provider.dart';
import '../../../core/providers/device_register_provider.dart';
import '../../../core/utils/permissions.dart';
import '../../../core/models/auth_models.dart';
import 'drawer_permissions.dart';
import '../../../core/utils/l10n_extensions.dart';
import 'drawer_shell.dart';

/// The drawer header's round badge: the company logo from Settings → Company
/// Profile when one is set (a `data:` URI, an absolute URL, or a server-relative
/// path like `/media/logo.png`), otherwise — or if it fails to load — the
/// default register icon.
class _CompanyLogoAvatar extends StatelessWidget {
  const _CompanyLogoAvatar({required this.logoUrl});

  final String? logoUrl;

  @override
  Widget build(BuildContext context) {
    final fallback = Icon(
      Icons.point_of_sale,
      color: PosTheme.primaryGreen,
      size: 28,
    );
    final image = _image(fallback);
    return CircleAvatar(
      radius: 22,
      backgroundColor: Colors.white,
      child: image == null ? fallback : ClipOval(child: image),
    );
  }

  Widget? _image(Widget fallback) {
    final raw = logoUrl?.trim();
    if (raw == null || raw.isEmpty) return null;
    Widget error(BuildContext _, Object __, StackTrace? ___) => fallback;
    const size = 44.0;
    if (raw.startsWith('data:')) {
      final comma = raw.indexOf(',');
      if (comma == -1) return null;
      try {
        return Image.memory(base64Decode(raw.substring(comma + 1)),
            width: size, height: size, fit: BoxFit.cover, errorBuilder: error);
      } catch (_) {
        return null;
      }
    }
    final url = raw.startsWith('/') ? '${AppConfig.baseUrl}$raw' : raw;
    return Image.network(url,
        width: size, height: size, fit: BoxFit.cover, errorBuilder: error);
  }
}

/// One tappable menu entry; [route] is the named route without the slash.
class _Entry {
  const _Entry(this.icon, this.title, this.route);

  final IconData icon;
  final String title;
  final String route;
}

/// A collapsible group of [_Entry]s (Reports, Items, …).
class _Group {
  const _Group(this.id, this.icon, this.title, this.entries);

  final String id;
  final IconData icon;
  final String title;
  final List<_Entry> entries;
}

/// POS navigation drawer. It is opened from the POS app bar or, on every other
/// page, from [DrawerShell]'s menu icon or an edge swipe. Picking an entry
/// shows that page and closes the drawer; group headers only expand.
class PosDrawer extends ConsumerWidget {
  const PosDrawer({super.key});

  /// Show [route] and close the drawer. Inside [DrawerShell] the shell swaps
  /// its page and closes its own drawer. On the POS screen its drawer is closed
  /// and the shell is pushed on top.
  static void _go(BuildContext context, String route) {
    final navigator = Navigator.of(context);
    final shell = DrawerShellScope.maybeOf(context);
    if (shell == null) {
      if (route == 'pos') {
        Scaffold.of(context).closeDrawer();
      } else {
        Scaffold.of(context).closeDrawer();
        navigator.pushNamed('/$route');
      }
    } else if (route == 'pos') {
      // Back to the POS screen (its drawer is already closed).
      Route<dynamic>? first;
      navigator.popUntil((r) {
        if (r.isFirst) first = r;
        return r.isFirst;
      });
      if (first?.willHandlePopInternally ?? false) navigator.pop();
    } else {
      shell.show('/$route');
    }
  }

  /// The group with only the entries [shows] allows; nothing at all when none is left (a menu with no usable entry is hidden).
  static List<Widget> _groupIfAny(_Group g, bool Function(String route) shows) {
    final visible = g.entries.where((e) => shows(e.route)).toList();
    if (visible.isEmpty) return const <Widget>[];
    return <Widget>[_GroupTile(_Group(g.id, g.icon, g.title, visible))];
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    // Every entry is shown by permission only (see DrawerPermissions): staff never see a tile that would 403, and no role
    // name is looked at.
    final user = ref.watch(currentUserProvider);
    bool shows(String route) => DrawerPermissions.canOpen(user, route);

    final inventory = _Group(
      'inventory-management',
      Icons.inventory_2_rounded,
      l10n.posDrawerInventoryManagement,
      [
        _Entry(Icons.search_rounded, l10n.posDrawerStockLookup, 'inventory'),
        _Entry(Icons.shopping_cart_outlined, l10n.posDrawerPurchaseOrders,
            'purchase-orders'),
        _Entry(Icons.swap_horiz_rounded, l10n.posDrawerTransferOrders,
            'transfer-orders'),
        _Entry(Icons.tune_rounded, l10n.posDrawerStockAdjustments,
            'stock-adjustments'),
        _Entry(Icons.playlist_add_check_rounded, l10n.posDrawerInventoryCounts,
            'inventory-counts'),
        _Entry(Icons.precision_manufacturing_outlined,
            l10n.posDrawerProductions, 'productions'),
        _Entry(Icons.local_shipping_outlined, l10n.posDrawerSuppliers,
            'suppliers'),
        _Entry(Icons.history_rounded, l10n.posDrawerInventoryHistory,
            'inventory-history'),
        _Entry(Icons.attach_money_rounded, l10n.posDrawerInventoryValuation,
            'inventory-valuation'),
        _Entry(Icons.shopping_basket_outlined, l10n.posDrawerDailyPurchases,
            'daily-purchases'),
        _Entry(Icons.insights_outlined, l10n.posDrawerInventorySummary,
            'inventory-summary'),
      ],
    );
    final receipts =
        _Group('receipts', Icons.receipt_long_rounded, l10n.navReceipts, [
      _Entry(Icons.receipt_long_rounded, l10n.navReceipts, 'receipts'),
      _Entry(Icons.fact_check_outlined, l10n.posDrawerOrderAuditLog,
          'order-audit-log'),
    ]);
    final reports =
        _Group('reports', Icons.trending_up_rounded, l10n.navReports, [
      // the hub lists every report the user may open (by category); the entries below are shortcuts to the main ones
      _Entry(Icons.dashboard_customize_rounded, l10n.navReportsHub, 'reports'),
      _Entry(Icons.date_range_rounded, l10n.reportsSalesSummary,
          'report-sales-summary'),
      _Entry(Icons.inventory_rounded, l10n.reportsSalesByItem,
          'report-sales-by-item'),
      _Entry(Icons.category_rounded, l10n.reportsSalesByCategory,
          'report-sales-by-category'),
      _Entry(Icons.person_rounded, l10n.posDrawerSalesByCashier,
          'report-sales-by-employee'),
      _Entry(Icons.payment_rounded, l10n.reportsSalesByPaymentType,
          'report-sales-by-payment-type'),
      _Entry(Icons.receipt_long_rounded, l10n.navReceipts, 'report-receipts'),
      _Entry(Icons.tune_rounded, l10n.posDrawerSalesByModifier,
          'report-sales-by-modifier'),
      _Entry(Icons.discount_rounded, l10n.reportsDiscounts, 'report-discounts'),
      _Entry(Icons.request_quote_rounded, l10n.reportsTaxes, 'report-taxes'),
      // Income needs the finance view; profit, COGS and purchase cost need the profit view .
      _Entry(Icons.trending_up_rounded, l10n.reportsProfitLossTitle,
          'report-profit-loss'),
      _Entry(Icons.point_of_sale_rounded, l10n.reportsIncomeTitle,
          'report-income'),
      _Entry(Icons.inventory_2_outlined, l10n.reportsCogsTitle, 'report-cogs'),
      _Entry(Icons.local_shipping_outlined, l10n.reportsPurchaseCostTitle,
          'report-purchase-cost'),
      _Entry(Icons.event_available_outlined, l10n.ownerEodTitle, 'owner-eod'),
    ]);
    // Expenses and Other Income are their own menu (they used to sit under Reports)
    final finance =
        _Group('finance', Icons.account_balance_wallet_outlined, l10n.navFinance, [
      _Entry(
          Icons.receipt_long_outlined, l10n.financeExpensesTitle, 'expenses'),
      _Entry(
          Icons.savings_outlined, l10n.financeOtherIncomeTitle, 'other-income'),
    ]);
    final items = _Group('items', Icons.sell_rounded, l10n.navItems, [
      _Entry(Icons.list_alt_rounded, l10n.posDrawerItemList, 'items'),
      _Entry(Icons.add_box_outlined, l10n.posDrawerAddItem, 'add-item'),
      _Entry(Icons.category_outlined, l10n.navCategories, 'categories'),
      _Entry(Icons.tune_rounded, l10n.posDrawerModifiers, 'modifiers'),
      _Entry(Icons.straighten_rounded, l10n.posDrawerUnits, 'units'),
      _Entry(Icons.percent_rounded, l10n.posDrawerDiscounts, 'discounts'),
    ]);
    final employees =
        _Group('employees', Icons.assignment_ind, l10n.posDrawerEmployees, [
      _Entry(Icons.toc_rounded, l10n.posDrawerEmployeesList, 'employeelist'),
      _Entry(Icons.account_box, l10n.posDrawerUserAccount, 'useraccount'),
      _Entry(Icons.accessibility_new, l10n.posDrawerRole, 'accessRole'),
      _Entry(Icons.paste_rounded, l10n.posDrawerPermission, 'permission'),
    ]);
    final customers =
        _Group('customers', Icons.people_outline_rounded, l10n.navCustomers, [
      _Entry(Icons.list_alt_rounded, l10n.posDrawerCustomerList, 'customers'),
      _Entry(Icons.person_add_alt_1_rounded, l10n.posDrawerAddCustomer,
          'add-customer'),
    ]);
    // Held Tickets, Tables and Reservations are one menu: "Dining & Tickets"
    final dining = _Group('dining', Icons.table_restaurant_rounded, l10n.navDiningTickets, [
      _Entry(Icons.history_rounded, l10n.posDrawerHeldTickets, 'open-tickets'),
      _Entry(Icons.list_alt_rounded, l10n.posDrawerTableList, 'tables'),
      _Entry(Icons.add_box_outlined, l10n.posDrawerAddTable, 'add-table'),
      _Entry(Icons.place_outlined, l10n.needsStoreTitle, 'needs-store'),
      _Entry(Icons.event_seat_rounded, l10n.navReservations, 'reservations'),
    ]);
    final shifts = _Group('shifts', Icons.schedule_rounded, l10n.navShiftsCash, [
      _Entry(Icons.lock_open_rounded, l10n.posDrawerManageShift, 'shifts'),
      _Entry(
          Icons.history_rounded, l10n.posDrawerShiftHistory, 'shift-history'),
      _Entry(Icons.receipt_long_rounded, l10n.xReportTitle, 'report-x'),
      _Entry(Icons.lock_clock_rounded, l10n.zReportTitle, 'report-z'),
      _Entry(Icons.point_of_sale_outlined, l10n.registerDeviceTitle, 'register-device'),
      _Entry(Icons.store_outlined, l10n.storesRegistersTitle, 'stores-registers'),
      _Entry(Icons.phonelink_setup_outlined, l10n.deviceMgmtTitle, 'devices'),
    ]);

    const gap = SizedBox(height: 8);
    final divider = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Divider(color: PosTheme.dividerColorOf(context)),
    );

    return PageStorage(
      bucket: drawerStorageBucket,
      child: Drawer(
        child: Column(
          children: [
            const _Header(),
            Expanded(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  gap,
                  if (shows('pos'))
                    _NavTile(
                      _Entry(Icons.dashboard_rounded, l10n.posDrawerRegister,
                          'pos'),
                    ),
                  ..._groupIfAny(dining, shows),
                  ..._groupIfAny(inventory, shows),
                  ..._groupIfAny(receipts, shows),
                  ..._groupIfAny(reports, shows),
                  ..._groupIfAny(finance, shows),
                  ..._groupIfAny(items, shows),
                  ..._groupIfAny(employees, shows),
                  divider,
                  ..._groupIfAny(customers, shows),
                  ..._groupIfAny(shifts, shows),
                  divider,
                  if (shows('my-account'))
                    _NavTile(
                      _Entry(Icons.manage_accounts_outlined,
                          l10n.myAccountDeviceTitle, 'my-account'),
                    ),
                  if (shows('settings'))
                    _NavTile(
                      _Entry(Icons.settings_outlined, l10n.navSettings,
                          'settings'),
                    ),
                  if (shows('store-settings'))
                    _NavTile(
                      _Entry(Icons.storefront_outlined, l10n.storeSettingsTitle,
                          'store-settings'),
                    ),
                  const _LogoutTile(),
                ],
              ),
            ),
            const PosDrawerFooter(),
          ],
        ),
      ),
    );
  }
}

// ───────────────── Header / footer ─────────────────

class _Header extends ConsumerWidget {
  const _Header();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 48, 16, 20),
      // Solid color, not a LinearGradient: on some client Windows GPUs/drivers
      // the gradient painted nothing, leaving a white header with invisible
      // white text.
      color: PosTheme.primaryGreen,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(4),
            decoration: const BoxDecoration(
              color: Colors.white24,
              shape: BoxShape.circle,
            ),
            child: _CompanyLogoAvatar(
              logoUrl: ref.watch(companyProfileProvider).valueOrNull?['logoUrl']
                  as String?,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            // Live business name from Settings → Company Profile — see
            // core/providers/company_provider.dart. Falls back to the generic
            // app name while loading/offline/unset.
            watchCompanyName(ref,
                fallback: '${context.l10n.appName} ${context.l10n.navPos}'),
            overflow: TextOverflow.ellipsis,
            maxLines: 1,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 22,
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
                context.l10n.posDrawerOnlineStatus,
                style: TextStyle(
                  color: Colors.white.withOpacity(0.85),
                  fontSize: 15,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The drawer footer: the store and register THIS device is assigned to (from the backend, via the register it is
/// bound to) and the real app version. Nothing is guessed: while the device context is loading or unknown it shows
/// a dash, and an unassigned device says so.
class PosDrawerFooter extends ConsumerWidget {
  const PosDrawerFooter({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hint = PosTheme.textHintOf(context);
    final device = ref.watch(deviceRegisterProvider).valueOrNull;
    final String place;
    if (device == null) {
      place = '—';
    } else if (device.deviceBound) {
      final store = device.storeName?.trim() ?? '';
      final register = device.registerLabel ?? '';
      place = [if (store.isNotEmpty) store, if (register.isNotEmpty) register].join(' · ');
    } else {
      place = context.l10n.registerDeviceNotAssigned;
    }
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(color: PosTheme.dividerColorOf(context)),
        ),
      ),
      child: Row(
        children: [
          Icon(Icons.store_outlined, size: 18, color: hint),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              place,
              key: const ValueKey('drawer-footer-place'),
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 14, color: hint),
            ),
          ),
          Text('v$kAppVersionName', key: const ValueKey('drawer-footer-version'), style: TextStyle(fontSize: 13, color: hint)),
        ],
      ),
    );
  }
}

// ───────────────── Tiles ─────────────────

/// The entry for the page being shown. Outside [DrawerShell] that is the POS
/// screen, i.e. Register.
bool _isCurrent(BuildContext context, String route) =>
    (DrawerShellScope.maybeOf(context)?.route ?? '/pos') == '/$route';

/// Active-entry highlight: the brand green at 80% opacity, with white content.
Color _activeFill() => PosTheme.primaryGreen.withValues(alpha: 0.8);

/// Top-level entry.
class _NavTile extends StatelessWidget {
  const _NavTile(this.entry);

  final _Entry entry;

  @override
  Widget build(BuildContext context) {
    final selected = _isCurrent(context, entry.route);
    final color = selected ? Colors.white : PosTheme.textPrimaryOf(context);
    return ListTile(
      leading: Icon(entry.icon, color: color, size: 24),
      title: Text(
        entry.title,
        style: TextStyle(
          fontSize: 17,
          fontWeight: FontWeight.w500,
          color: color,
        ),
      ),
      trailing: Icon(
        Icons.chevron_right,
        size: 20,
        color: selected ? Colors.white : PosTheme.textHintOf(context),
      ),
      selected: selected,
      selectedTileColor: _activeFill(),
      onTap: () => PosDrawer._go(context, entry.route),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16),
      horizontalTitleGap: 12,
      dense: true,
    );
  }
}

/// Entry inside a [_GroupTile].
class _SubTile extends StatelessWidget {
  const _SubTile(this.entry);

  final _Entry entry;

  @override
  Widget build(BuildContext context) {
    final selected = _isCurrent(context, entry.route);
    final hint = selected ? Colors.white : PosTheme.textHintOf(context);
    return ListTile(
      leading: Icon(entry.icon, size: 21, color: hint),
      title: Text(
        entry.title,
        style: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w400,
          color: selected ? Colors.white : PosTheme.textPrimaryOf(context),
        ),
      ),
      trailing: Icon(Icons.chevron_right, size: 18, color: hint),
      selected: selected,
      selectedTileColor: _activeFill(),
      onTap: () => PosDrawer._go(context, entry.route),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      contentPadding: const EdgeInsets.only(left: 20, right: 16),
      horizontalTitleGap: 10,
      dense: true,
    );
  }
}

/// Collapsible group. Expanded state is kept by [drawerStorageBucket], so it
/// survives the drawer being rebuilt on another page.
class _GroupTile extends StatelessWidget {
  const _GroupTile(this.group);

  final _Group group;

  @override
  Widget build(BuildContext context) {
    return ExpansionTile(
      key: PageStorageKey<String>('${group.id}-expansion-menu'),
      leading: Icon(
        group.icon,
        color: PosTheme.textPrimaryOf(context),
        size: 24,
      ),
      title: Text(
        group.title,
        style: TextStyle(
          fontSize: 17,
          fontWeight: FontWeight.w500,
          color: PosTheme.textPrimaryOf(context),
        ),
      ),
      iconColor: PosTheme.primaryGreen,
      collapsedIconColor: PosTheme.textHintOf(context),
      tilePadding: const EdgeInsets.symmetric(horizontal: 16),
      childrenPadding: const EdgeInsets.only(left: 20, right: 4, bottom: 8),
      // Removes the default borders.
      shape: const Border(),
      collapsedShape: const Border(),
      children: [for (final e in group.entries) _SubTile(e)],
    );
  }
}

class _LogoutTile extends ConsumerWidget {
  const _LogoutTile();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ListTile(
      leading: const Icon(
        Icons.logout_rounded,
        color: PosTheme.errorRed,
        size: 24,
      ),
      title: Text(
        context.l10n.authLogout,
        style: const TextStyle(
          fontSize: 17,
          fontWeight: FontWeight.w500,
          color: PosTheme.errorRed,
        ),
      ),
      trailing: Icon(
        Icons.chevron_right,
        size: 20,
        color: PosTheme.textHintOf(context),
      ),
      onTap: () async {
        final authNotifier = ref.read(authProvider.notifier);
        final navigator = Navigator.of(context);

        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: Text(context.l10n.authLogout),
            content: Text(context.l10n.posDrawerLogoutConfirm),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: Text(context.l10n.commonCancel),
              ),
              ElevatedButton(
                onPressed: () => Navigator.of(dialogContext).pop(true),
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.errorRed,
                  foregroundColor: Colors.white,
                ),
                child: Text(context.l10n.authLogout),
              ),
            ],
          ),
        );
        if (confirmed != true) return;

        await authNotifier.logout();
        if (!navigator.mounted) return;
        navigator.pushNamedAndRemoveUntil('/login', (route) => false);
      },
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16),
      horizontalTitleGap: 12,
      dense: true,
    );
  }
}
