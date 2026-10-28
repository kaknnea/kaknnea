import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers/auth_provider.dart';
import '../app_landing.dart';
import '../screens/no_access_screen.dart';

/// Shows [child] only to a user who may open [route] (see [RouteAccess]); everyone else gets [NoAccessScreen] in its place. It follows
/// permission changes, so a page whose right is taken away closes at once. The server still checks every request: this only keeps a page
/// that would answer 403 from opening.
class RouteGuard extends ConsumerWidget {
  const RouteGuard({super.key, required this.route, required this.child});

  final String route;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    // signed out: the login flow owns the screen (the page is about to be replaced)
    if (user == null) return child;
    return RouteAccess.canOpen(user, route) ? child : NoAccessScreen(key: ValueKey('no-access:$route'));
  }
}
