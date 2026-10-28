import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/features/pos/screens/create_modifier.dart';
import 'package:frontend_flutter_pos/features/pos/screens/employee_management_screen.dart';
import 'package:frontend_flutter_pos/features/pos/screens/user_account_screen.dart';
import 'package:frontend_flutter_pos/features/pos/screens/role_management_screen.dart';
import 'package:frontend_flutter_pos/features/pos/screens/permission_screen.dart';
import 'package:frontend_flutter_pos/features/pos/screens/modifier_management.dart';
import 'package:frontend_flutter_pos/features/pos/screens/phone_screen_scan.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'core/config/app_config.dart';
import 'core/config/pos_theme.dart';
import 'core/models/auth_models.dart';
import 'core/navigation/app_navigation_keys.dart';
import 'core/providers/auth_provider.dart';
import 'core/providers/device_register_provider.dart';
import 'core/providers/language_provider.dart';
import 'core/providers/main_color_provider.dart';
import 'core/providers/me_provider.dart';
import 'core/services/approval_coordinator.dart';
import 'core/widgets/approval_dialog.dart';
import 'core/providers/store_theme_provider.dart';
import 'core/providers/theme_provider.dart';
import 'core/services/api_service.dart';
import 'core/utils/khmer_text_scaler.dart';
import 'features/pos/providers/catalog_refresh_provider.dart';
import 'features/pos/providers/order_notifications_provider.dart';
import 'features/pos/providers/qr_order_events_provider.dart';
import 'l10n/generated/app_localizations.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/pos/screens/pos_screen.dart';
import 'features/pos/screens/settings_modules_screen.dart';
import 'features/pos/screens/pos_settings_screen.dart';
import 'features/pos/screens/rewards_management_screen.dart';
import 'features/pos/screens/customer_management_screen.dart';
import 'features/pos/screens/open_ticket_page.dart';
import 'features/pos/screens/order_audit_log_screen.dart';
import 'features/pos/screens/receipts_screen.dart';
import 'features/pos/screens/store_settings_screen.dart';
import 'features/pos/screens/shift_history_screen.dart';
import 'features/pos/screens/shift_screen.dart';
import 'features/pos/screens/register_device_screen.dart';
import 'features/pos/widgets/device_binding_gate.dart';
import 'features/pos/screens/device_management_screen.dart';
import 'features/pos/screens/stores_registers_screen.dart';
import 'features/pos/screens/table_management_screen.dart';
import 'features/pos/screens/create_table.dart';
import 'features/pos/screens/reservation_list_screen.dart';
import 'features/pos/screens/item_management_screen.dart';
import 'features/pos/screens/category_management_screen.dart';
import 'features/pos/screens/unit_management_screen.dart';
import 'features/pos/screens/discount_management_screen.dart';
import 'features/inventory/screens/inventory_hub_screen.dart';
import 'features/inventory/screens/purchase_orders_screen.dart';
import 'features/pos/screens/needs_store_screen.dart';
import 'features/inventory/screens/transfer_orders_screen.dart';
import 'features/inventory/screens/stock_adjustments_screen.dart';
import 'features/inventory/screens/inventory_counts_screen.dart';
import 'features/inventory/screens/productions_screen.dart';
import 'features/inventory/screens/suppliers_screen.dart';
import 'features/inventory/screens/inventory_history_screen.dart';
import 'features/inventory/screens/inventory_valuation_screen.dart';
import 'features/inventory/screens/inventory_summary_screen.dart';
import 'features/inventory/screens/daily_purchases_screen.dart';
import 'features/reports/screens/daily_report_screen.dart';
import 'features/pos/screens/x_report_screen.dart';
import 'features/pos/screens/z_report_select_screen.dart';
import 'features/reports/screens/top_products_screen.dart';
import 'features/reports/screens/monthly_sales_screen.dart';
import 'features/reports/screens/stock_movement_screen.dart';
import 'features/reports/screens/reports_hub_screen.dart';
import 'features/reports/screens/sales_summary_report_screen.dart';
import 'features/reports/screens/sales_by_item_screen.dart';
import 'features/reports/screens/category_performance_screen.dart';
import 'features/reports/screens/cashier_performance_screen.dart';
import 'features/reports/screens/payment_mix_screen.dart';
import 'features/reports/screens/sales_report_screen.dart';
import 'features/reports/screens/sales_by_modifier_screen.dart';
import 'features/finance/models/finance_models.dart';
import 'features/finance/screens/finance_entries_screen.dart';
import 'features/reports/screens/cogs_report_screen.dart';
import 'features/reports/screens/discounts_screen.dart';
import 'features/reports/screens/income_report_screen.dart';
import 'features/reports/screens/profit_loss_screen.dart';
import 'features/reports/screens/purchase_cost_screen.dart';
import 'features/reports/screens/taxes_screen.dart';
import 'features/pos/services/printing/khmer_pdf_font.dart';
import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';
import 'dart:async';
import 'dart:io';
import 'dart:ui' show PlatformDispatcher;
import 'core/startup/startup_bootstrap.dart';
import 'features/finance/screens/owner_eod_screen.dart';
import 'features/pos/screens/drawer_shell.dart';

