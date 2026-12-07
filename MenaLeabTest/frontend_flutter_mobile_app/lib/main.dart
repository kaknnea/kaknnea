import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/config/app_config.dart';
import 'core/config/pos_theme.dart';
import 'core/models/auth_models.dart';
import 'core/navigation/app_navigation_keys.dart';
import 'core/providers/auth_provider.dart';
import 'core/providers/language_provider.dart';
import 'core/providers/me_provider.dart';
import 'core/services/approval_coordinator.dart';
import 'core/widgets/approval_dialog.dart';
import 'core/providers/main_color_provider.dart';
import 'core/providers/store_context_provider.dart';
import 'core/providers/theme_provider.dart';
import 'core/utils/khmer_text_scaler.dart';
import 'features/pos/providers/catalog_refresh_provider.dart';
import 'features/pos/providers/order_notifications_provider.dart';
import 'features/pos/providers/qr_order_events_provider.dart';
import 'core/services/api_service.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/shell/app_shell.dart';
import 'l10n/generated/app_localizations.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await AppConfig.initialize();
  await SharedPreferences.getInstance();
  runApp(const ProviderScope(child: MobilePosApp()));
}

class MobilePosApp extends ConsumerStatefulWidget {
  const MobilePosApp({super.key});

  @override
  ConsumerState<MobilePosApp> createState() => _MobilePosAppState();
}

class _MobilePosAppState extends ConsumerState<MobilePosApp> {
  /// True once the saved session has been checked. The spinner is only for
  /// that first check: a later `loading` (an in-flight login) must keep the
  /// login screen mounted, or its fields and error message would be lost.
  bool _sessionChecked = false;

  @override
  void initState() {
    super.initState();
    // A 401 from any request clears the session and pops back to the login screen.
    ApiService.onUnauthorized = () {
      ref.read(authProvider.notifier).logout();
      appNavigatorKey.currentState?.popUntil((final Route<dynamic> r) => r.isFirst);
    };
    // 401 SESSION_REVOKED: the server ended this session on purpose (role or password changed, account switched off).
    ApiService.onSessionRevoked = () {
      ref.read(sessionEndedNoticeProvider.notifier).state = true;
      appNavigatorKey.currentState?.popUntil((final Route<dynamic> r) => r.isFirst);
    };
    // 401 DEVICE_TERMINATED: a manager removed this phone.
    ApiService.onDeviceTerminated = () {
      ref.read(deviceRevokedProvider.notifier).state = true;
      appNavigatorKey.currentState?.popUntil((final Route<dynamic> r) => r.isFirst);
    };
    // 403 FORBIDDEN: the user's rights may have changed on the server: re-read them (GET /api/auth/me).
    ApiService.onForbidden = () => ref.read(permissionSyncProvider).refreshNow();
    // Manager approvals (void, refund, discount above the limit, price override, large cash-out) open this dialog.
    ApprovalCoordinator.prompt = showApprovalDialogOnRoot;
  }

  @override
  void dispose() {
    ApiService.onUnauthorized = null;
    ApiService.onSessionRevoked = null;
    ApiService.onDeviceTerminated = null;
    ApiService.onForbidden = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    PosTheme.applyMainColor(ref.watch(mainColorProvider));
    final isKhmer = ref.watch(appLanguageProvider).isKhmer;
    final authState = ref.watch(authProvider);

    return MaterialApp(
      title: 'KAKNNEA POS',
      navigatorKey: appNavigatorKey,
      scaffoldMessengerKey: appScaffoldMessengerKey,
      debugShowCheckedModeBanner: false,
      theme: PosTheme.lightTheme,
      darkTheme: PosTheme.darkTheme,
      themeMode: ref.watch(themeModeProvider).value,
      locale: ref.watch(appLanguageProvider).toLocale(),
      // Khmer text a little larger app-wide, never reaching print output.
      builder: (context, child) => _MobileSessionKeepAlive(
        child: MediaQuery(
          data: MediaQuery.of(context).copyWith(
            textScaler: khmerAwareTextScaler(
              MediaQuery.of(context).textScaler,
              isKhmer: isKhmer,
            ),
          ),
          child: child!,
        ),
      ),
      supportedLocales: const [Locale('en'), Locale('km')],
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: _home(authState),
    );
  }

  Widget _home(AsyncValue<User?> authState) {
    if (!authState.isLoading) _sessionChecked = true;
    if (authState.isLoading && !_sessionChecked) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    final user = authState.valueOrNull;
    return user != null ? const AppShell() : const LoginScreen();
  }
}

/// Keeps background live feeds & permission sync alive without rebuilding the root MaterialApp.
class _MobileSessionKeepAlive extends ConsumerWidget {
  const _MobileSessionKeepAlive({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(qrOrderEventsProvider);
    ref.watch(orderNotificationsProvider);
    ref.watch(catalogRefreshProvider);
    ref.watch(storeContextProvider);
    ref.watch(permissionSyncLifecycleProvider);
    return child;
  }
}
