import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/combined_bill_customer_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/held_tickets_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';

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

class _FakeDiningSessionService extends DiningSessionService {
  _FakeDiningSessionService(this.sessions) : super(ApiService());

  final List<DiningSession> sessions;

  @override
  Future<List<DiningSession>> listOpen() async => sessions;
  @override
  Future<DiningSession> getById(int id) async =>
      sessions.firstWhere((s) => s.id == id);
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

Map<String, dynamic> _ticket(int id, String table) => {
  'id': id,
  'status': 'open',
  'cart': const [],
  'tableName': table,
};

DiningSession _session(
  int id,
  String table,
  int saleId,
  double total, {
  int? customerId,
}) => DiningSession.fromJson({
  'id': id,
  'tableNumber': table,
  'status': 'OPEN',
  'orders': [
    {
      'saleId': saleId,
      'saleNumber': 'TKT-$saleId',
      'status': 'OPEN',
      'grandTotal': total,
    },
  ],
  'openBill': {
    'items': [
      {
        'saleId': saleId,
        'productNameEn': 'Tea',
        'quantity': 1,
        'unitPrice': total,
        'lineTotal': total,
      },
    ],
    'tickets': const [],
    'subtotal': total,
    'taxAmount': 0,
    'grandTotal': total,
    'paidAmount': 0,
    'balanceDue': total,
    'currency': 'USD',
    'customerId': ?customerId,
  },
});

void _tallViewport(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
}

Future<void> _pumpScreen(
  WidgetTester tester,
  List<DiningSession> sessions, {
  bool? combinedLoyaltyEnabled,
}) async {
  _tallViewport(tester);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        heldTicketServiceProvider.overrideWithValue(
          _FakeHeldTicketService([
            for (final s in sessions)
              _ticket(s.orders.first.saleId, s.tableNumber ?? ''),
          ]),
        ),
        diningSessionServiceProvider.overrideWithValue(
          _FakeDiningSessionService(sessions),
        ),
        cartServiceProvider.overrideWithValue(_FakeCartService()),
        // Both would otherwise fire a real Dio request (and leave a pending
        // timer behind) the first time the screen formats an amount.
        currencyCodeProvider.overrideWith((ref) async => 'USD'),
        tenderCurrenciesProvider.overrideWith(
          (ref) async => const {
            'USD': TenderCurrency(code: 'USD', symbol: r'$', ratePerUsd: 1),
          },
        ),
        posSettingsProvider.overrideWith(
          (ref) async => {
            'loyaltyCombinedRedeemEnabled': ?combinedLoyaltyEnabled,
          },
        ),
      ],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: HeldTicketsScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

/// The two selection indicator icons on the (2) session cards.
Finder get _unchecked => find.byIcon(Icons.radio_button_unchecked);
Finder get _checked => find.byIcon(Icons.check_circle);

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets(
    'a single open table offers no "Combine Tables" — there is nothing to '
    'combine',
    (tester) async {
      await _pumpScreen(tester, [_session(1, 'T1', 101, 10)]);

      expect(find.text('Combine Tables'), findsNothing);
    },
  );

