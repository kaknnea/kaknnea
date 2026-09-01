import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/models/order.dart';
import '../core/providers/table_session_provider.dart';
import '../features/cart/screens/cart_screen.dart';
import '../features/menu/screens/menu_screen.dart';
import '../features/order/screens/confirm_screen.dart';
import '../features/order/screens/order_sent_screen.dart';
import '../features/order/screens/order_status_screen.dart';
import '../features/table/screens/root_screen.dart';
import '../features/table/screens/table_gate_screen.dart';

/// Path-based routing so `/table/:token` is a real, shareable, refreshable
/// URL — this app is opened directly from a scanned QR code, so the token
/// must live in the URL rather than in-memory-only navigation state.
///
/// Every `/table/:token/*` sub-route (menu, cart, confirm, order-sent,
/// order-status) redirects back to the `/table/:token` gate unless that
/// table has already been resolved for the current session — this makes a
/// cold refresh on e.g. `/table/abc/cart` re-validate the table instead of
/// rendering with stale/absent data.
final goRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/',
    redirect: (context, state) {
      final path = state.uri.path;
      final match = RegExp(r'^/table/([^/]+)(/.*)?$').firstMatch(path);
      if (match == null) return null;

      final token = match.group(1)!;
      final subPath = match.group(2);
      if (subPath == null || subPath.isEmpty) {
        // This IS the gate route — it resolves the table itself.
        return null;
      }

      final session = ref.read(tableSessionProvider);
      final isResolvedForThisTable =
          session.status == TableSessionStatus.ready && session.token == token;
      final isKnownButBlocked =
          session.token == token &&
          (session.status == TableSessionStatus.invalidToken ||
              session.status == TableSessionStatus.inactiveTable ||
              session.status == TableSessionStatus.networkError);
      if (isResolvedForThisTable || isKnownButBlocked) {
        return null;
      }
      return '/table/$token';
    },
    routes: [
      GoRoute(path: '/', builder: (context, state) => const RootScreen()),
      GoRoute(
        path: '/table/:token',
        builder: (context, state) =>
            TableGateScreen(token: state.pathParameters['token']!),
      ),
      GoRoute(
        path: '/table/:token/menu',
        builder: (context, state) =>
            MenuScreen(token: state.pathParameters['token']!),
      ),
      GoRoute(
        path: '/table/:token/cart',
        builder: (context, state) =>
            CartScreen(token: state.pathParameters['token']!),
      ),
      GoRoute(
        path: '/table/:token/confirm',
        builder: (context, state) =>
            ConfirmScreen(token: state.pathParameters['token']!),
      ),
      GoRoute(
        path: '/table/:token/order-sent/:saleId',
        builder: (context, state) => OrderSentScreen(
          token: state.pathParameters['token']!,
          saleId: int.parse(state.pathParameters['saleId']!),
          confirmation: state.extra as OrderConfirmation?,
        ),
      ),
      GoRoute(
        path: '/table/:token/order/:saleId',
        builder: (context, state) => OrderStatusScreen(
          token: state.pathParameters['token']!,
          saleId: int.parse(state.pathParameters['saleId']!),
        ),
      ),
    ],
  );
});
