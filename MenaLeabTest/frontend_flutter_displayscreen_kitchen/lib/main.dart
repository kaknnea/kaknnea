import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/providers/auth_provider.dart';
import 'core/providers/language_provider.dart';
import 'core/providers/main_color_provider.dart';
import 'l10n/generated/app_localizations.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/kitchen/screens/kitchen_display_screen.dart';

void main() {
  runApp(const ProviderScope(child: KitchenDisplayApp()));
}

class KitchenDisplayApp extends ConsumerWidget {
  const KitchenDisplayApp({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    return MaterialApp(
      title: 'Kitchen Display',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: ref.watch(mainColorProvider)),
        useMaterial3: true,
        // Khmer script falls back to this bundled font wherever the
        // default font lacks the glyphs — same font used by the printed
        // ticket's rendering path (see kitchen_ticket_pdf_service.dart),
        // so screen and paper stay visually consistent.
        fontFamilyFallback: const ['NotoSansKhmer'],
      ),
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

/// Routes to the login screen or the kitchen display based on `authProvider`
/// — same gate pattern as the POS/mobile apps' root widget, minus routing
/// (this app has no other screens yet).
class _AuthGate extends ConsumerWidget {
  const _AuthGate();

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final authState = ref.watch(authProvider);

    return authState.when(
      data: (final user) =>
          user != null ? const KitchenDisplayScreen() : const LoginScreen(),
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (final _, final _) => const LoginScreen(),
    );
  }
}
