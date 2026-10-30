import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/auth/session_provider.dart';
import 'core/stores/store_theme.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/login_screen.dart';
import 'features/shell/web_shell.dart';

void main() => runApp(const ProviderScope(child: AdminPanelApp()));

/// KAKNNEA back-office admin panel (Flutter Web), the successor of the retired Angular panel.
class AdminPanelApp extends ConsumerWidget {
  const AdminPanelApp({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) => MaterialApp(
        title: 'KAKNNEA Admin',
        debugShowCheckedModeBanner: false,
        theme: appTheme(ref.watch(themeColorProvider)),
        home: const AuthGate(),
      );
}

/// The saved session is read first (a page reload keeps the user signed in), then the sign-in page or the shell.
class AuthGate extends ConsumerWidget {
  const AuthGate({super.key});

  @override
  Widget build(final BuildContext context, final WidgetRef ref) => ref.watch(sessionProvider).when(
        loading: () => const Scaffold(body: Center(child: CircularProgressIndicator(key: ValueKey('session-restoring')))),
        error: (_, _) => const LoginScreen(),
        data: (user) => user == null ? const LoginScreen() : const WebShell(),
      );
}
