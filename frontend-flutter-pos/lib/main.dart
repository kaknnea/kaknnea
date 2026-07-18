import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/config/app_config.dart';
import 'core/config/pos_theme.dart';
import 'core/models/auth_models.dart';
import 'core/providers/auth_provider.dart';
import 'core/services/api_service.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/pos/screens/pos_screen.dart';
import 'features/pos/screens/settings_modules_screen.dart';
import 'features/pos/screens/customer_management_screen.dart';
import 'features/pos/screens/open_ticket_page.dart';
import 'features/pos/screens/receipts_screen.dart';
import 'features/pos/screens/shift_screen.dart';
import 'features/pos/screens/table_management_screen.dart';
import 'features/inventory/screens/inventory_hub_screen.dart';
import 'features/inventory/screens/stock_adjustments_screen.dart';
import 'features/inventory/screens/inventory_count_screen.dart';
import 'features/inventory/screens/purchase_orders_screen.dart';
import 'features/inventory/screens/transfer_orders_screen.dart';
import 'features/inventory/screens/inventory_history_screen.dart';
import 'features/inventory/screens/inventory_valuation_screen.dart';
import 'features/inventory/screens/suppliers_screen.dart';

import 'pos/screens/cart_screen.dart';

void main() async {
  await AppConfig.initialize();
  runApp(const ProviderScope(child: PosApp()));
}

class PosApp extends ConsumerWidget {
  const PosApp({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final authState = ref.watch(authProvider);

    // When the backend rejects the session (HTTP 401), log the user out so
    // the app returns to the login screen instead of holding a dead token.
    ApiService.onUnauthorized = () => ref.read(authProvider.notifier).logout();

    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      routes: <String, WidgetBuilder>{
        '/pos': (final BuildContext context) => const PosScreen(),
        '/settings': (final BuildContext context) =>
            const SettingsModulesScreen(),
        '/customers': (final BuildContext context) =>
            const CustomerManagementScreen(),
        '/open-tickets': (final BuildContext context) =>
            const OpenTicketPage(),
        '/receipts': (final BuildContext context) => const ReceiptsScreen(),
        '/shifts': (final BuildContext context) => const ShiftScreen(),
        '/tables': (final BuildContext context) =>
            const TableManagementScreen(),
        '/cart': (final BuildContext context) => const CartScreen(),
        // ── Inventory routes ──
        '/inventory': (final BuildContext context) =>
            const InventoryHubScreen(),
        '/inventory/stock-adjustments': (final BuildContext context) =>
            const StockAdjustmentsScreen(),
        '/inventory/counts': (final BuildContext context) =>
            const InventoryCountScreen(),
        '/inventory/purchase-orders': (final BuildContext context) =>
            const PurchaseOrdersScreen(),
        '/inventory/transfers': (final BuildContext context) =>
            const TransferOrdersScreen(),
        '/inventory/history': (final BuildContext context) =>
            const InventoryHistoryScreen(),
        '/inventory/valuation': (final BuildContext context) =>
            const InventoryValuationScreen(),
        '/inventory/suppliers': (final BuildContext context) =>
            const SuppliersScreen(),
      },
      theme: PosTheme.lightTheme,
      home: authState.maybeWhen(
        data: (final User? user) =>
            user != null ? const PosScreen() : const LoginScreen(),
        orElse: () => const LoginScreen(),
      ),
    );
  }
}
