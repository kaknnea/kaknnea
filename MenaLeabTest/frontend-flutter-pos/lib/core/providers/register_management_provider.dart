import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/register_option.dart';
import '../services/device_register_service.dart';
import '../services/register_binding_errors.dart';
import 'device_register_provider.dart';

enum RegisterOperation { none, loadingOptions, assigning, changing, removing }

class RegisterManagementState {
  const RegisterManagementState({
    this.options = const <RegisterOption>[],
    this.operation = RegisterOperation.none,
    this.failure,
    this.failureDetail,
    this.optionsLoaded = false,
  });

  final List<RegisterOption> options;
  final RegisterOperation operation;
  final RegisterBindingFailure? failure;

  /// The backend's own message, shown only for failures nobody classified.
  final String? failureDetail;
  final bool optionsLoaded;

  /// One operation at a time: while true every action is disabled.
  bool get busy => operation != RegisterOperation.none;

  RegisterManagementState copyWith({
    List<RegisterOption>? options,
    RegisterOperation? operation,
    RegisterBindingFailure? failure,
    String? failureDetail,
    bool clearFailure = false,
    bool? optionsLoaded,
  }) =>
      RegisterManagementState(
        options: options ?? this.options,
        operation: operation ?? this.operation,
        failure: clearFailure ? null : (failure ?? this.failure),
        failureDetail: clearFailure ? null : (failureDetail ?? this.failureDetail),
        optionsLoaded: optionsLoaded ?? this.optionsLoaded,
      );
}

/// Explicit, authorized register assignment for this POS device.
///
/// Never binds on its own: every change starts from a user action. All rules
/// (permission, store, active shift, one device per register) are the
/// backend's; this only calls it, refreshes the device context on success and
/// classifies failures for the screen.
class RegisterManagementNotifier extends StateNotifier<RegisterManagementState> {
  RegisterManagementNotifier(this._service, this._deviceNotifier)
      : super(const RegisterManagementState());

  final DeviceRegisterService _service;
  final DeviceRegisterNotifier _deviceNotifier;

  void clearFailure() {
    if (state.failure != null) state = state.copyWith(clearFailure: true);
  }

  Future<void> loadOptions() async {
    if (state.busy) return;
    state = state.copyWith(operation: RegisterOperation.loadingOptions, clearFailure: true);
    try {
      final all = await _service.listRegisters();
      if (!mounted) return;
      state = state.copyWith(
        options: all.where((r) => r.active).toList(),
        operation: RegisterOperation.none,
        optionsLoaded: true,
      );
    } catch (e) {
      if (!mounted) return;
      _fail(e, RegisterOperation.none);
    }
  }

  /// First assignment (`rebind: false`) or a change (`rebind: true`). Returns true on success.
  Future<bool> assign(final int deviceId, final int registerId, {required final bool rebind}) =>
      _run(
        rebind ? RegisterOperation.changing : RegisterOperation.assigning,
        () => _service.bind(deviceId, registerId),
      );

  Future<bool> remove(final int deviceId) =>
      _run(RegisterOperation.removing, () => _service.unbind(deviceId));

  Future<bool> _run(final RegisterOperation op, final Future<void> Function() call) async {
    if (state.busy) return false; // a second tap while one is running does nothing
    state = state.copyWith(operation: op, clearFailure: true);
    try {
      await call();
      // Success: reload what the backend now says. No logout, restart or new terminal id.
      await _deviceNotifier.refresh();
      if (!mounted) return true;
      state = state.copyWith(operation: RegisterOperation.none);
      return true;
    } catch (e) {
      if (!mounted) return false;
      _fail(e, RegisterOperation.none);
      // The backend may have changed under us (stale context): look again - never retry the action.
      if (classifyRegisterBindingError(e) == RegisterBindingFailure.mismatch) {
        await _deviceNotifier.refresh();
      }
      return false;
    }
  }

  void _fail(final Object error, final RegisterOperation next) {
    state = state.copyWith(
      operation: next,
      failure: classifyRegisterBindingError(error),
      failureDetail: error.toString(),
    );
  }
}

final StateNotifierProvider<RegisterManagementNotifier, RegisterManagementState>
    registerManagementProvider =
    StateNotifierProvider<RegisterManagementNotifier, RegisterManagementState>(
  (final ref) => RegisterManagementNotifier(
    ref.watch(deviceRegisterServiceProvider),
    ref.read(deviceRegisterProvider.notifier),
  ),
);
