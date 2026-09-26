// How a table's session card (mobile) hands the customer on:
//
// * "Pay Bill" opens the payment screen with the table's customer — the first
//   ticket that has one — and lets staff replace it.
// * "Credit" picks who owes the bill FIRST and opens the payment screen with
//   that customer locked (no customer button there).
// * "+" (a new ticket on this table) starts with the customer the table's
//   tickets already have, so the cashier does not have to pick them again;
//   while no ticket has one, it starts as a walk-in.
//
// Mirrors frontend-flutter-pos's dining_session_ticket_card_test.dart.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/table_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/cart_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/table_selection_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/customer_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/settings_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/table_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/waiting_number_service.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/dining_session_ticket_card.dart';

import 'test_l10n_helper.dart';

class _FakeCartService extends CartService {
  List<CartItem> _items = [];
  @override
  Future<void> clearCart() async => _items = [];
  @override
  Future<List<CartItem>> getCartItems() async => List.unmodifiable(_items);
  @override
  Future<void> removeCartItem(String id) async =>
      _items.removeWhere((e) => e.id == id);
  @override
  Future<void> saveCartItems(List<CartItem> items) async =>
      _items = List.of(items);
}

RestaurantTable _table() => RestaurantTable(
  id: 1,
  tableNumber: 'T1',
  displayName: 'T1',
  status: 'OCCUPIED',
  capacity: 4,
  isActive: true,
  createdAt: DateTime(2026, 1, 1),
  updatedAt: DateTime(2026, 1, 1),
);

/// Serves the one table [DiningSessionTicketCard]'s "+" looks up.
class _FakeTableService extends TableService {
  _FakeTableService() : super(ApiService());

  @override
  Future<TablePage> searchTables({
    String? search,
    String? status,
    String? section,
    bool? isActive,
    int page = 0,
    int size = 20,
    String? sortBy,
  }) async => TablePage(
    content: [_table()],
    number: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
  );

  @override
  Future<TableStats> getStats() => throw UnimplementedError();
  @override
  Future<RestaurantTable> createTable(TableCreateRequest request) =>
      throw UnimplementedError();
  @override
  Future<RestaurantTable> updateTable(int id, TableUpdateRequest request) =>
      throw UnimplementedError();
  @override
  Future<void> deleteTable(int id) => throw UnimplementedError();
}

const _picked = Customer(
  id: 7,
  creditLimit: 0,
  creditBalance: 0,
  type: 'RETAIL',
  status: 'ACTIVE',
  nameEn: 'Picked For Credit',
  displayName: 'Picked For Credit',
);

/// Serves one customer to the picker the "Credit" button opens.
class _FakeCustomerService extends CustomerService {
  @override
  Future<List<Customer>> listCustomers({String query = ''}) async => [_picked];
  @override
  Future<Customer?> getCustomer(int id) async => _picked;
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

/// A table session whose open bill reports [billCustomerId] — the customer of
/// the FIRST billable ticket that has one, or null while none of them has.
DiningSession _session(int? billCustomerId) => DiningSession(
  id: 50,
  tableId: 1,
  tableNumber: 'T1',
  status: 'OPEN',
  orders: const [
    DiningSessionOrderSummary(
      saleId: 101,
      saleNumber: 'TKT-101',
      status: 'HOLD',
      orderSource: 'POS',
      grandTotal: 5.00,
    ),
    DiningSessionOrderSummary(
      saleId: 102,
      saleNumber: 'TKT-102',
      status: 'HOLD',
      orderSource: 'POS',
      grandTotal: 4.00,
    ),
  ],
  openBill: DiningSessionOpenBill(
    items: const [],
    tickets: const [],
    subtotal: 9.00,
    taxAmount: 0,
    grandTotal: 9.00,
    paidAmount: 0,
    balanceDue: 9.00,
    currency: 'USD',
    customerId: billCustomerId,
  ),
);

Future<ProviderContainer> _pumpCard(
  WidgetTester tester, {
  required DiningSession session,
}) async {
  tester.view.physicalSize = const Size(1200, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final container = ProviderContainer(
    overrides: [
      currencyCodeProvider.overrideWith((ref) async => 'USD'),
      cartServiceProvider.overrideWithValue(_FakeCartService()),
      cartProvider.overrideWith(
        (ref) => CartNotifier(_FakeCartService(), WaitingNumberService(), ref),
      ),
      tableSelectionProvider.overrideWith(
        (ref) => TableSelectionNotifier.withValue(null),
      ),
      tableServiceProvider.overrideWithValue(_FakeTableService()),
      customerServiceProvider.overrideWithValue(_FakeCustomerService()),
      posSettingsProvider.overrideWith((ref) async => {}),
    ],
  );
  addTearDown(container.dispose);
  // CartNotifier kicks off its own async restore; settle it before the test
  // touches the cart so it can't silently revert a mutation afterwards.
  await container.read(cartProvider.notifier).restoreCart();

  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: Scaffold(
          body: SingleChildScrollView(
            child: DiningSessionTicketCard(
              session: session,
              tickets: const [],
              onOrderTap: (_) {},
            ),
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return container;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('Pay Bill and Credit open the payment screen', () {
    testWidgets("Pay Bill opens it with the table's customer, and the customer "
        'button allowed', (tester) async {
      await _pumpCard(tester, session: _session(7));

      await tester.tap(find.text('Pay Bill'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      final screen = tester.widget<PaymentScreen>(find.byType(PaymentScreen));
      expect(screen.sessionId, 50);
      expect(screen.customerId, 7);
      expect(screen.customerLocked, isFalse);
    });

    testWidgets(
      'Credit picks the customer first and opens it with that customer '
      'locked — no customer button on the payment screen',
      (tester) async {
        await _pumpCard(tester, session: _session(null));

        await tester.tap(find.text('Credit'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));
        await tester.tap(find.text('Picked For Credit'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));

        final screen = tester.widget<PaymentScreen>(find.byType(PaymentScreen));
        expect(screen.sessionId, 50);
        expect(screen.customerId, 7);
        expect(screen.customerLocked, isTrue);
        expect(
          find.byKey(const ValueKey('payment-session-customer-button')),
          findsNothing,
        );
      },
    );
  });

  group('+ new ticket carries the table\'s customer', () {
    testWidgets(
      "a new ticket starts with the customer the table's tickets already "
      'have',
      (tester) async {
        final container = await _pumpCard(tester, session: _session(7));

        await tester.tap(find.byIcon(Icons.add_circle_outline));
        await tester.pumpAndSettle();

        expect(container.read(cartProvider).tableId, 1);
        expect(container.read(cartProvider).customerId, 7);
      },
    );

    testWidgets(
      'while no ticket on the table has a customer, the new ticket starts '
      'as a walk-in',
      (tester) async {
        final container = await _pumpCard(tester, session: _session(null));

        await tester.tap(find.byIcon(Icons.add_circle_outline));
        await tester.pumpAndSettle();

        expect(container.read(cartProvider).tableId, 1);
        expect(container.read(cartProvider).customerId, isNull);
      },
    );
  });
}
