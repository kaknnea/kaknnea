import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/product_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/qr_order_event.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/kitchen_ticket_status_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/qr_order_events_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/held_tickets_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/qr_order_events_client.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';
import 'package:frontend_flutter_mobile/features/pos/utils/held_order_totals.dart';

import 'test_l10n_helper.dart';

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

/// A socket whose event feed the test controls.
class _FakeSocket extends QrOrderEventsClient {
  final _events = StreamController<QrOrderEvent>.broadcast();
  final _states = StreamController<QrOrderEventsConnectionState>.broadcast();

  @override
  Stream<QrOrderEvent> get events => _events.stream;
  @override
  Stream<QrOrderEventsConnectionState> get connectionStates => _states.stream;
  @override
  Future<void> connect({
    required String serverBaseUrl,
    required String authToken,
  }) async {}
  @override
  Future<void> disconnect() async {}
  @override
  Future<void> dispose() async {
    await _events.close();
    await _states.close();
  }

  void emit(QrOrderEvent e) => _events.add(e);
}

class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());

  /// saleId -> status the backend already has (absent == no kitchen ticket).
  final Map<int, String> existing = {};
  final List<int> statusLookups = [];
  final List<int> sends = [];
  Object? sendError;

  @override
  Future<String?> getKitchenTicketStatus(int saleId) async {
    statusLookups.add(saleId);
    return existing[saleId];
  }

  @override
  Future<String?> sendToKitchen(int saleId) async {
    sends.add(saleId);
    if (sendError != null) throw sendError!;
    return 'WAITING';
  }
}

class _FakeHeldTicketService extends HeldTicketService {
  _FakeHeldTicketService(this.tickets)
    : super(ApiService(), _FakeCartService());
  final List<Map<String, dynamic>> tickets;

