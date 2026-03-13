import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/shift_model.dart';
import '../services/shift_service.dart';

class ShiftNotifier extends StateNotifier<ShiftState> {
  final ShiftService service;
  ShiftNotifier(this.service) : super(ShiftState(isShiftOpen: false));

  /// Open a new shift with optional opening float.
  Future<void> openShift({double openingFloat = 0.0}) async {
    // in real app call service to create shift
    final newShift = Shift.sample().copyWith(
      id: DateTime.now().millisecondsSinceEpoch,
      openingFloat: openingFloat,
      status: 'open',
    );
    state = ShiftState(isShiftOpen: true, currentShift: newShift);
  }

  /// Close the current shift.
  Future<void> closeShift() async {
    if (state.currentShift != null) {
      final closed = state.currentShift!.copyWith(
        status: 'closed',
        closedAt: DateTime.now(),
        endTime: DateTime.now(),
      );
      state = ShiftState(isShiftOpen: false, currentShift: closed);
    }
  }
}

final StateNotifierProvider<ShiftNotifier, ShiftState> shiftProvider =
    StateNotifierProvider<ShiftNotifier, ShiftState>((final ref) {
  final ShiftService service = ref.watch(shiftServiceProvider);
  return ShiftNotifier(service);
});
