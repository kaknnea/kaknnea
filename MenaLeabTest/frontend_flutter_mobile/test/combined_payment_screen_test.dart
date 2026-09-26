import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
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

class _PayCombinedCall {
  _PayCombinedCall(this.sessionIds, this.payments, this.customerId,
      this.redeemedRewardId);
  final List<int> sessionIds;
  final List<Map<String, dynamic>> payments;
  final int? customerId;
  final int? redeemedRewardId;
}

class _CreditCombinedCall {
  _CreditCombinedCall(this.sessionIds, this.customerId, this.dueDate);
  final List<int> sessionIds;
  final int customerId;
  final String? dueDate;
}

/// Records combined/single calls so tests can prove which endpoint a screen
/// mode routes to. Only the four settlement methods matter here — the rest of
/// the abstract surface is unused by [PaymentScreen] and just satisfies it.
class _FakeDiningSessionService extends DiningSessionService {
  _FakeDiningSessionService() : super(ApiService());

  final List<_PayCombinedCall> payCombinedCalls = [];
  final List<_CreditCombinedCall> creditCombinedCalls = [];
  final List<int> payOpenBillCalls = [];
  bool failNextPayCombined = false;

  @override
  Future<CombinedBillReceipt> payCombined(
    List<int> sessionIds,
    List<Map<String, dynamic>> payments, {
    int? customerId,
    int? redeemedRewardId,
  }) async {
    payCombinedCalls.add(
      _PayCombinedCall(sessionIds, payments, customerId, redeemedRewardId),
    );
    if (failNextPayCombined) {
      failNextPayCombined = false;
      throw Exception('backend unreachable');
    }
    return CombinedBillReceipt(
      combinedBillNumber: 'CB-77',
      tables: const [],
      subtotal: 25,
      taxAmount: 0,
      grandTotal: 25,
      amountPaid: 25,
      changeAmount: 0,
      currency: 'USD',
    );
  }

  @override
  Future<CombinedBillCreditReceipt> creditCombined(
    List<int> sessionIds, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) async {
    creditCombinedCalls.add(
      _CreditCombinedCall(sessionIds, customerId, dueDate),
    );
    return CombinedBillCreditReceipt(
      combinedBillNumber: 'CB-88',
      tables: const [],
      subtotal: 25,
      taxAmount: 0,
      grandTotal: 25,
      currency: 'USD',
      customerId: customerId,
      customerName: 'Sok',
      creditAmount: 25,
    );
  }

  @override
  Future<SessionBillReceipt> payOpenBill(
    int sessionId,
    List<Map<String, dynamic>> payments, {
    int? redeemedRewardId,
    int? customerId,
  }) async {
    payOpenBillCalls.add(sessionId);
    return SessionBillReceipt(
      billNumber: 'B-1',
      sessionId: sessionId,
      saleIds: const [],
      items: const [],
      tickets: const [],
      subtotal: 25,
      taxAmount: 0,
      grandTotal: 25,
      amountPaid: 25,
      changeAmount: 0,
      currency: 'USD',
    );
  }

  @override
  Future<List<DiningSession>> listOpen() async => const [];
  @override
  Future<DiningSession> getById(int id) => throw UnimplementedError();
  @override
  Future<DiningSession?> getActive(int tableId) async => null;
  @override
  Future<SessionCreditReceipt> creditOpenBill(
    int sessionId, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) => throw UnimplementedError();
  @override
  Future<int> sendToKitchen(int sessionId) async => 0;
}

Widget _wrap(Widget child, List<Override> overrides) => ProviderScope(
  overrides: overrides,
  child: MaterialApp(
    localizationsDelegates: testLocalizationsDelegates,
    supportedLocales: testSupportedLocales,
    home: child,
  ),
);

const _items = <DiningSessionBillItem>[
  DiningSessionBillItem(
    saleId: 1,
    productNameEn: 'Tea',
    quantity: 1,
    unitPrice: 25,
    lineTotal: 25,
  ),
];

