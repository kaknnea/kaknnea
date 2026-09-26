// The "customer" button on the payment screen of a single table's Pay Bill —
// the mobile counterpart of frontend-flutter-pos's
// payment_screen_session_customer_test.dart, same rules:
//
// * A table's bill can be made of several tickets that each carry their own
//   customer. Pay Bill starts from the FIRST ticket that has one
//   (`DiningSessionOpenBill.customerId`); the button lets staff pick someone
//   else, and that customer then overrides the customer of every ticket on
//   the bill. Picking is optional.
// * Offered only on a single table's Pay Bill. Not on a combined multi-table
//   payment (who is paying is settled before that screen opens), not on a
//   single-sale checkout (the cart has its own customer picker), and not when
//   the table's "Credit" button opened it (the customer was picked up front).
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/customer_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/dining_session_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';

import 'test_l10n_helper.dart';

Customer _customer(int id, String name) => Customer(
  id: id,
  creditLimit: 0,
  creditBalance: 0,
  type: 'RETAIL',
  status: 'ACTIVE',
  nameEn: name,
  displayName: name,
);

final _customers = {
  1: _customer(1, 'Alice First Ticket'),
  2: _customer(2, 'Bob Picked'),
  3: _customer(3, 'Carol Other'),
};

class _FakeCustomerService extends CustomerService {
  @override
  Future<List<Customer>> listCustomers({String query = ''}) async =>
      _customers.values.toList();

  @override
  Future<Customer?> getCustomer(int id) async => _customers[id];

  @override
  Future<Customer> createCustomer(CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<void> deleteCustomer(int id) => throw UnimplementedError();

  @override
  Future<CreditLedgerResponse> getCreditLedger(int customerId) =>
      throw UnimplementedError();

  @override
  Future<List<CustomerSaleHistoryEntry>> getCustomerHistory(int customerId) =>
      throw UnimplementedError();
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

/// Records what the payment screen sends for the session bill.
class _RecordingDiningSessionService extends DiningSessionService {
  _RecordingDiningSessionService() : super(ApiService());

  final List<({int sessionId, int? customerId})> payOpenBillCalls = [];
  final List<({int sessionId, int customerId})> creditOpenBillCalls = [];

  @override
  Future<SessionBillReceipt> payOpenBill(
    int sessionId,
    List<Map<String, dynamic>> payments, {
    int? redeemedRewardId,
    int? customerId,
  }) async {
    payOpenBillCalls.add((sessionId: sessionId, customerId: customerId));
    return SessionBillReceipt(
      billNumber: 'B-1',
      sessionId: sessionId,
      saleIds: const [101, 102],
      items: const [],
      tickets: const [],
      subtotal: 9,
      taxAmount: 0,
      grandTotal: 9,
      amountPaid: 9,
      changeAmount: 0,
      currency: 'USD',
      customerId: customerId,
    );
  }

  @override
  Future<SessionCreditReceipt> creditOpenBill(
    int sessionId, {
    required int customerId,
    String? dueDate,
    String? expiresAt,
    String? notes,
  }) async {
    creditOpenBillCalls.add((sessionId: sessionId, customerId: customerId));
    return SessionCreditReceipt(
      billNumber: 'B-C1',
      sessionId: sessionId,
      saleIds: const [101, 102],
      items: const [],
      tickets: const [],
      subtotal: 9,
      taxAmount: 0,
      grandTotal: 9,
      customerId: customerId,
      creditAmount: 9,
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

const _items = <DiningSessionBillItem>[
  DiningSessionBillItem(
    saleId: 1,
    productNameEn: 'Tea',
    quantity: 1,
    unitPrice: 9,
    lineTotal: 9,
  ),
];

final _buttonFinder = find.byKey(
  const ValueKey('payment-session-customer-button'),
);

Future<_RecordingDiningSessionService> _pumpPaymentScreen(
  WidgetTester tester, {
  int? sessionId,
  List<int>? sessionIds,
  int? customerId,
  bool customerLocked = false,
}) async {
  // Tall surface: the buttons below the loyalty/customer rows stay reachable.
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final sessions = _RecordingDiningSessionService();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        customerServiceProvider.overrideWithValue(_FakeCustomerService()),
        diningSessionServiceProvider.overrideWithValue(sessions),
        cartServiceProvider.overrideWithValue(_FakeCartService()),
        posSettingsProvider.overrideWith((ref) async => {}),
      ],
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: PaymentScreen(
          total: 9,
          sessionId: sessionId,
          sessionIds: sessionIds,
          customerId: customerId,
          customerLocked: customerLocked,
          waitingNumber: 0,
          sessionItems: _items,
          sessionSubtotal: 9,
        ),
      ),
    ),
  );
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 100));
  return sessions;
}

Future<void> _openPickerAndPick(WidgetTester tester, String name) async {
  await tester.tap(_buttonFinder);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
  await tester.tap(find.text(name));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
}

Finder _inButton(String text) =>
    find.descendant(of: _buttonFinder, matching: find.text(text));

Future<void> _payFullAmount(WidgetTester tester) async {
  await tester.tap(find.text('Pay Full Amount'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 300));
}

