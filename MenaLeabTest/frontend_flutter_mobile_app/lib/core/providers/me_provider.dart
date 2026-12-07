import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/auth_models.dart';
import '../services/api_service.dart';
import 'auth_provider.dart';

/// The store rules the server reports with `GET /api/auth/me` (the same numbers as POS settings: nothing is hardcoded here).
@immutable
class StorePolicy {
  const StorePolicy({
    this.discountLimitPercent,
    this.cashEventLimit,
    this.enforcementMode,
    this.refundApprovalLimit,
    this.refundApprovalExempt = false,
    this.allStoresAccess = false,
  });

  /// A till user may discount up to this % of the bill without approval.
  final double? discountLimitPercent;

  /// A cash-out above this amount (in the store currency) needs approval.
  final double? cashEventLimit;

  /// `AUDIT` or `ENFORCE`. Informational: the app asks for approval in both.
  final String? enforcementMode;

  /// A holder of POS_REFUND refunds up to this amount (store currency) without a second person.
  final double? refundApprovalLimit;

  /// True for the OWNER: a refund never needs a second person.
  final bool refundApprovalExempt;

  /// True when the user may use every store: they may edit the company settings (the store settings are always theirs to edit).
  final bool allStoresAccess;

  static StorePolicy fromMe(final Map<String, dynamic> json) => StorePolicy(
        discountLimitPercent: (json['discountLimitPercent'] as num?)?.toDouble(),
        cashEventLimit: (json['cashEventLimit'] as num?)?.toDouble(),
        enforcementMode: json['enforcementMode']?.toString(),
        refundApprovalLimit: (json['refundApprovalLimit'] as num?)?.toDouble(),
        refundApprovalExempt: json['refundApprovalExempt'] == true,
        allStoresAccess: json['allStoresAccess'] == true,
      );
}

final StateProvider<StorePolicy> storePolicyProvider =
    StateProvider<StorePolicy>((final Ref ref) => const StorePolicy());

/// Keeps the user's permissions in step with the server: `GET /api/auth/me` on start, after every sign-in, every few minutes,
/// after a role change, and after the server answers 403 FORBIDDEN. A role change therefore needs no new sign-in.
class PermissionSync {
  PermissionSync(this._ref,
      {this.interval = const Duration(minutes: 5), this.minGap = const Duration(seconds: 2)});

  final Ref _ref;
  final Duration interval;

  /// Calls closer together than this (a burst of 403s) are merged into one, unless forced.
  final Duration minGap;
  Timer? _timer;
  bool _busy = false;
  DateTime? _last;

  void start() {
    _timer?.cancel();
    _timer = Timer.periodic(interval, (_) => refreshNow());
    unawaited(refreshNow());
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
  }

  /// Fetches `/api/auth/me` and applies it. Never throws: on any failure the permissions stay as they were.
  Future<void> refreshNow({final bool force = false}) async {
    final DateTime now = DateTime.now();
    if (_busy ||
        (!force && _last != null && now.difference(_last!) < minGap)) {
      return;
    }
    _busy = true;
    _last = now;
    try {
      final Map<String, dynamic> me =
          await _ref.read(apiServiceProvider).get<Map<String, dynamic>>('/api/auth/me');
      final User fresh = User.fromJson(<String, dynamic>{
        'id': me['id'],
        'email': me['email'],
        'fullName': me['fullName'],
        'roles': me['roles'] ?? const <String>[],
        'permissions': me['permissions'] ?? me['effectivePermissions'] ?? const <String>[],
        if (me['enabledModules'] is List) 'enabledModules': me['enabledModules'],
      });
      _ref.read(storePolicyProvider.notifier).state = StorePolicy.fromMe(me);
      await _ref.read(authProvider.notifier).updateUser(fresh);
    } catch (_) {
      // offline, or the session ended (the 401 handler deals with that): keep what we have
    } finally {
      _busy = false;
    }
  }
}

final Provider<PermissionSync> permissionSyncProvider =
    Provider<PermissionSync>((final Ref ref) {
  final PermissionSync sync = PermissionSync(ref);
  ref.onDispose(sync.stop);
  return sync;
});

/// Watch this once at the app root: it starts the sync when someone is signed in and stops it on sign-out.
final Provider<void> permissionSyncLifecycleProvider = Provider<void>((final Ref ref) {
  final bool signedIn = ref.watch(isAuthenticatedProvider);
  final PermissionSync sync = ref.read(permissionSyncProvider);
  if (signedIn) {
    sync.start();
  } else {
    sync.stop();
  }
});