Future<void> main() async {
  final log = StartupLog.openNextToExe();
  log.info('=== KAKNNEA POS startup session ===');
  log.info('executable: ${Platform.resolvedExecutable}');
  log.info('os: ${Platform.operatingSystemVersion}');
  // Every error, even one nobody caught, goes to startup_log.txt (and the app keeps running).
  await runZonedGuarded<Future<void>>(() async {
    try {
      log.step('initializing Flutter engine binding');
      WidgetsFlutterBinding.ensureInitialized();
      FlutterError.onError = (final FlutterErrorDetails d) {
        log.error('Flutter error', d.exception, d.stack);
        FlutterError.presentError(d);
      };
      PlatformDispatcher.instance.onError = (final Object e, final StackTrace s) {
        log.error('uncaught error', e, s);
        return true;
      };
      log.step('engine binding ready');
      await StartupBootstrap.step<void>(log, 'AppConfig', AppConfig.initialize);
      // A settings file damaged by a power cut is moved aside first, so reading it cannot stop the app.
      await StartupBootstrap.step<void>(log, 'checking the settings file', () => StartupBootstrap.repairPreferences(log));
      // OFFLINE: pre-warm the SharedPreferences singleton so the reads at startup (session check, cart, table) are instant. If it fails
      // the app still opens; the screens then read it again on demand.
      await StartupBootstrap.step<void>(log, 'loading SharedPreferences', SharedPreferences.getInstance);
      unawaited(_prewarmPrinting());
      log.step('all pre-frame steps completed');
      runApp(const ProviderScope(child: PosApp()));
      log.step('runApp() called, waiting for first frame');
      WidgetsBinding.instance.addPostFrameCallback((_) => log.step('first frame rendered'));
    } catch (e, s) {
      log.error('startup failed', e, s);
      runApp(StartupBootstrap.errorApp(e, log));
    }
  }, (final Object e, final StackTrace s) => log.error('uncaught async error', e, s));
}

Future<void> _prewarmPrinting() async {
  try {
    await KhmerPdfFont.loadTheme();
    await CapabilityProfile.load();
  } catch (_) {
    // Printing must still work on demand even if this prewarm fails —
    // loadTheme()/load() simply run again the first time a real print
    // needs them.
  }
}

