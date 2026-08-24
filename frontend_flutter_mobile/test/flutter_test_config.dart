import 'dart:async';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

/// Global Flutter test configuration, run at the start of every test file.
///
/// Since the production auth pipeline persists the JWT + user session via
/// `flutter_secure_storage` (`SecureTokenStore` — see the C3 production
/// hardening fix), every test that boots the real `AuthService`/`ApiService`
/// (login, shell, register, payment, cart, ...) would otherwise call the
/// secure-storage plugin with no method-channel host and hang. Installing the
/// plugin's in-memory mock here (empty map → reads return null, writes are
/// no-ops) keeps those tests hermetic and fast, matching the old
/// SharedPreferences default. Tests that override the auth service with a
/// fake are unaffected.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  FlutterSecureStorage.setMockInitialValues(<String, String>{});
  await testMain();
}
