import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Stores the JWT + cached user session in the platform Keychain/Keystore
/// (via `flutter_secure_storage`) instead of plaintext SharedPreferences.
///
/// This closes the "token sits unencrypted in app storage" finding: the
/// bearer token (and the roles/permissions user JSON) previously lived in
/// `SharedPreferences` (`AppConfig.authTokenKey` / `userKey`) where any
/// process with the app's data dir could read them. Keychain (iOS) /
/// Android Keystore-backed EncryptedSharedPreferences are the correct place
/// for credentials.
///
/// Every method is defensive: if the platform plugin is unavailable (e.g.
/// in a widget test with no method-channel host), reads return `null` and
/// writes/clears are no-ops rather than throwing — so callers degrade
/// gracefully instead of crashing on startup/login.
class SecureTokenStore {
  const SecureTokenStore();

  // `AndroidOptions(encryptedSharedPreferences: true)` was removed: it's
  // deprecated in flutter_secure_storage v10 (Jetpack Security is deprecated
  // by Google) and ignored — v10 already encrypts with its own cipher
  // migration, so the default options are correct.
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  static const String _tokenKey = 'auth_token';
  static const String _userKey = 'user_data';

  Future<String?> readToken() async {
    try {
      return await _storage.read(key: _tokenKey);
    } catch (_) {
      return null;
    }
  }

  Future<String?> readUser() async {
    try {
      return await _storage.read(key: _userKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> writeToken(String token) async {
    try {
      await _storage.write(key: _tokenKey, value: token);
    } catch (_) {
      // Best-effort; ignore plugin-unavailable failures.
    }
  }

  Future<void> writeUser(String userJson) async {
    try {
      await _storage.write(key: _userKey, value: userJson);
    } catch (_) {
      // Best-effort; ignore plugin-unavailable failures.
    }
  }

  Future<void> clear() async {
    try {
      await _storage.delete(key: _tokenKey);
      await _storage.delete(key: _userKey);
    } catch (_) {
      // Best-effort; ignore plugin-unavailable failures.
    }
  }
}
