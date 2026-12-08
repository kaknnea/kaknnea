import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:pos_core_commons/pos_core_commons.dart';

import '../config/app_config.dart';

/// The stable identity of THIS POS installation: its terminal id.
///
/// The logic is shared by every staff app ([TerminalIdStore] in `packages/pos_core_commons`): created the first time it is asked for,
/// persisted under [AppConfig.terminalIdKey], and reused on every later launch, login and request. On native platforms it is also mirrored
/// into [FlutterSecureStorage] so reinstalling or recovering from a corrupt preferences file keeps the exact same device identity.
class TerminalIdService {
  TerminalIdService._();

  /// Tells the device apart from the other terminals (POS/Mobile/Waiter/Kitchen) in the backend's device list.
  static const String prefix = 'POS-';

  static const FlutterSecureStorage _backupStorage = FlutterSecureStorage();

  static final TerminalIdStore _store = TerminalIdStore(
    prefix: prefix,
    storageKey: AppConfig.terminalIdKey,
    readBackup: kIsWeb ? null : (key) => _backupStorage.read(key: key),
    writeBackup: kIsWeb ? null : (key, value) => _backupStorage.write(key: key, value: value),
  );

  /// The persisted terminal id, generating and saving one on first use.
  static Future<String> getOrCreate() => _store.getOrCreate();

  /// Test hook: forget the in-memory copy, as a fresh app launch would.
  static void resetMemoryForTesting() => _store.resetMemoryForTesting();
}
