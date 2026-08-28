import 'dart:async';
import 'dart:collection';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/config/app_config.dart';
import '../../../core/navigation/app_navigation_keys.dart';
import '../../../core/providers/auth_provider.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/qr_order_event.dart';
import '../services/qr_order_events_client.dart';
import 'held_ticket_provider.dart';

/// Owns the POS-side connection to `/ws/qr-orders` for the whole app
/// session: connects once the staff member is logged in, disconnects on
/// logout (see the `ref.listen(isAuthenticatedProvider, ...)` wiring on
/// [qrOrderEventsProvider] below), and turns every event into:
///  - an Open Tickets refresh (`heldTicketProvider.loadHeldTickets()`),
///  - an in-app banner (tap navigates to `/open-tickets`), and
///  - a short notification chime.
///
/// Kept alive for the app's lifetime by [PosApp] watching
/// [qrOrderEventsProvider] once at the root (main.dart) — the same
/// "read it somewhere always-mounted" trick `customer_display_provider.dart`
/// doesn't need (that one is session-scoped, started/stopped explicitly by
/// the pairing dialog) but this one does, since it must stay connected
/// across every screen in the app, not just one.
class QrOrderEventsNotifier extends StateNotifier<QrOrderEventsConnectionState> {
  QrOrderEventsNotifier(this._ref)
      : super(QrOrderEventsConnectionState.disconnected) {
    _stateSubscription = _client.connectionStates.listen((next) {
      state = next;
    });
    _eventsSubscription = _client.events.listen(_handleEvent);
  }

  final Ref _ref;
  final QrOrderEventsClient _client = QrOrderEventsClient();
  final AudioPlayer _audioPlayer = AudioPlayer();

  StreamSubscription<QrOrderEventsConnectionState>? _stateSubscription;
  StreamSubscription<QrOrderEvent>? _eventsSubscription;

  /// Exposes this notifier's single `/ws/qr-orders` connection to other
  /// providers that need to react to specific event types without
  /// duplicating (or interfering with) this notifier's own banner/chime/
  /// refresh reaction below — e.g. order_notifications_provider.dart, which
  /// listens here for [QrOrderEventType.orderNotification] events only,
  /// reusing this same connection rather than opening a second WebSocket.
  Stream<QrOrderEvent> get events => _client.events;

  /// Defensive replay guard: the server never intentionally sends the same
  /// logical event twice, but a dropped/reconnected socket could in theory
  /// replay one. A small bounded queue of recently-seen `(saleId,
  /// timestamp)` keys is enough — this doesn't need to be elaborate.
  static const int _maxSeenKeys = 50;
  final Queue<String> _seenKeys = Queue<String>();

  Future<void> connect() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(AppConfig.authTokenKey);
    if (token == null || token.isEmpty) return;

    try {
      await _client.connect(
        serverBaseUrl: AppConfig.apiBaseUrl,
        authToken: token,
      );
    } catch (e) {
      debugPrint('QR order events connect failed: $e');
    }
  }

  Future<void> disconnect() => _client.disconnect();

  void _handleEvent(QrOrderEvent event) {
    if (_seenKeys.contains(event.dedupeKey)) return;
    _seenKeys.addLast(event.dedupeKey);
    if (_seenKeys.length > _maxSeenKeys) _seenKeys.removeFirst();

    // Refresh Open Tickets so the new/updated QR order shows up without
    // the cashier needing to manually pull-to-refresh.
    _ref.read(heldTicketProvider.notifier).loadHeldTickets();

    _showBanner(event);
    unawaited(_playChime());
  }

  void _showBanner(QrOrderEvent event) {
    final messengerState = appScaffoldMessengerKey.currentState;
    final context = appNavigatorKey.currentContext;
    if (messengerState == null || context == null) return;
    final l10n = AppLocalizations.of(context);

    String? message;
    switch (event.type) {
      case QrOrderEventType.newOrder:
        message = l10n.qrOrderNewBanner(event.tableNumber, event.saleNumber);
      case QrOrderEventType.orderUpdated:
        message = l10n.qrOrderUpdatedBanner(
            event.tableNumber, '${event.deltaItemCount}');
      case QrOrderEventType.orderNotification:
        // Handled by order_notifications_provider.dart's bell/badge
        // instead — today this always arrives alongside a [newOrder]
        // event for the same real order (see QrOrderService), which
        // already produced a banner above; showing a second one here
        // would double up for one real-world order.
        message = null;
      case QrOrderEventType.kitchenTicketCreated:
      case QrOrderEventType.kitchenStatusChanged:
        // Handled by kitchen_ticket_status_provider.dart's status chip on
        // Held Tickets instead — a snackbar/chime per kitchen status change
        // (which can happen several times per order) would be noisy.
        message = null;
      case QrOrderEventType.unknown:
        message = null;
    }
    if (message == null) return;

    messengerState.showSnackBar(
      SnackBar(
        content: Text(message),
        duration: const Duration(seconds: 6),
        action: SnackBarAction(
          label: l10n.qrOrderBannerViewAction,
          onPressed: () {
            appNavigatorKey.currentState?.pushNamed('/open-tickets');
          },
        ),
      ),
    );
  }

  Future<void> _playChime() async {
    try {
      // TODO: swap for a proper branded notification sound — this bundled
      // chime (assets/sounds/qr_order_chime.wav) is a small synthesized
      // placeholder generated for this feature, not licensed audio.
      await _audioPlayer.play(AssetSource('sounds/qr_order_chime.wav'));
    } catch (e) {
      debugPrint('QR order chime failed to play: $e');
    }
  }

  @override
  void dispose() {
    unawaited(_stateSubscription?.cancel());
    unawaited(_eventsSubscription?.cancel());
    unawaited(_client.dispose());
    unawaited(_audioPlayer.dispose());
    super.dispose();
  }
}

final StateNotifierProvider<QrOrderEventsNotifier, QrOrderEventsConnectionState>
    qrOrderEventsProvider = StateNotifierProvider<QrOrderEventsNotifier,
        QrOrderEventsConnectionState>((ref) {
  final notifier = QrOrderEventsNotifier(ref);
  // Connect once authenticated, disconnect on logout — mirrors the
  // 401-interceptor -> authProvider.logout() wiring already done for
  // ApiService in main.dart, just for this WebSocket instead of REST calls.
  ref.listen<bool>(isAuthenticatedProvider, (previous, isAuthenticated) {
    if (isAuthenticated) {
      notifier.connect();
    } else {
      notifier.disconnect();
    }
  }, fireImmediately: true);
  return notifier;
});
