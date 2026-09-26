import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/config/app_config.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/cart_models.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/cart_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/held_ticket_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';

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

/// Records exactly which sale operations were used, in order.
class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());

  final List<String> calls = [];
  final List<Map<String, dynamic>> updateRequests = [];
  Object? updateError;
  int _nextNewId = 500;

  @override
  Future<SaleResponse> createSale(Map<String, dynamic> request) async {
    calls.add('create');
    final id = _nextNewId++;
    return SaleResponse(
      id: id,
      invoiceNumber: 'SR-$id',
      status: 'DRAFT',
      grandTotal: 10,
      paidAmount: 0,
    );
  }

  @override
  Future<SaleResponse> updateSale(
    int saleId,
    Map<String, dynamic> request,
  ) async {
    calls.add('update:$saleId');
    updateRequests.add(request);
    if (updateError != null) throw updateError!;
    return SaleResponse(
      id: saleId,
      invoiceNumber: 'TKT-$saleId',
      status: 'HOLD',
      grandTotal: 10,
      paidAmount: 0,
    );
  }

  @override
  Future<SaleResponse> paySale(
    int saleId,
    List<Map<String, dynamic>> payments,
  ) async {
    calls.add('pay:$saleId');
    return SaleResponse(
      id: saleId,
      invoiceNumber: saleId >= 500 ? 'SR-$saleId' : 'TKT-$saleId',
      status: 'PAID',
      grandTotal: 10,
      paidAmount: 10,
    );
  }

  @override
  Future<SaleResponse> creditSale(
    int saleId, {
    DateTime? dueDate,
    DateTime? expiresAt,
    String? notes,
  }) async {
    calls.add('credit:$saleId');
    return SaleResponse(
      id: saleId,
      invoiceNumber: saleId >= 500 ? 'SR-$saleId' : 'TKT-$saleId',
      status: 'CREDIT',
      grandTotal: 10,
      paidAmount: 0,
      creditStatus: 'OPEN',
    );
  }
}

/// Counts release (void) calls and list refreshes.
class _FakeHeldTicketService extends HeldTicketService {
  _FakeHeldTicketService() : super(ApiService(), _FakeCartService());

  final List<String> released = [];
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
  Future<bool> releaseTicket({required String ticketId}) async {
    released.add(ticketId);
    return true;
  }

  @override
  Future<Map<String, dynamic>?> releaseInProgressTicket({
    required String ticketId,
    String? reason,
  }) async => null;
}

void _tall(WidgetTester tester) {
  tester.view.physicalSize = const Size(800, 1800);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
}

Future<(_FakeSaleService, _FakeHeldTicketService)> _pump(
  WidgetTester tester, {
  int? heldTicketId,
  int? customerId,
}) async {
  _tall(tester);
  final sales = _FakeSaleService();
  final held = _FakeHeldTicketService();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        saleServiceProvider.overrideWithValue(sales),
        heldTicketServiceProvider.overrideWithValue(held),
        cartServiceProvider.overrideWithValue(_FakeCartService()),
      ],
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: PaymentScreen(
          total: 10,
          saleLines: const [
            {'productId': 1, 'quantity': 2},
          ],
          waitingNumber: 7,
          heldTicketId: heldTicketId,
          customerId: customerId,
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return (sales, held);
}

void main() {
  late bool originalSync;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    originalSync = AppConfig.enableHeldTicketSync;
    AppConfig.enableHeldTicketSync = true;
  });

  tearDown(() => AppConfig.enableHeldTicketSync = originalSync);

  group('paying a resumed held ticket', () {
    testWidgets('updates and pays the ticket\'s OWN sale — no second sale is '
        'created and the original is never voided', (tester) async {
      final (sales, held) = await _pump(tester, heldTicketId: 77);

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(sales.calls, ['update:77', 'pay:77']);
      expect(sales.calls, isNot(contains('create')));
      expect(held.released, isEmpty, reason: 'nothing is voided/deleted');
      // The paid receipt keeps the ticket's own number instead of becoming
      // a brand-new SR- sale.
      expect(find.text('Invoice #TKT-77'), findsOneWidget);
    });

    testWidgets('the update carries the cart\'s lines, so what was edited '
        'after resuming is what gets paid', (tester) async {
      final (sales, _) = await _pump(tester, heldTicketId: 77);

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(sales.updateRequests.single['lines'], const [
        {'productId': 1, 'quantity': 2},
      ]);
    });

    testWidgets('afterwards the Held Tickets list is refreshed so the paid '
        'ticket disappears immediately', (tester) async {
      final (_, held) = await _pump(tester, heldTicketId: 77);
      final before = held.fetches;

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(held.fetches, greaterThan(before));
    });

    testWidgets('an update that the backend refuses (e.g. payment already '
        'started) stops there: no payment is attempted and the failure is '
        'shown', (tester) async {
      final (sales, held) = await _pump(tester, heldTicketId: 77);
      sales.updateError = Exception(
        'Sale cannot be edited after payment has started',
      );

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(sales.calls, ['update:77']);
      expect(held.released, isEmpty);
      expect(find.text('Payment Failed'), findsWidgets);
      expect(find.text('Payment Complete'), findsNothing);
    });

    testWidgets('Pay Later / Credit is also settled on the ticket\'s own '
        'sale', (tester) async {
      final (sales, held) = await _pump(
        tester,
        heldTicketId: 77,
        customerId: 4,
      );

      await tester.tap(find.text('Pay Later / Credit'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Create Credit Sale'));
      await tester.pumpAndSettle();

      expect(sales.calls, ['update:77', 'credit:77']);
      expect(held.released, isEmpty);
      expect(find.text('Credit Sale Created'), findsOneWidget);
    });
  });

  group('everything else is unchanged', () {
    testWidgets('a walk-in cart (no held ticket) still creates a new sale '
        'and updates nothing', (tester) async {
      final (sales, held) = await _pump(tester);

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(sales.calls, ['create', 'pay:500']);
      expect(held.released, isEmpty);
    });

    testWidgets('with held-ticket sync OFF the ticket id is a LOCAL id, not '
        'a backend sale — so it must NOT be PUT (it could hit an unrelated '
        'record); a new sale is created and the local ticket released', (
      tester,
    ) async {
      AppConfig.enableHeldTicketSync = false;
      final (sales, held) = await _pump(tester, heldTicketId: 77);

      await tester.tap(find.text('Pay Full Amount'));
      await tester.pumpAndSettle();

      expect(sales.calls, ['create', 'pay:500']);
      expect(sales.calls.any((c) => c.startsWith('update')), isFalse);
      expect(held.released, ['77']);
    });
  });
}
