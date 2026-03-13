import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/cash_event_model.dart';
import '../services/cash_event_service.dart';

/// State for cash event list screen.
class CashEventState {
  final bool loading;
  final String? error;
  final List<CashEvent> events;

  CashEventState({
    required this.loading,
    this.error,
    required this.events,
  });

  factory CashEventState.initial() =>
      CashEventState(loading: false, events: [], error: null);

  CashEventState copyWith({
    bool? loading,
    String? error,
    List<CashEvent>? events,
  }) {
    return CashEventState(
      loading: loading ?? this.loading,
      error: error ?? this.error,
      events: events ?? this.events,
    );
  }
}

/// Notifier that manages cash events.
class CashEventNotifier extends StateNotifier<CashEventState> {
  final CashEventService service;

  CashEventNotifier(this.service) : super(CashEventState.initial());

  Future<void> loadByShift(int shiftId) async {
    state = state.copyWith(loading: true, error: null);
    try {
      final events = await service.fetchByShift(shiftId);
      state = state.copyWith(loading: false, events: events);
    } catch (e) {
      state = state.copyWith(loading: false, error: e.toString());
    }
  }
}

/// Provider for the cash event state notifier.
final cashEventProvider =
    StateNotifierProvider<CashEventNotifier, CashEventState>((ref) {
  final CashEventService service = ref.read(cashEventServiceProvider);
  return CashEventNotifier(service);
});
