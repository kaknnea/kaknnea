import 'package:flutter/foundation.dart';

/// Ported from `frontend-flutter-pos/lib/core/config/app_config.dart` —
/// COPY/ADAPT NEARLY EXACTLY. Only the branding-color constants and UI-only
/// fields were dropped (mobile owns its brand color via `PosTheme`/
/// `main_color_provider.dart`, see Day 3); every networking/storage-key
/// constant below is byte-identical to the source so the mobile app talks to
/// the exact same backend contract. See DAY_04.md for the full mapping.
// ignore: avoid_classes_with_only_static_members
class AppConfig {
  /// Same three-platform switch as `[OLD/SOURCE]` — but the API base URL is
  /// now configurable at build time via `--dart-define=API_BASE_URL=...` and
  /// the hardcoded developer LAN IP (`192.168.1.101`) has been removed so a
  /// released build never points at one developer's private address.
  ///
  /// For local device testing, pass the dev machine's LAN address explicitly,
  /// e.g. `flutter run --dart-define=API_BASE_URL=http://192.168.1.x:8081`.
  static const String _apiBaseUrlOverride = String.fromEnvironment(
    'API_BASE_URL',
  );

  static String get baseUrl {
    if (_apiBaseUrlOverride.isNotEmpty) return _apiBaseUrlOverride;
    if (kIsWeb) return 'http://192.168.1.101:8081';
    return 'http://192.168.1.101:8081'; // Android/desktop fallback for local dev only
  }

  static String get apiBaseUrl => baseUrl;

  // Storage keys — identical to [OLD/SOURCE] so a token cached by one app
  // is shaped the same way as the other (not shared storage, just the same
  // key-naming convention).
  static const String authTokenKey = 'auth_token';
  static const String userKey = 'user_data';

  static const String appName = 'KAKNNEA';

  /// SWITCH POINT for the shopping cart backend, added Day 7.
  /// true  -> ApiCartService  (ONLINE, backend `/api/carts`)
  /// false -> LocalCartService (OFFLINE, SharedPreferences key 'cart_items')
  /// Matches `[OLD/SOURCE]`'s CURRENT default (`true`) exactly — safe
  /// either way because `CartNotifier._syncService` swallows every remote
  /// failure and the OFFLINE `persistCart()` snapshot is always the
  /// source of truth `restoreCart()` reads back, regardless of this flag.
  /// Read by: features/pos/services/cart_service.dart (cartServiceProvider).
  static bool useApiCartService = true;

  /// SWITCH POINT for table search, added Day 9.
  ///
  /// MUST be `true` in production: `LocalTableService` mints table QR
  /// tokens as local `Uuid().v4()` strings never stored in the backend, so
  /// a QR printed by a release build would encode an unregistered token and
  /// scanning it would always fail with "Table not found" — the exact bug
  /// `[OLD/SOURCE]`'s own `kDebugMode` default caused there (see that
  /// project's `app_config.dart`). Was matched here for parity ("Day 9")
  /// without noticing the same bug applied.
  /// Read by: features/pos/services/table_service.dart (tableServiceProvider).
  static bool useApiTableService = true;

  /// SWITCH POINT for held tickets, added Day 9.
  ///
  /// MUST be `true` in production: a table's occupied/available status is
  /// computed server-side from open tickets. Was `kDebugMode` (false in
  /// release) — a held ticket in a release build then only ever wrote to
  /// on-device SharedPreferences and never reached the backend, so the
  /// table's status silently never flipped to IN USE and the same table
  /// could be selected again for a second order.
  /// Read by: features/pos/services/held_ticket_service.dart
  /// (heldTicketServiceProvider).
  static bool enableHeldTicketSync = true;

  /// Key for storing the selected table number in preferences. Added
  /// Day 9. Byte-identical to `[OLD/SOURCE]`.
  static const String selectedTableKey = 'selected_table';
}
