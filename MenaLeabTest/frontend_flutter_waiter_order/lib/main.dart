import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/config/waiter_theme.dart';
import 'core/providers/auth_provider.dart';
import 'core/providers/language_provider.dart';
import 'core/providers/main_color_provider.dart';
import 'l10n/generated/app_localizations.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/waiter/screens/waiter_home_screen.dart';

void main() {
  runApp(const ProviderScope(child: WaiterOrderApp()));
}

class WaiterOrderApp extends ConsumerWidget {
  const WaiterOrderApp({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    // Settings > Main Color: WaiterTheme.primaryGreen is a computed getter
    // (see waiter_theme.dart), not a const — applying it here, right before
    // theme construction, keeps it in sync with the persisted preference
    // shared with the POS/Kitchen Display apps.
    WaiterTheme.applyMainColor(ref.watch(mainColorProvider));

    return MaterialApp(
      title: 'KAKNNEA Waiter',
      debugShowCheckedModeBanner: false,
      theme: WaiterTheme.lightTheme,
      locale: ref.watch(appLanguageProvider).toLocale(),
      supportedLocales: const [Locale('en'), Locale('km')],
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: const _AuthGate(),
    );
  }
}

/// Routes to the login screen or the waiter home screen based on
/// `authProvider` — same gate pattern as the POS/Kitchen Display apps'
/// root widget. Every other screen (table selection, product/category
/// browsing, cart, order tickets) is reached by pushing from
/// `WaiterHomeScreen`.
class _AuthGate extends ConsumerWidget {
  const _AuthGate();

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final authState = ref.watch(authProvider);

    return authState.when(
      data: (final user) =>
          user != null ? const WaiterHomeScreen() : const LoginScreen(),
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (final _, final _) => const LoginScreen(),
    );
  }
}
