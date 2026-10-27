import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';

/// The stable identity of THIS Kitchen Display app installation.
///
/// Same contract as `frontend-flutter-pos`'s `TerminalIdService`: created the
/// first time it is asked for, persisted under [AppConfig.terminalIdKey], and
/// reused on every later launch and login. It belongs to the device, not to
/// the session: logout and token expiry never touch it, and the kitchen staff never
/// types it. The backend signs it into the token (`tid`) and can bind the
/// device to a register/store; the id itself carries no authority.
class TerminalIdService {
  TerminalIdService._();

  /// Tells the device apart from POS/Waiter terminals in the backend's device list.
  static const String prefix = 'KITCHEN-';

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
      final created = '$prefix${_uuidV4()}';
      await prefs.setString(AppConfig.terminalIdKey, created);
      return _cached = created;
    } finally {
      _pending = null;
    }
  }

  /// A random (version 4) UUID; no `uuid` package needed for one value.
  static String _uuidV4() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-'
        '${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  /// Test hook: forget the in-memory copy, as a fresh app launch would.
  static void resetMemoryForTesting() {
    _cached = null;
    _pending = null;
  }
}