class PosApp extends ConsumerWidget {
  const PosApp({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final authState = ref.watch(authProvider);

    // ONLINE-triggered, OFFLINE cleanup: wires up ApiService's 401
    // interceptor (core/services/api_service.dart) — fired whenever any
    // ONLINE request gets rejected by the backend — to authProvider's
    // logout, which clears the OFFLINE cached session (see
    // auth_service.dart's `logout()`) so the app returns to the login
    // screen instead of holding a dead token.
    ApiService.onUnauthorized = () => ref.read(authProvider.notifier).logout();

    // 401 SESSION_REVOKED: the server ended this session on purpose (role or password changed, account switched off). Say so on
    // the login screen, and leave whatever page was open.
    ApiService.onSessionRevoked = () {
      ref.read(sessionEndedNoticeProvider.notifier).state = true;
      appNavigatorKey.currentState?.popUntil((final Route<dynamic> r) => r.isFirst);
    };

    // 403 FORBIDDEN: the user's rights may have changed on the server: re-read them (GET /api/auth/me).
    ApiService.onForbidden = () => ref.read(permissionSyncProvider).refreshNow();

    // Manager approvals (void, refund, discount above the limit, price override, large cash-out) open this dialog.
    ApprovalCoordinator.prompt = showApprovalDialogOnRoot;

    // Permissions follow the server: GET /api/auth/me on start, after sign-in and every few minutes.
    ref.watch(permissionSyncLifecycleProvider);

    // The backend disagreed with the register this POS thought it had: reload
    // the device context. The failed request is not retried (no money moves twice).
    ApiService.onRegisterMismatch =
        () => ref.read(deviceRegisterProvider.notifier).refresh();

    // Keeps the `/ws/qr-orders` connection alive for the app's whole
    // session (connect-after-login/disconnect-on-logout is wired inside
    // the provider itself — see qr_order_events_provider.dart). Watched
    // here, at the app root, purely so this StateNotifierProvider is never
    // torn down between screens; its connection state isn't otherwise used
    // by this widget.
    ref.watch(qrOrderEventsProvider);

    // Which register this POS device is bound to: loaded once after login or
    // session restore, kept alive for the whole session (read, not watched, so
    // the app root does not rebuild when it changes).
    ref.read(deviceRegisterProvider);

    // Same "never torn down between screens" reasoning as above — the
    // order-notifications bell (Register screen AppBar) must keep
    // accumulating unread orders even while the cashier is on a different
    // screen, not just while the AppBar icon happens to be mounted.
    ref.watch(orderNotificationsProvider);

    // Same reasoning again — the product grid must refresh on a
    // CATALOG_UPDATED event no matter which screen the cashier is on, not
    // just while the product grid itself happens to be mounted.
    ref.watch(catalogRefreshProvider);

    // Settings > Main Color: PosTheme.primaryGreen/Dark/Light are computed
    // getters (see pos_theme.dart), not consts — every existing call site
    // across the app reading them picks up this value with no other wiring
    // needed. Applying it here, right before theme construction, on every
    // build (this widget already rebuilds on provider change via the
    // ref.watch below) keeps PosTheme's mutable field and the provider's
    // persisted state in sync with a single, one-directional write.
    // The store's own colour (store_theme_provider.dart) wins over the device's choice when the store has set one.
    PosTheme.applyMainColor(ref.watch(effectiveMainColorProvider));
    final isKhmer = ref.watch(appLanguageProvider).isKhmer;

    return MaterialApp(
      title: 'KAKNNEA POS',
      navigatorKey: appNavigatorKey,
      scaffoldMessengerKey: appScaffoldMessengerKey,
      debugShowCheckedModeBanner: false,
      theme: PosTheme.lightTheme,
      darkTheme: PosTheme.darkTheme,
      themeMode: ref.watch(themeModeProvider).value,
      locale: ref.watch(appLanguageProvider).toLocale(),
      // Khmer text ~2-3px larger app-wide (see khmer_text_scaler.dart) —
      // applied on top of the platform's existing text-scale setting, and
      // scoped to the Flutter widget tree only, so it can never reach
      // receipt/PDF/thermal print output (a completely separate
      // package:pdf rendering path with its own literal font sizes).
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: khmerAwareTextScaler(
            MediaQuery.of(context).textScaler,
            isKhmer: isKhmer,
          ),
        ),
        child: child!,
      ),
      supportedLocales: const [Locale('en'), Locale('km')],
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routes: <String, WidgetBuilder>{
        '/login': (context) => const LoginScreen(),
        // The cart and the shift controls stay closed to a device that is not bound to a register (see DeviceBindingGate).
        '/pos': (final BuildContext context) => const DeviceBindingGate(child: PosScreen()),
      },
      // Every other page opens inside DrawerShell, which gives it the drawer.
      onGenerateRoute: (settings) {
        final builder = _shellRoutes[settings.name];
        if (builder == null) return null;
        return PageRouteBuilder<void>(
          settings: settings,
          // No transition: the shell replaces the POS view instantly.
          transitionDuration: Duration.zero,
          reverseTransitionDuration: Duration.zero,
          pageBuilder: (context, _, __) => DrawerShell(
            initialRoute: settings.name!,
            routes: _shellRoutes,
          ),
        );
      },
      // home: const PhoneScannerScreen(),
      home: authState.maybeWhen(
        data: (final User? user) =>
            user != null ? const DeviceBindingGate(child: PosScreen()) : const LoginScreen(),
        orElse: () => const LoginScreen(),
      ),
    );
  }
}

