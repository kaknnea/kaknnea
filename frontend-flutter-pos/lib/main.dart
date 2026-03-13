import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/config/app_config.dart';
import 'core/models/auth_models.dart';
import 'core/providers/auth_provider.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/pos/screens/pos_screen.dart';
import 'features/pos/screens/settings_modules_screen.dart';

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

    return MaterialApp(
      title: AppConfig.appName,
      routes: <String, WidgetBuilder>{
        '/pos': (final BuildContext context) => const PosScreen(),
        '/settings': (final BuildContext context) =>
            const SettingsModulesScreen(),
        '/cart': (final BuildContext context) => const CartScreen(),
      },
      theme: ThemeData(
        primaryColor: AppConfig.primaryColor,
        colorScheme: ColorScheme.fromSeed(
          seedColor: AppConfig.primaryColor,
          secondary: AppConfig.secondaryColor,
        ),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(
          centerTitle: true,
          elevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(AppConfig.defaultBorderRadius),
          ),
          filled: true,
        ),
      ),
      home: authState.maybeWhen(
        data: (final User? user) =>
            user != null ? const PosScreen() : const LoginScreen(),
        orElse: () => const LoginScreen(),
      ),
    );
  }
}
