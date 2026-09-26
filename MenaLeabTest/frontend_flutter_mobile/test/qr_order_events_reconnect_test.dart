import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/held_ticket_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/order_notifications_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/qr_order_events_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/qr_order_events_client.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';

/// A socket that never touches the network: records connect() calls and lets
/// the test push connection-state transitions like the real client would.
class _FakeQrClient extends QrOrderEventsClient {
  final _states = StreamController<QrOrderEventsConnectionState>.broadcast();
  int connectCalls = 0;
  String? lastToken;

  @override
  Stream<QrOrderEventsConnectionState> get connectionStates => _states.stream;

  @override
  Future<void> connect({
    required String serverBaseUrl,
    required String authToken,
  }) async {
    connectCalls++;
    lastToken = authToken;
  }

  @override
  Future<void> disconnect() async {}

  @override
  Future<void> dispose() async => _states.close();

  void emit(QrOrderEventsConnectionState s) => _states.add(s);
}

class _FakeCartService extends CartService {
  @override
  Future<List<CartItem>> getCartItems() async => [];
  @override
  Future<void> saveCartItems(List<CartItem> items) async {}
  @override
  Future<void> clearCart() async {}
  @override
  Future<void> removeCartItem(String id) async {}
}

class _CountingHeldTicketService extends HeldTicketService {
  _CountingHeldTicketService() : super(ApiService(), _FakeCartService());
  int fetches = 0;

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async {
    fetches++;
    return const [];
  }

  @override
  Future<Map<String, dynamic>?> holdTicket({
    required Map<String, dynamic> ticketData,
  }) async => ticketData;

  @override
  Future<bool> releaseTicket({required String ticketId}) async => true;

  @override
  Future<Map<String, dynamic>?> releaseInProgressTicket({
    required String ticketId,
    String? reason,
  }) async => null;
}

class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());
  int notificationFetches = 0;

  @override
  Future<List<Map<String, dynamic>>> getPendingReviewNotifications() async {
    notificationFetches++;
    return const [];
  }
}

class _Harness {
  _Harness({bool authenticated = true}) {
    container = ProviderContainer(
      overrides: [
        isAuthenticatedProvider.overrideWithValue(authenticated),
        heldTicketServiceProvider.overrideWithValue(held),
        saleServiceProvider.overrideWithValue(sale),
        qrOrderEventsProvider.overrideWith(
          (ref) => QrOrderEventsNotifier(ref, client: client),
        ),
      ],
    );
    // Instantiate (this registers the lifecycle observer).
    notifier = container.read(qrOrderEventsProvider.notifier);
  }

  final client = _FakeQrClient();
  final held = _CountingHeldTicketService();
  final sale = _FakeSaleService();
  late final ProviderContainer container;
  late final QrOrderEventsNotifier notifier;

  /// Delivers a lifecycle change the way the engine does — to every
  /// registered [WidgetsBindingObserver], including [notifier].
  void lifecycle(AppLifecycleState s) =>
      WidgetsBinding.instance.handleAppLifecycleStateChanged(s);

  Future<void> settle() => Future<void>.delayed(Duration.zero);

  void dispose() => container.dispose();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({'auth_token': 'tok-123'});
    // The notifier owns an AudioPlayer (new-order chime); constructing one
    // talks to the audioplayers platform channels, which don't exist under
    // `flutter test`. No-op them — audio isn't what these tests are about.
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    for (final name in const [
      'xyz.luan/audioplayers.global',
      'xyz.luan/audioplayers',
    ]) {
      messenger.setMockMethodCallHandler(
        MethodChannel(name),
        (call) async => null,
      );
    }
    // Deliberately NOT removed in a tearDown: AudioPlayer.dispose() finishes
    // asynchronously after the test body, and would hit a missing plugin.
    // Each test file runs in its own isolate, so nothing leaks elsewhere.
  });

  group('app resume', () {
    test(
      'resuming while disconnected reconnects with the stored token',
      () async {
        final h = _Harness();
        addTearDown(h.dispose);

        h.lifecycle(AppLifecycleState.resumed);
        await h.settle();
        await h.settle();

        expect(h.client.connectCalls, 1);
        expect(h.client.lastToken, 'tok-123');
      },
    );

    test('resuming while already connecting/connected never opens a second '
        'socket', () async {
      final h = _Harness();
      addTearDown(h.dispose);

      h.client.emit(QrOrderEventsConnectionState.connecting);
      await h.settle();
      h.lifecycle(AppLifecycleState.resumed);
      await h.settle();
      expect(h.client.connectCalls, 0);

      h.client.emit(QrOrderEventsConnectionState.connected);
      await h.settle();
      h.lifecycle(AppLifecycleState.resumed);
      await h.settle();
      expect(h.client.connectCalls, 0);
    });

    test('going to the background does not reconnect anything', () async {
      final h = _Harness();
      addTearDown(h.dispose);

      h.lifecycle(AppLifecycleState.inactive);
      h.lifecycle(AppLifecycleState.paused);
      await h.settle();
      expect(h.client.connectCalls, 0);
    });

    test('resuming while logged out does nothing (no token to connect '
        'with)', () async {
      final h = _Harness(authenticated: false);
      addTearDown(h.dispose);

      h.lifecycle(AppLifecycleState.resumed);
      await h.settle();
      expect(h.client.connectCalls, 0);
    });

    test('a disposed notifier stops reacting to lifecycle changes', () async {
      final h = _Harness();
      h.dispose();

      h.lifecycle(AppLifecycleState.resumed);
      await h.settle();
      expect(h.client.connectCalls, 0);
    });
  });

  group('catch-up on (re)connect', () {
    test('reaching "connected" reloads the Open Tickets list, so an order '
        'held while disconnected shows up without a manual refresh', () async {
      final h = _Harness();
      addTearDown(h.dispose);
      // The held-ticket notifier must exist for the reload to have an effect.
      h.container.read(heldTicketProvider);
      final before = h.held.fetches;

      h.client.emit(QrOrderEventsConnectionState.connecting);
      await h.settle();
      expect(h.held.fetches, before, reason: 'connecting is not connected');

      h.client.emit(QrOrderEventsConnectionState.connected);
      await h.settle();
      expect(h.held.fetches, before + 1);

      // A later drop + reconnect reloads again.
      h.client.emit(QrOrderEventsConnectionState.disconnected);
      h.client.emit(QrOrderEventsConnectionState.connected);
      await h.settle();
      expect(h.held.fetches, before + 2);
    });
  });

  group('notification list refresh()', () {
    test('reconnects a dropped socket, then re-fetches missed '
        'notifications', () async {
      final h = _Harness();
      addTearDown(h.dispose);
      final notifications = h.container.read(
        orderNotificationsProvider.notifier,
      );

      await notifications.refresh();

      expect(h.client.connectCalls, 1);
      expect(h.sale.notificationFetches, greaterThanOrEqualTo(1));
    });

    test('refresh() with a live socket does not reconnect but still '
        'catches up', () async {
      final h = _Harness();
      addTearDown(h.dispose);
      final notifications = h.container.read(
        orderNotificationsProvider.notifier,
      );
      h.client.emit(QrOrderEventsConnectionState.connected);
      await h.settle();
      final fetchesBefore = h.sale.notificationFetches;

      await notifications.refresh();

      expect(h.client.connectCalls, 0);
      expect(h.sale.notificationFetches, fetchesBefore + 1);
    });
  });
}