List<Override> _overrides(
  _FakeDiningSessionService fake, {
  bool? combinedLoyaltyEnabled,
}) => [
  diningSessionServiceProvider.overrideWithValue(fake),
  cartServiceProvider.overrideWithValue(_FakeCartService()),
  posSettingsProvider.overrideWith(
    (ref) async => {
      'loyaltyCombinedRedeemEnabled': ?combinedLoyaltyEnabled,
    },
  ),
];

/// The single-table Pay Bill's customer button — see [PaymentScreen].
final _customerButton =
    find.byKey(const ValueKey('payment-session-customer-button'));

/// The combined payment screen stacks total + loyalty row + cash tender +
/// action buttons; at the default 800x600 test surface the lower buttons fall
/// off-screen (and a failure SnackBar covers the rest), so taps miss. A tall
/// surface keeps every control reachable without scrolling.
void _tallViewport(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets(
    'combined: Pay Full Amount settles via payCombined with every selected '
    'session id and one CASH payment for the combined total — never the '
    'single-session payOpenBill',
    (tester) async {
      _tallViewport(tester);
      final fake = _FakeDiningSessionService();
      await tester.pumpWidget(
        _wrap(
          const PaymentScreen(
            total: 25,
            sessionIds: [11, 12],
            waitingNumber: 0,
            sessionItems: _items,
            sessionSubtotal: 25,
          ),
          _overrides(fake),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(fake.payOpenBillCalls, isEmpty);
      expect(fake.payCombinedCalls, hasLength(1));
      final call = fake.payCombinedCalls.single;
      expect(call.sessionIds, [11, 12]);
      expect(call.payments, [
        {'method': 'CASH', 'amount': 25.0},
      ]);
      expect(call.customerId, isNull);
      expect(call.redeemedRewardId, isNull);
      expect(find.text('Payment Complete'), findsWidgets);
      expect(find.text('Invoice #CB-77'), findsOneWidget);
    },
  );

  testWidgets(
    'combined: a table settlement has no walk-in queue number, so the '
    '"Waiting Number" badge is not shown on the completed screen',
    (tester) async {
      _tallViewport(tester);
      final fake = _FakeDiningSessionService();
      await tester.pumpWidget(
        _wrap(
          const PaymentScreen(
            total: 25,
            sessionIds: [11, 12],
            waitingNumber: 0,
            sessionItems: _items,
            sessionSubtotal: 25,
          ),
          _overrides(fake),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Waiting Number'), findsNothing);
    },
  );

  testWidgets(
    'combined: a customer resolved before opening the screen is sent with '
    'the payment so the backend can earn/redeem points across the bill',
    (tester) async {
      _tallViewport(tester);
      final fake = _FakeDiningSessionService();
      await tester.pumpWidget(
        _wrap(
          const PaymentScreen(
            total: 25,
            sessionIds: [11, 12],
            waitingNumber: 0,
            sessionItems: _items,
            sessionSubtotal: 25,
            customerId: 9,
          ),
          _overrides(fake),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(fake.payCombinedCalls.single.customerId, 9);
    },
  );

  testWidgets(
    'combined: a failed payCombined shows the failed state (and not a '
    'success screen), and Try Again + retry calls payCombined again',
    (tester) async {
      _tallViewport(tester);
      final fake = _FakeDiningSessionService()..failNextPayCombined = true;
      await tester.pumpWidget(
        _wrap(
          const PaymentScreen(
            total: 25,
            sessionIds: [11, 12],
            waitingNumber: 0,
            sessionItems: _items,
            sessionSubtotal: 25,
          ),
          _overrides(fake),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(find.text('Payment Failed'), findsWidgets);
      expect(find.text('Payment Complete'), findsNothing);

      await tester.tap(find.text('Try Again'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(fake.payCombinedCalls, hasLength(2));
      expect(find.text('Payment Complete'), findsWidgets);
    },
  );

  testWidgets(
    'combined credit: Pay Later converts every selected table to ONE '
    "customer's debt via creditCombined, with a YYYY-MM-DD due date",
    (tester) async {
      _tallViewport(tester);
      final fake = _FakeDiningSessionService();
      await tester.pumpWidget(
        _wrap(
          const PaymentScreen(
            total: 25,
            sessionIds: [11, 12],
            waitingNumber: 0,
            sessionItems: _items,
            sessionSubtotal: 25,
            customerId: 4,
          ),
          _overrides(fake),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Pay Later / Credit'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Create Credit Sale'));
      await tester.pumpAndSettle();

      expect(fake.payCombinedCalls, isEmpty);
      expect(fake.creditCombinedCalls, hasLength(1));
      final call = fake.creditCombinedCalls.single;
      expect(call.sessionIds, [11, 12]);
      expect(call.customerId, 4);
      expect(call.dueDate, matches(RegExp(r'^\d{4}-\d{2}-\d{2}$')));
      expect(find.text('Credit Sale Created'), findsOneWidget);
      expect(find.textContaining('Waiting Number'), findsNothing);
    },
  );

  group('loyalty row on the payment screen', () {
    testWidgets(
      'combined + "Allow loyalty on combined-table payments" OFF: the '
      'attach-customer/redeem row is hidden — the backend would ignore it',
      (tester) async {
      _tallViewport(tester);
        await tester.pumpWidget(
          _wrap(
            const PaymentScreen(
              total: 25,
              sessionIds: [11, 12],
              waitingNumber: 0,
              sessionItems: _items,
              sessionSubtotal: 25,
            ),
            _overrides(_FakeDiningSessionService(), combinedLoyaltyEnabled: false),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Attach Customer for Loyalty'), findsNothing);
      },
    );

    testWidgets(
      'combined + setting ON: no customer control on the payment screen '
      'either — who is paying is settled before this screen opens '
      '(combined_bill_customer_screen.dart)',
      (tester) async {
      _tallViewport(tester);
        await tester.pumpWidget(
          _wrap(
            const PaymentScreen(
              total: 25,
              sessionIds: [11, 12],
              waitingNumber: 0,
              sessionItems: _items,
              sessionSubtotal: 25,
            ),
            _overrides(_FakeDiningSessionService(), combinedLoyaltyEnabled: true),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Attach Customer for Loyalty'), findsNothing);
        expect(_customerButton, findsNothing);
      },
    );

    testWidgets(
      'the combined-loyalty setting never affects a SINGLE-session payment '
      '(regression guard for the combined-only gate)',
      (tester) async {
      _tallViewport(tester);
        await tester.pumpWidget(
          _wrap(
            const PaymentScreen(
              total: 25,
              sessionId: 5,
              waitingNumber: 0,
              sessionItems: _items,
              sessionSubtotal: 25,
            ),
            _overrides(_FakeDiningSessionService(), combinedLoyaltyEnabled: false),
          ),
        );
        await tester.pumpAndSettle();

        // The customer button — the combined setting only ever governs
        // combined payments.
        expect(_customerButton, findsOneWidget);
        expect(find.text('Select customer'), findsOneWidget);
      },
    );

    testWidgets(
      'an unreadable setting changes nothing: a combined bill still has no '
      'customer control (the backend stays the authority)',
      (tester) async {
      _tallViewport(tester);
        await tester.pumpWidget(
          _wrap(
            const PaymentScreen(
              total: 25,
              sessionIds: [11, 12],
              waitingNumber: 0,
              sessionItems: _items,
              sessionSubtotal: 25,
            ),
            [
              diningSessionServiceProvider.overrideWithValue(
                _FakeDiningSessionService(),
              ),
              cartServiceProvider.overrideWithValue(_FakeCartService()),
              posSettingsProvider.overrideWith(
                (ref) async => throw Exception('offline'),
              ),
            ],
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Attach Customer for Loyalty'), findsNothing);
        expect(_customerButton, findsNothing);
      },
    );
  });
}
