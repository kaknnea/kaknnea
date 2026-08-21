/// App-wide configuration. The API base URL is configurable at build time
/// via `--dart-define=API_BASE_URL=https://your-backend.example.com` — the
/// localhost fallback below is for local development only and must never be
/// relied on in a deployed build (this app is served from an arbitrary
/// domain scanned via QR code, so `localhost` will never resolve to the
/// real backend once deployed).
// ignore: avoid_classes_with_only_static_members
class AppConfig {
  static const String _apiBaseUrlOverride = String.fromEnvironment(
    'API_BASE_URL',
  );

  static String get apiBaseUrl => _apiBaseUrlOverride.isNotEmpty
      ? _apiBaseUrlOverride
      : 'http://192.168.1.101:8081';

  static const String appName = 'QR Menu';

  /// Base path for every public QR endpoint on the backend.
  static const String qrApiBasePath = '/api/public/qr';

  // SharedPreferences keys.
  static const String tableTokenKey = 'qr_table_token';
  static const String cartKeyPrefix = 'qr_cart_';
  static const String languageKey = 'qr_language';
}