  testWidgets(
    'two open tables: "Combine Tables" enters selection mode with a hint '
    'and a Pay/Credit Combined bar that is disabled until 2 are selected',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10),
        _session(2, 'T2', 102, 15),
      ]);

      expect(find.text('Combine Tables'), findsOneWidget);
      // Not selecting yet: no bar, no selection indicators.
      expect(find.text('Pay Combined (0)'), findsNothing);
      expect(_unchecked, findsNothing);

      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();

      expect(
        find.text('Select 2 or more tables to pay together'),
        findsOneWidget,
      );
      expect(_unchecked, findsNWidgets(2));
      expect(find.text('Pay Combined (0)'), findsOneWidget);

      Finder payBtn() => find.ancestor(
        of: find.textContaining('Pay Combined'),
        matching: find.byType(FilledButton),
      );
      Finder creditBtn() => find.ancestor(
        of: find.textContaining('Credit Combined'),
        matching: find.byType(OutlinedButton),
      );
      expect(tester.widget<FilledButton>(payBtn()).onPressed, isNull);
      expect(tester.widget<OutlinedButton>(creditBtn()).onPressed, isNull);

      // One selected is still "just a normal single-table payment".
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      expect(_checked, findsOneWidget);
      expect(find.text('Pay Combined (1)'), findsOneWidget);
      expect(tester.widget<FilledButton>(payBtn()).onPressed, isNull);

      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      expect(_checked, findsNWidgets(2));
      expect(find.text('Pay Combined (2)'), findsOneWidget);
      expect(tester.widget<FilledButton>(payBtn()).onPressed, isNotNull);
      expect(tester.widget<OutlinedButton>(creditBtn()).onPressed, isNotNull);
    },
  );

  testWidgets('Cancel leaves selection mode and clears the selection', (
    tester,
  ) async {
    await _pumpScreen(tester, [
      _session(1, 'T1', 101, 10),
      _session(2, 'T2', 102, 15),
    ]);
    await tester.tap(find.text('Combine Tables'));
    await tester.pumpAndSettle();
    await tester.tap(_unchecked.first);
    await tester.pumpAndSettle();
    expect(_checked, findsOneWidget);

    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(find.text('Pay Combined (1)'), findsNothing);
    expect(_checked, findsNothing);

    // Re-entering starts from a clean slate.
    await tester.tap(find.text('Combine Tables'));
    await tester.pumpAndSettle();
    expect(_checked, findsNothing);
    expect(find.text('Pay Combined (0)'), findsOneWidget);
  });

  testWidgets(
    'Pay Combined with tables that agree on (no) customer goes straight to '
    'PaymentScreen with every selected session id, summed total and items',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10),
        _session(2, 'T2', 102, 15),
      ]);
      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();

      await tester.tap(find.text('Pay Combined (2)'));
      await tester.pumpAndSettle();

      // No "who is paying?" step — both tables have no customer.
      expect(find.byType(CombinedBillCustomerScreen), findsNothing);
      final screen = tester.widget<PaymentScreen>(find.byType(PaymentScreen));
      expect(screen.sessionIds, [1, 2]);
      expect(screen.sessionId, isNull);
      expect(screen.total, 25);
      expect(screen.sessionSubtotal, 25);
      expect(screen.sessionItems, hasLength(2));
      expect(screen.customerId, isNull);
    },
  );

  testWidgets(
    'tables that already share one customer carry that customer into the '
    'combined payment without asking',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10, customerId: 7),
        _session(2, 'T2', 102, 15, customerId: 7),
      ]);
      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Combined (2)'));
      await tester.pumpAndSettle();

      expect(find.byType(CombinedBillCustomerScreen), findsNothing);
      expect(
        tester.widget<PaymentScreen>(find.byType(PaymentScreen)).customerId,
        7,
      );
    },
  );

  testWidgets(
    'tables that DISAGREE on the customer ask "Who is paying?"; choosing '
    'walk-in still proceeds, with no customer',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10, customerId: 7),
        _session(2, 'T2', 102, 15, customerId: 8),
      ]);
      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Combined (2)'));
      await tester.pumpAndSettle();

      expect(find.text('Who is paying?'), findsOneWidget);
      expect(find.byType(PaymentScreen), findsNothing);

      await tester.tap(find.text('Walk-in (no customer)'));
      await tester.pumpAndSettle();

      final screen = tester.widget<PaymentScreen>(find.byType(PaymentScreen));
      expect(screen.sessionIds, [1, 2]);
      expect(screen.customerId, isNull);
    },
  );

  testWidgets(
    'backing out of "Who is paying?" aborts the whole combined payment '
    '(distinct from choosing walk-in)',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10, customerId: 7),
        _session(2, 'T2', 102, 15, customerId: 8),
      ]);
      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Combined (2)'));
      await tester.pumpAndSettle();
      expect(find.text('Who is paying?'), findsOneWidget);

      await tester.pageBack();
      await tester.pumpAndSettle();

      expect(find.byType(PaymentScreen), findsNothing);
      expect(find.byType(CombinedBillCustomerScreen), findsNothing);
      // Selection is preserved so the cashier can just try again.
      expect(find.text('Pay Combined (2)'), findsOneWidget);
    },
  );

  testWidgets(
    'with "Allow loyalty on combined-table payments" OFF, disagreeing '
    'customers are never asked about — the payment proceeds loyalty-blind',
    (tester) async {
      await _pumpScreen(tester, [
        _session(1, 'T1', 101, 10, customerId: 7),
        _session(2, 'T2', 102, 15, customerId: 8),
      ], combinedLoyaltyEnabled: false);
      await tester.tap(find.text('Combine Tables'));
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(_unchecked.first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Combined (2)'));
      await tester.pumpAndSettle();

      expect(find.text('Who is paying?'), findsNothing);
      final screen = tester.widget<PaymentScreen>(find.byType(PaymentScreen));
      expect(screen.sessionIds, [1, 2]);
      expect(screen.customerId, isNull);
    },
  );
}