  @override
  Future<List<Map<String, dynamic>>> fetchHeldTickets() async => tickets;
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

class _NoSessions extends DiningSessionService {
  _NoSessions() : super(ApiService());
  @override
  Future<List<DiningSession>> listOpen() async => const [];
  @override
  Future<DiningSession> getById(int id) => throw UnimplementedError();
  @override
  Future<DiningSession?> getActive(int tableId) async => null;
  @override
  Future<SessionBillReceipt> payOpenBill(
    int sessionId,
    List<Map<String, dynamic>> payments, {
    int? redeemedRewardId,
    int? customerId,
  }) => throw UnimplementedError();
  @override
  Future<SessionCreditReceipt> creditOpenBill(
    int sessionId, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) => throw UnimplementedError();
  @override
  Future<CombinedBillReceipt> payCombined(
    List<int> sessionIds,
    List<Map<String, dynamic>> payments, {
    int? customerId,
    int? redeemedRewardId,
  }) => throw UnimplementedError();
  @override
  Future<CombinedBillCreditReceipt> creditCombined(
    List<int> sessionIds, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) => throw UnimplementedError();
  @override
  Future<int> sendToKitchen(int sessionId) async => 0;
}

Product _product(int id, double price, {double taxRate = 0}) => Product(
  id: id,
  sku: 'S$id',
  barcode: 'B$id',
  nameEn: 'P$id',
  nameKm: 'P$id',
  cost: 1,
  price: price,
  taxRate: taxRate,
  active: true,
  categoryId: 1,
);

CartItem _line(
  int id,
  double price,
  int qty, {
  double taxRate = 0,
  double? discount,
}) => CartItem(
  id: 'L$id',
  product: _product(id, price, taxRate: taxRate),
  qty: qty,
  addedAt: 0,
  discountAmount: discount,
);

Map<String, dynamic> _ticket(
  int id,
  List<CartItem> cart, {
  String? acceptance,
  String? orderSource,
}) => {
  'id': id,
  'status': 'open',
  'cart': cart.map((c) => c.toJson()).toList(),
  'acceptanceStatus': ?acceptance,
  'orderSource': ?orderSource,
};

HeldOrder _held(List<CartItem> cart) => HeldOrder.fromJson(_ticket(1, cart));

QrOrderEvent _kitchenEvent(int saleId, String type, String status) =>
    QrOrderEvent.fromJson({
      'type': type,
      'saleId': saleId,
      'saleNumber': 'TKT-$saleId',
      'tableId': 0,
      'tableNumber': '',
      'status': status,
    });

Future<void> _settle() => Future<void>.delayed(Duration.zero);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    final m = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    for (final n in const [
      'xyz.luan/audioplayers.global',
      'xyz.luan/audioplayers',
    ]) {
      m.setMockMethodCallHandler(MethodChannel(n), (call) async => null);
    }
  });

  group('held_order_totals', () {
    test('heldOrderItemCount sums quantities (one line of qty 3 is 3 items, '
        'not 1)', () {
      expect(heldOrderItemCount(_held([_line(1, 5, 3), _line(2, 2, 2)])), 5);
    });

    test('an empty/absent cart is 0 items and a 0 total', () {
      expect(heldOrderItemCount(_held(const [])), 0);
      expect(heldOrderTotal(_held(const [])), 0);
      expect(heldOrderTotal(HeldOrder(id: 1, status: 'open')), 0);
    });

    test('heldOrderTotal is subtotal + PER-PRODUCT tax (each line at its own '
        'rate, not one store-wide rate)', () {
      final ticket = _held([
        _line(1, 10, 2, taxRate: 0.10), // 20.00 + 2.00
        _line(2, 5, 1), // untaxed 5.00
      ]);
      expect(heldOrderTotal(ticket), closeTo(27.0, 1e-9));
    });

    test('a per-unit line discount comes off the price, so it also reduces the taxable base', () {
      // price 10 qty 2, discount 1/unit, tax 10%: the line is 20 - 1*2 = 18;
      // tax on that is 1.80 -> 19.80 — the same total the cart shows for it
      // (CartState.finalTotal). The total used to keep the full 20 and add the
      // reduced tax (21.80), so the ticket asked for more than the cart did.
      final ticket = _held([_line(1, 10, 2, taxRate: 0.10, discount: 1)]);
      expect(heldOrderTotal(ticket), closeTo(19.8, 1e-9));
    });
  });

  group('KitchenTicketStatusNotifier', () {
    late _FakeSocket socket;
    late _FakeSaleService sales;
    late ProviderContainer container;
    late KitchenTicketStatusNotifier notifier;

    setUp(() {
      socket = _FakeSocket();
      sales = _FakeSaleService();
      container = ProviderContainer(
        overrides: [
          isAuthenticatedProvider.overrideWithValue(true),
          saleServiceProvider.overrideWithValue(sales),
          // Every live event makes QrOrderEventsNotifier reload Open Tickets;
          // keep that off the network.
          heldTicketServiceProvider.overrideWithValue(
            _FakeHeldTicketService(const []),
          ),
          qrOrderEventsProvider.overrideWith(
            (ref) => QrOrderEventsNotifier(ref, client: socket),
          ),
        ],
      );
      addTearDown(container.dispose);
      notifier = container.read(kitchenTicketStatusProvider.notifier);
    });

    test('a live KITCHEN_TICKET_CREATED / STATUS_CHANGED event sets that '
        'sale\'s status', () async {
      socket.emit(_kitchenEvent(5, 'KITCHEN_TICKET_CREATED', 'WAITING'));
      await _settle();
      expect(container.read(kitchenTicketStatusProvider), {5: 'WAITING'});

      socket.emit(_kitchenEvent(5, 'KITCHEN_STATUS_CHANGED', 'COOKING'));
      socket.emit(_kitchenEvent(7, 'KITCHEN_TICKET_CREATED', 'WAITING'));
      await _settle();
      expect(container.read(kitchenTicketStatusProvider), {
        5: 'COOKING',
        7: 'WAITING',
      });
    });

    test('unrelated events (e.g. a new QR order) are ignored', () async {
      socket.emit(
        QrOrderEvent.fromJson({
          'type': 'NEW_QR_ORDER',
          'saleId': 5,
          'status': 'X',
        }),
      );
      await _settle();
      expect(container.read(kitchenTicketStatusProvider), isEmpty);
    });

    test('ensureLoaded bootstraps a status the live feed never announced, '
        'and asks the backend only ONCE per sale', () async {
      sales.existing[9] = 'FINISHED';

      await notifier.ensureLoaded(9);
      await notifier.ensureLoaded(9);
      await notifier.ensureLoaded(9);

      expect(sales.statusLookups, [9]);
      expect(container.read(kitchenTicketStatusProvider), {9: 'FINISHED'});
    });

    test('a sale with no kitchen ticket stays out of the map (and is not '
        're-queried on every rebuild)', () async {
      await notifier.ensureLoaded(11);
      await notifier.ensureLoaded(11);

      expect(sales.statusLookups, [11]);
      expect(container.read(kitchenTicketStatusProvider), isEmpty);
    });

    test(
      'a status already known from a live event is never re-fetched',
      () async {
        socket.emit(_kitchenEvent(5, 'KITCHEN_TICKET_CREATED', 'WAITING'));
        await _settle();

        await notifier.ensureLoaded(5);

        expect(sales.statusLookups, isEmpty);
      },
    );
  });

  group('held ticket card', () {
    late _FakeSocket socket;
    late _FakeSaleService sales;
    late ProviderContainer container;

    Future<void> pump(
      WidgetTester tester,
      List<Map<String, dynamic>> tickets,
    ) async {
      tester.view.physicalSize = const Size(800, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      socket = _FakeSocket();
      sales = _FakeSaleService();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            isAuthenticatedProvider.overrideWithValue(true),
            heldTicketServiceProvider.overrideWithValue(
              _FakeHeldTicketService(tickets),
            ),
            diningSessionServiceProvider.overrideWithValue(_NoSessions()),
            cartServiceProvider.overrideWithValue(_FakeCartService()),
            saleServiceProvider.overrideWithValue(sales),
            qrOrderEventsProvider.overrideWith(
              (ref) => QrOrderEventsNotifier(ref, client: socket),
            ),
            currencyCodeProvider.overrideWith((ref) async => 'USD'),
            tenderCurrenciesProvider.overrideWith(
              (ref) async => const {
                'USD': TenderCurrency(code: 'USD', symbol: r'$', ratePerUsd: 1),
              },
            ),
            posSettingsProvider.overrideWith((ref) async => {}),
          ],
          child: const MaterialApp(
            localizationsDelegates: testLocalizationsDelegates,
            supportedLocales: testSupportedLocales,
            home: HeldTicketsScreen(),
          ),
        ),
      );
      container = ProviderScope.containerOf(
        tester.element(find.byType(HeldTicketsScreen)),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('shows the ticket total (with per-product tax) and the real '
        'item quantity', (tester) async {
      await pump(tester, [
        _ticket(1, [_line(1, 10, 2, taxRate: 0.10), _line(2, 5, 1)]),
      ]);

      expect(find.text(r'$27.00'), findsOneWidget);
      // 3 units across two lines.
      expect(find.textContaining('3 '), findsWidgets);
    });

    testWidgets('an unsent standalone ticket offers Send to Kitchen; tapping '
        'it sends THAT sale and confirms', (tester) async {
      await pump(tester, [
        _ticket(42, [_line(1, 10, 1)]),
      ]);

      expect(find.text('Send to Kitchen'), findsOneWidget);
      await tester.tap(find.text('Send to Kitchen'));
      await tester.pumpAndSettle();

      expect(sales.sends, [42]);
      expect(find.text('Sent 1 order(s) to kitchen'), findsOneWidget);
    });

    testWidgets('a backend refusal is shown, not swallowed', (tester) async {
      await pump(tester, [
        _ticket(42, [_line(1, 10, 1)]),
      ]);
      sales.sendError = Exception('Kitchen ticket already exists');

      await tester.tap(find.text('Send to Kitchen'));
      await tester.pumpAndSettle();

      expect(
        find.textContaining('Kitchen ticket already exists'),
        findsOneWidget,
      );
    });

    testWidgets('a ticket that already has a kitchen ticket shows its status '
        'chip and NO send button', (tester) async {
      // Bootstrap path: the backend already knows this one.
      socket = _FakeSocket();
      await pump(tester, [
        _ticket(42, [_line(1, 10, 1)]),
      ]);
      // Live feed announces it.
      socket.emit(_kitchenEvent(42, 'KITCHEN_TICKET_CREATED', 'COOKING'));
      await tester.pumpAndSettle();

      expect(find.text('COOKING'), findsOneWidget);
      expect(find.text('Send to Kitchen'), findsNothing);
      expect(container.read(kitchenTicketStatusProvider)[42], 'COOKING');
    });

    testWidgets('a ticket awaiting accept/reject, or already rejected, '
        'cannot be sent (the backend would refuse)', (tester) async {
      await pump(tester, [
        _ticket(1, [_line(1, 10, 1)], acceptance: 'SUBMITTED'),
        _ticket(2, [_line(1, 10, 1)], acceptance: 'REJECTED'),
      ]);

      expect(find.text('Send to Kitchen'), findsNothing);
    });

    testWidgets('the status is looked up once per ticket, not on every '
        'rebuild', (tester) async {
      await pump(tester, [
        _ticket(42, [_line(1, 10, 1)]),
      ]);
      await tester.pump();
      await tester.pump();

      expect(sales.statusLookups.where((id) => id == 42), hasLength(1));
    });
  });
}
