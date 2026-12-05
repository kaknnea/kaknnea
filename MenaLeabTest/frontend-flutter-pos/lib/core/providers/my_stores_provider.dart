// The stores the signed-in user may use (`GET /api/users/me/stores`), and the one they picked when a POS device has no store of
// its own (no register) and the user has several. A POS device bound to a register never asks: its store is the register's.
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/permitted_store.dart';
import '../services/api_service.dart';
import '../services/store_scoped_reads.dart';
import 'auth_provider.dart';

/// The caller's stores: their memberships, or - for a one-store shop whose users have none yet - that store; an owner gets every
/// store. Re-read when the signed-in user changes.
final FutureProvider<List<PermittedStore>> myStoresProvider =
    FutureProvider<List<PermittedStore>>((final Ref ref) async {
  final int? userId = ref.watch(currentUserProvider.select((final user) => user?.id));
  if (userId == null) return const <PermittedStore>[];
  final rows =
      await ref.watch(apiServiceProvider).get<List<dynamic>>('/api/users/me/stores');
  return rows.map(PermittedStore.fromJson).toList(growable: false);
});

/// The store the user picked on this device (only used when the device has no store of its own). Remembers the last one used.
class PickedStoreNotifier extends StateNotifier<int?> {
  PickedStoreNotifier(this._userId) : super(null) {
    _restore();
  }

  final int? _userId;

  // per user: another account on the same device never inherits this one's store
  String get _key => 'last_used_store_id_${_userId ?? 0}';

  Future<void> _restore() async {
    try {
      final last = (await SharedPreferences.getInstance()).getInt(_key);
      if (mounted && state == null && last != null) {
        state = last;
        StoreScopedReads.chosenStoreId = last;
      }
    } catch (_) {
      // no storage: simply no default
    }
  }

  Future<void> pick(final int storeId) async {
    state = storeId;
    StoreScopedReads.chosenStoreId = storeId;
    try {
      await (await SharedPreferences.getInstance()).setInt(_key, storeId);
    } catch (_) {
      // a store that cannot be remembered is not an error
    }
  }

  @override
  void dispose() {
    StoreScopedReads.chosenStoreId = null;
    super.dispose();
  }
}

final StateNotifierProvider<PickedStoreNotifier, int?> pickedStoreIdProvider =
    StateNotifierProvider<PickedStoreNotifier, int?>(
        (final Ref ref) => PickedStoreNotifier(ref.watch(currentUserProvider.select((final u) => u?.id))));
