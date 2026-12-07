import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/auth_models.dart';
import '../models/device_register_context.dart';
import '../services/api_service.dart';
import '../services/store_scoped_reads.dart';
import '../services/device_register_service.dart';
import 'auth_provider.dart';

/// The register this POS device is bound to, as reported by the backend.
///
/// Loaded once after a login (and when a stored session is restored at
/// startup), cleared on logout, refreshable on demand. It is never loaded per
/// widget rebuild. The terminal id lives elsewhere and survives all of this.
class DeviceRegisterNotifier
    extends StateNotifier<AsyncValue<DeviceRegisterContext?>> {
  DeviceRegisterNotifier(this._service) : super(const AsyncValue.data(null));

  final DeviceRegisterService _service;

  Future<void> load() async {
    if (!mounted) return;
    try {
      final context = await _service.fetchCurrent();
      if (!mounted) return;
      ApiService.boundRegisterId = context.deviceBound ? context.registerId : null;
      StoreScopedReads.deviceStoreId = context.deviceBound && context.registerActive ? context.storeId : null;
      state = AsyncValue.data(context);
    } catch (error, stackTrace) {
      if (!mounted) return;
      // Unknown is not "bound": send no register until the backend confirms one.
      ApiService.boundRegisterId = null;
      StoreScopedReads.deviceStoreId = null;
      state = AsyncValue.error(error, stackTrace);
    }
  }

  Future<void> refresh() => load();

  /// Logout: forget the register context. The terminal id is NOT touched.
  void clear() {
    ApiService.boundRegisterId = null;
    StoreScopedReads.deviceStoreId = null;
    if (mounted) state = const AsyncValue.data(null);
  }
}

final StateNotifierProvider<DeviceRegisterNotifier,
        AsyncValue<DeviceRegisterContext?>> deviceRegisterProvider =
    StateNotifierProvider<DeviceRegisterNotifier,
        AsyncValue<DeviceRegisterContext?>>((final ref) {
  final notifier = DeviceRegisterNotifier(ref.watch(deviceRegisterServiceProvider));
  bool disposed = false;
  ref.onDispose(() => disposed = true);
  ref.listen<User?>(currentUserProvider, (final User? previous, final User? next) {
    if (next == null) {
      Future<void>.microtask(() {
        if (!disposed) notifier.clear();
      });
    } else if (previous?.id != next.id) {
      Future<void>.microtask(() {
        if (!disposed) notifier.load();
      });
    }
  });
  // A session restored at startup (or a provider created after login) is
  // already signed in: load once now, outside the build.
  if (ref.read(currentUserProvider) != null) {
    Future<void>.microtask(() {
      if (!disposed) notifier.load();
    });
  }
  return notifier;
});
