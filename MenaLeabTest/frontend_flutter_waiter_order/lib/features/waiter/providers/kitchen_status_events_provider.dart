import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/config/app_config.dart';
import '../../../core/providers/auth_provider.dart';
import '../models/kitchen_status_event.dart';
import '../services/kitchen_status_events_client.dart';
import '../../../core/services/ws_ticket.dart';

/// Owns this app's single `/ws/qr-orders` connection: connects once staff
/// are logged in, disconnects on logout. Modeled on
/// `frontend_flutter_displayscreen_kitchen`'s
/// `kitchen_ticket_events_provider.dart`.
class KitchenStatusEventsNotifier
    extends StateNotifier<KitchenStatusEventsConnectionState> {
  KitchenStatusEventsNotifier()
      : super(KitchenStatusEventsConnectionState.disconnected) {
    _stateSubscription = _client.connectionStates.listen((final next) {
      state = next;
    });
  }

  final KitchenStatusEventsClient _client = KitchenStatusEventsClient();
  late final StreamSubscription<KitchenStatusEventsConnectionState>
      _stateSubscription;

  Stream<KitchenStatusEvent> get events => _client.events;

  Future<void> connect() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(AppConfig.authTokenKey);
    if (token == null || token.isEmpty) return;

    try {
      await _client.connect(
        serverBaseUrl: AppConfig.apiBaseUrl,
        // the stored token stays the "signed in?" check; the socket gets a short-lived ticket
        ticket: await requestWsTicket(),
      );
    } catch (e) {
      debugPrint('Kitchen status events connect failed: $e');
    }
  }

  Future<void> disconnect() => _client.disconnect();

  @override
  void dispose() {
    unawaited(_stateSubscription.cancel());
    unawaited(_client.dispose());
    super.dispose();
  }
}

final StateNotifierProvider<KitchenStatusEventsNotifier,
        KitchenStatusEventsConnectionState> kitchenStatusEventsProvider =
    StateNotifierProvider<KitchenStatusEventsNotifier,
        KitchenStatusEventsConnectionState>((final Ref ref) {
  final notifier = KitchenStatusEventsNotifier();
  // Connect once authenticated, disconnect on logout.
  ref.listen<bool>(isAuthenticatedProvider,
      (final previous, final isAuthenticated) {
    if (isAuthenticated) {
      notifier.connect();
    } else {
      notifier.disconnect();
    }
  }, fireImmediately: true);
  return notifier;
});