Future<void> _payLater(WidgetTester tester) async {
  await tester.tap(find.text('Pay Later / Credit'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 300));
  await tester.tap(find.text('Create Credit Sale'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 300));
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('where the button is offered', () {
    testWidgets("a single table's Pay Bill shows the first ticket's customer", (
      tester,
    ) async {
      await _pumpPaymentScreen(tester, sessionId: 50, customerId: 1);

      expect(_buttonFinder, findsOneWidget);
      expect(_inButton('Alice First Ticket'), findsOneWidget);
    });

    testWidgets('with no customer on any ticket it invites you to select one', (
      tester,
    ) async {
      await _pumpPaymentScreen(tester, sessionId: 50);

      expect(_buttonFinder, findsOneWidget);
      expect(_inButton('Select customer'), findsOneWidget);
    });

    testWidgets('a combined multi-table payment does not offer it', (
      tester,
    ) async {
      await _pumpPaymentScreen(tester, sessionIds: [50, 51], customerId: 1);

      expect(_buttonFinder, findsNothing);
    });

    testWidgets("a table's Credit (customer already chosen up front) does not "
        'offer it', (tester) async {
      await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 1,
        customerLocked: true,
      );

      expect(_buttonFinder, findsNothing);
    });

    testWidgets('a single-sale checkout (not a table bill) does not offer it', (
      tester,
    ) async {
      await _pumpPaymentScreen(tester, customerId: 1);

      expect(_buttonFinder, findsNothing);
    });
  });

  group('picking a customer', () {
    testWidgets('replaces the customer shown, and the picker offers no walk-in '
        'option', (tester) async {
      await _pumpPaymentScreen(tester, sessionId: 50, customerId: 1);

      await tester.tap(_buttonFinder);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      // A customer already on a ticket can be replaced, not removed.
      expect(find.text('Walk-in (no customer)'), findsNothing);
      expect(find.text('Bob Picked'), findsOneWidget);

      await tester.tap(find.text('Bob Picked'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      expect(_inButton('Bob Picked'), findsOneWidget);
      expect(_inButton('Alice First Ticket'), findsNothing);
    });

    testWidgets('backing out of the picker leaves the customer as it was', (
      tester,
    ) async {
      await _pumpPaymentScreen(tester, sessionId: 50, customerId: 1);

      await tester.tap(_buttonFinder);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pageBack();
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      expect(_inButton('Alice First Ticket'), findsOneWidget);
    });

    testWidgets('can choose a customer when no ticket had one', (tester) async {
      await _pumpPaymentScreen(tester, sessionId: 50);

      await _openPickerAndPick(tester, 'Carol Other');

      expect(_inButton('Carol Other'), findsOneWidget);
    });
  });

  group('what the payment sends', () {
    testWidgets("paying without picking anyone sends the first ticket's "
        'customer, as before', (tester) async {
      final sessions = await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 1,
      );

      await _payFullAmount(tester);

      expect(sessions.payOpenBillCalls, hasLength(1));
      expect(sessions.payOpenBillCalls.single.sessionId, 50);
      expect(sessions.payOpenBillCalls.single.customerId, 1);
    });

    testWidgets('paying after picking sends the PICKED customer instead', (
      tester,
    ) async {
      final sessions = await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 1,
      );

      await _openPickerAndPick(tester, 'Bob Picked');
      await _payFullAmount(tester);

      expect(
        sessions.payOpenBillCalls.single.customerId,
        2,
        reason: "the picked customer overrides the first ticket's",
      );
    });

    testWidgets('picking twice keeps only the last pick', (tester) async {
      final sessions = await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 1,
      );

      await _openPickerAndPick(tester, 'Bob Picked');
      await _openPickerAndPick(tester, 'Carol Other');
      await _payFullAmount(tester);

      expect(sessions.payOpenBillCalls.single.customerId, 3);
    });

    testWidgets('a pick made when no ticket had a customer is what gets sent', (
      tester,
    ) async {
      final sessions = await _pumpPaymentScreen(tester, sessionId: 50);

      await _openPickerAndPick(tester, 'Bob Picked');
      await _payFullAmount(tester);

      expect(sessions.payOpenBillCalls.single.customerId, 2);
    });

    testWidgets("Pay Later charges the PICKED customer, not the first "
        "ticket's", (tester) async {
      final sessions = await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 1,
      );

      await _openPickerAndPick(tester, 'Bob Picked');
      await _payLater(tester);

      expect(sessions.payOpenBillCalls, isEmpty);
      expect(sessions.creditOpenBillCalls.single.customerId, 2);
    });

    testWidgets('Pay Later after picking works even when no ticket had a '
        'customer', (tester) async {
      final sessions = await _pumpPaymentScreen(tester, sessionId: 50);

      await _openPickerAndPick(tester, 'Carol Other');
      await _payLater(tester);

      expect(sessions.creditOpenBillCalls.single.customerId, 3);
    });

    testWidgets("a table's Credit entry keeps the customer chosen up front", (
      tester,
    ) async {
      final sessions = await _pumpPaymentScreen(
        tester,
        sessionId: 50,
        customerId: 3,
        customerLocked: true,
      );

      await _payLater(tester);

      expect(sessions.creditOpenBillCalls.single.customerId, 3);
    });
  });
}
