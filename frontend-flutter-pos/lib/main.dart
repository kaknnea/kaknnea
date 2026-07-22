import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:frontend_flutter_pos/features/pos/screens/create_modifier.dart';
import 'package:frontend_flutter_pos/features/pos/screens/modifier_management.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'core/config/app_config.dart';
import 'core/config/pos_theme.dart';
import 'core/models/auth_models.dart';
import 'core/providers/auth_provider.dart';
import 'core/providers/theme_provider.dart';
import 'core/services/api_service.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/pos/screens/pos_screen.dart';
import 'features/pos/screens/settings_modules_screen.dart';
import 'features/pos/screens/pos_settings_screen.dart';
import 'features/pos/screens/customer_management_screen.dart';
import 'features/pos/screens/open_ticket_page.dart';
import 'features/pos/screens/receipts_screen.dart';
import 'features/pos/screens/shift_screen.dart';
import 'features/pos/screens/table_management_screen.dart';
import 'features/pos/screens/item_management_screen.dart';
import 'features/pos/screens/category_management_screen.dart';
import 'features/inventory/screens/inventory_hub_screen.dart';
import 'features/reports/screens/reports_hub_screen.dart';

void main() async {
  await AppConfig.initialize();
  // Pre-warm SharedPreferences so cart restoration is instant on first load.
  await SharedPreferences.getInstance();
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
      theme: PosTheme.lightTheme,
      darkTheme: PosTheme.darkTheme,
      themeMode: ref.watch(themeModeProvider).value,
      routes: <String, WidgetBuilder>{
        '/login': (context) => const LoginScreen(),
        '/pos': (final BuildContext context) => const PosScreen(),
        '/settings': (final BuildContext context) =>
            const SettingsModulesScreen(),
        '/pos-settings': (final BuildContext context) =>
            const PosSettingsScreen(),
        '/customers': (final BuildContext context) =>
            const CustomerManagementScreen(),
        '/open-tickets': (final BuildContext context) => const OpenTicketPage(),
        '/receipts': (final BuildContext context) => const ReceiptsScreen(),
        '/shifts': (final BuildContext context) => const ShiftScreen(),
        '/tables': (final BuildContext context) =>
            const TableManagementScreen(),
        // ── Item management (full CRUD) ──
        '/items': (final BuildContext context) => const ItemManagementScreen(),
        '/add-item': (final BuildContext context) => const ProductFormScreen(
              isEdit: false,
            ),
        '/categories': (final BuildContext context) =>
            const CategoryManagementScreen(),
        '/modifiers': (final BuildContext context) =>
            const ModifierManagement(),
        '/create-modifier': (final BuildContext context) =>
            const CreateModifier(),
        // ── Inventory (read-only stock lookup) ──
        '/inventory': (final BuildContext context) =>
            const InventoryHubScreen(),
        // ── Reports ──
        '/reports': (final BuildContext context) => const ReportsHubScreen(),
      },
      home: authState.maybeWhen(
        data: (final User? user) =>
            user != null ? const PosScreen() : const LoginScreen(),
        orElse: () => const LoginScreen(),
      ),
    );
  }
}