final Map<String, WidgetBuilder> _shellRoutes = <String, WidgetBuilder>{
  '/settings': (final BuildContext context) => const SettingsModulesScreen(),
  '/my-account': (final BuildContext context) =>
      const SettingsModulesScreen(deviceOnly: true),
  '/pos-settings': (final BuildContext context) => const PosSettingsScreen(),
  '/store-settings': (final BuildContext context) => const StoreSettingsScreen(),
  '/register-device': (final BuildContext context) =>
      const RegisterDeviceScreen(),
  '/stores-registers': (final BuildContext context) =>
      const StoresRegistersScreen(),
  '/devices': (final BuildContext context) => const DeviceManagementScreen(),
  '/customers': (final BuildContext context) =>
      const CustomerManagementScreen(),
  '/rewards': (final BuildContext context) => const RewardsManagementScreen(),
  '/add-customer': (final BuildContext context) => const CustomerFormScreen(),
  '/open-tickets': (final BuildContext context) => const OpenTicketPage(),
  '/receipts': (final BuildContext context) => const ReceiptsScreen(),
  '/order-audit-log': (final BuildContext context) =>
      const OrderAuditLogScreen(),
  '/shifts': (final BuildContext context) => const DeviceBindingGate(child: ShiftScreen()),
  '/shift-history': (final BuildContext context) => const ShiftHistoryScreen(),
  '/tables': (final BuildContext context) => const TableManagementScreen(),
  '/add-table': (final BuildContext context) => const CreateTable(),
  '/needs-store': (final BuildContext context) => const NeedsStoreScreen(),
  '/reservations': (final BuildContext context) =>
      const ReservationListScreen(),
  // ── Item management (full CRUD) ──
  '/items': (final BuildContext context) => const ItemManagementScreen(),
  '/add-item': (final BuildContext context) => const ProductFormScreen(
        isEdit: false,
      ),
  '/categories': (final BuildContext context) =>
      const CategoryManagementScreen(),
  '/modifiers': (final BuildContext context) => const ModifierManagement(),
  '/create-modifier': (final BuildContext context) => const CreateModifier(),
  '/units': (final BuildContext context) => const UnitManagementScreen(),
  '/discounts': (final BuildContext context) =>
      const DiscountManagementScreen(),
  // ── Inventory Management ──
  '/inventory': (final BuildContext context) => const InventoryHubScreen(),
  '/purchase-orders': (final BuildContext context) =>
      const PurchaseOrdersScreen(),
  '/transfer-orders': (final BuildContext context) =>
      const TransferOrdersScreen(),
  '/stock-adjustments': (final BuildContext context) =>
      const StockAdjustmentsScreen(),
  '/inventory-counts': (final BuildContext context) =>
      const InventoryCountsScreen(),
  '/productions': (final BuildContext context) => const ProductionsScreen(),
  '/suppliers': (final BuildContext context) => const SuppliersScreen(),
  '/inventory-history': (final BuildContext context) =>
      const InventoryHistoryScreen(),
  '/inventory-valuation': (final BuildContext context) =>
      const InventoryValuationScreen(),
  '/inventory-summary': (final BuildContext context) =>
      const InventorySummaryScreen(),
  '/daily-purchases': (final BuildContext context) =>
      const DailyPurchasesScreen(),
  // ── Reports ──
  '/reports': (final BuildContext context) => const ReportsHubScreen(),
  '/report-sales-summary': (final BuildContext context) =>
      const SalesSummaryReportScreen(),
  '/report-sales-by-item': (final BuildContext context) =>
      const SalesByItemScreen(),
  '/report-sales-by-category': (final BuildContext context) =>
      const CategoryPerformanceScreen(),
  '/report-sales-by-employee': (final BuildContext context) =>
      const CashierPerformanceScreen(),
  '/report-sales-by-payment-type': (final BuildContext context) =>
      const PaymentMixScreen(),
  '/report-receipts': (final BuildContext context) => const SalesReportScreen(),
  '/report-daily': (final BuildContext context) => const DailyReportScreen(),
  // the reports that are only reachable through the Reports hub: shell routes too, so the shell store bar is on them
  '/report-x': (final BuildContext context) => const XReportScreen(),
  '/report-z': (final BuildContext context) => const ZReportSelectScreen(),
  '/report-top-products': (final BuildContext context) => const TopProductsScreen(),
  '/report-monthly': (final BuildContext context) => const MonthlySalesScreen(),
  '/report-stock-movements': (final BuildContext context) => const StockMovementScreen(),
  '/report-sales-by-modifier': (final BuildContext context) =>
      const SalesByModifierScreen(),
  '/report-discounts': (final BuildContext context) => const DiscountsScreen(),
  '/report-taxes': (final BuildContext context) => const TaxesScreen(),
  // ── Profit & costs (Owner / Manager; the backend enforces it too) ──
  '/report-profit-loss': (final BuildContext context) =>
      const ProfitLossScreen(),
  '/report-income': (final BuildContext context) => const IncomeReportScreen(),
  '/owner-eod': (final BuildContext context) => const OwnerEodScreen(),
  '/report-cogs': (final BuildContext context) => const CogsReportScreen(),
  '/report-purchase-cost': (final BuildContext context) =>
      const PurchaseCostScreen(),
  '/expenses': (final BuildContext context) =>
      const FinanceEntriesScreen(kind: FinanceKind.expense),
  '/other-income': (final BuildContext context) =>
      const FinanceEntriesScreen(kind: FinanceKind.income),

  // --- employee ---
  '/employeelist': (final BuildContext context) =>
      const EmployeeManagementScreen(),
  '/useraccount': (final BuildContext context) => const UserAccountScreen(),
  '/accessRole': (final BuildContext context) => const RoleManagementScreen(),
  '/permission': (final BuildContext context) => const PermissionScreen(),
};
