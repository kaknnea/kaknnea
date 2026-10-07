import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import '../config/app_config.dart';

/// The stable identity of THIS POS installation.
///
/// Created the first time it is asked for, persisted under
/// [AppConfig.terminalIdKey], and reused on every later launch, login and
/// request. It belongs to the device, not to the session: logout and token
/// expiry never touch it, and the cashier never types it. The backend binds a
/// register to this id (Phase 2A); the id itself carries no authority.
class TerminalIdService {
  TerminalIdService._();

  static String? _cached;
  static Future<String>? _pending;

  /// The persisted terminal id, generating and saving one on first use.
  static Future<String> getOrCreate() {
    final cached = _cached;
    if (cached != null) return Future<String>.value(cached);
    // Concurrent first callers share one load, so only one id is ever created.
    return _pending ??= _load();
  }

  static Future<String> _load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final existing = prefs.getString(AppConfig.terminalIdKey);
      if (existing != null && existing.trim().isNotEmpty) {
        return _cached = existing.trim();
      }
      final created = 'POS-${const Uuid().v4()}';
      await prefs.setString(AppConfig.terminalIdKey, created);
      return _cached = created;
    } finally {
      _pending = null;
    }
  }

  /// Test hook: forget the in-memory copy, as a fresh app launch would.
  static void resetMemoryForTesting() {
    _cached = null;
    _pending = null;
  }
}
