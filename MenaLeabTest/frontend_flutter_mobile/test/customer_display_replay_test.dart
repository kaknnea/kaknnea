import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/features/pos/providers/customer_display_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/services/customer_display_relay.dart';

/// A relay that never touches the network: records what the POS sends and
/// lets the test push connection states / messages like the server would.
class _FakeRelay extends CustomerDisplayRelayClient {
  final _msgs = StreamController<CustomerDisplayMessage>.broadcast();
  final _states = StreamController<CustomerDisplayConnectionState>.broadcast();
  final List<Map<String, dynamic>> sent = [];

  @override
  Stream<CustomerDisplayMessage> get messages => _msgs.stream;

  @override
  Stream<CustomerDisplayConnectionState> get connectionStates => _states.stream;

  @override
  Future<void> connect({
    required String serverBaseUrl,
    required String sessionCode,
    required CustomerDisplayRole role,
  }) async {}

  @override
  void sendJson(Map<String, dynamic> payload) => sent.add(payload);

  @override
  Future<void> disconnect() async {}

  @override
  Future<void> dispose() async {
    await _msgs.close();
    await _states.close();
  }

  void serverSays(String type) => _msgs.add(CustomerDisplayMessage(type: type));
  void connectionIs(CustomerDisplayConnectionState s) => _states.add(s);
}

Future<void> _settle() => Future<void>.delayed(Duration.zero);

void main() {
  late _FakeRelay relay;
  late CustomerDisplayNotifier notifier;

  setUp(() {
    relay = _FakeRelay();
    notifier = CustomerDisplayNotifier(relay: relay);
  });

  tearDown(() => notifier.dispose());

  /// Starts a pairing session and brings the POS-side socket up.
  Future<void> pair() async {
    await notifier.startSession();
    relay.connectionIs(CustomerDisplayConnectionState.connected);
    await _settle();
  }

  test('a display that connects AFTER the POS already showed something is '
      'caught up immediately, instead of staying blank until the next '
      'change', () async {
    await pair();
    notifier.broadcastIdle();
    relay.sent.clear(); // ignore the live send; we care about the replay

    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent, [
      {'type': 'idle'},
    ]);
    expect(notifier.state.displayConnected, isTrue);
  });

  test('it replays the LATEST payload, not an earlier one', () async {
    await pair();
    notifier.broadcastIdle();
    notifier.broadcastPaymentCompleted(
      receiptNumber: 'R-1',
      total: 10,
      amountPaid: 10,
      change: 0,
      currencySymbol: r'$',
    );
    relay.sent.clear();

    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent, hasLength(1));
    expect(relay.sent.single['type'], 'payment_completed');
    expect(relay.sent.single['receiptNumber'], 'R-1');
  });

  test('a display reconnecting later is caught up again with whatever is '
      'current at that moment', () async {
    await pair();
    notifier.broadcastIdle();
    relay.serverSays('display_connected');
    relay.serverSays('display_disconnected');
    await _settle();

    notifier.broadcastPaymentCompleted(
      receiptNumber: 'R-2',
      total: 5,
      amountPaid: 5,
      change: 0,
      currencySymbol: r'$',
    );
    relay.sent.clear();
    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent.single['receiptNumber'], 'R-2');
  });

  test('nothing is replayed when the POS has not shown anything yet', () async {
    await pair();

    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent, isEmpty);
    expect(notifier.state.displayConnected, isTrue);
  });

  test('a display disconnecting does not send anything', () async {
    await pair();
    notifier.broadcastIdle();
    relay.serverSays('display_connected');
    await _settle();
    relay.sent.clear();

    relay.serverSays('display_disconnected');
    await _settle();

    expect(relay.sent, isEmpty);
    expect(notifier.state.displayConnected, isFalse);
  });

  test('a NEW pairing session starts clean: a display that joins the new '
      'QR code is not handed the previous session\'s last screen', () async {
    await pair();
    notifier.broadcastPaymentCompleted(
      receiptNumber: 'OLD',
      total: 1,
      amountPaid: 1,
      change: 0,
      currencySymbol: r'$',
    );

    // Staff generate a fresh QR code.
    await notifier.startSession();
    relay.connectionIs(CustomerDisplayConnectionState.connected);
    await _settle();
    relay.sent.clear();

    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent, isEmpty);
  });

  test('a payload broadcast while the socket is still connecting (not yet '
      'active) is not sent live but IS replayed once the display joins',
      () async {
    await notifier.startSession(); // session exists, socket not connected yet

    notifier.broadcastIdle();
    expect(relay.sent, isEmpty, reason: 'not active yet — nothing sent live');

    relay.connectionIs(CustomerDisplayConnectionState.connected);
    await _settle();
    relay.serverSays('display_connected');
    await _settle();

    expect(relay.sent, [
      {'type': 'idle'},
    ]);
  });

  test('an inactive session sends nothing live (unchanged behavior)',
      () async {
    notifier.broadcastIdle();
    expect(relay.sent, isEmpty);
  });
}
