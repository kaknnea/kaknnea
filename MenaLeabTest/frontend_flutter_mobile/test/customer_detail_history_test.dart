// The mobile customer detail screen:
//  - "Credit Sales" shows the first 3 sales, with a See all / Hide toggle;
//  - "Purchase History" pages like the POS catalog (15 per request, newest
//    first, the next page as the list is scrolled);
//  - a scroll-to-top button appears once the page is scrolled well down.
// Ported from `frontend-flutter-pos/test/customer_detail_history_test.dart`.
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/config/pos_theme.dart';
import 'package:frontend_flutter_mobile/core/providers/currency_provider.dart';
import 'package:frontend_flutter_mobile/core/widgets/scroll_to_top_button.dart';
import 'package:frontend_flutter_mobile/features/customer_management/screens/mobile_customer_detail_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/models/customer_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/loyalty_models.dart';
import 'package:frontend_flutter_mobile/features/pos/services/customer_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/loyalty_service.dart';

import 'test_l10n_helper.dart';

final Customer _customer = Customer.fromJson({
  'id': 1,
  'nameEn': 'Sothy Vatanak',
  'displayName': 'Sothy Vatanak',
  'loyaltyPoints': 100,
});

class _FakeLoyaltyService extends LoyaltyService {
  @override
  Future<List<Reward>> listRewards() async => const [];

  @override
  Future<List<PointsTransaction>> getPointsHistory(int customerId) async =>
      const [];

  @override
  Future<Reward> createReward(Map<String, dynamic> request) =>
      throw UnimplementedError();

  @override
  Future<Reward> updateReward(int id, Map<String, dynamic> request) =>
      throw UnimplementedError();
}

/// Serves [creditSales] credit sales and [historyCount] purchases one page at
/// a time, newest first (sale ids counting down), like the real backend, and
/// records which pages were asked for.
class _FakeCustomerService extends CustomerService {
  _FakeCustomerService({this.creditSales = 0, this.historyCount = 0});

  final int creditSales;
  final int historyCount;
  final List<Map<String, int>> historyRequests = [];

  List<CustomerSaleHistoryEntry> get _all => [
        for (var i = 0; i < historyCount; i++)
          CustomerSaleHistoryEntry(
            id: 1000 - i,
            grandTotal: 10,
            status: 'PAID',
            createdAt: '2026-09-21T10:00:00',
          ),
      ];

  @override
  Future<List<Customer>> listCustomers({String query = ''}) async =>
      [_customer];

  @override
  Future<Customer?> getCustomer(int id) async => _customer;

  @override
  Future<Customer> createCustomer(CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<Customer> updateCustomer(int id, CreateCustomerRequest request) =>
      throw UnimplementedError();

  @override
  Future<void> deleteCustomer(int id) => throw UnimplementedError();

  @override
  Future<List<CustomerSaleHistoryEntry>> getCustomerHistory(
          int customerId) async =>
      _all;

  @override
  Future<List<CustomerSaleHistoryEntry>> getCustomerHistoryPage(
    int customerId, {
    int page = 0,
    int size = 15,
  }) async {
    historyRequests.add({'page': page, 'size': size});
    return _all.skip(page * size).take(size).toList();
  }

  @override
  Future<CreditLedgerResponse> getCreditLedger(int customerId) async =>
      CreditLedgerResponse(
        customerId: customerId,
        customerName: 'Sothy Vatanak',
        creditBalance: 0,
        creditLimit: 1000000,
        creditHold: false,
        entries: [
          for (var i = 1; i <= creditSales; i++)
            CreditLedgerEntry(
              entryType: 'CREDIT_SALE',
              saleId: i,
              invoiceNumber: 'TKT-$i',
              amount: 1000.0 * i,
              remainingAmount: 0,
              createdAt: '2026-09-21T10:00:00',
            ),
        ],
      );
}

Future<_FakeCustomerService> _openDetail(
  WidgetTester tester, {
  int creditSales = 0,
  int historyCount = 0,
  Size size = const Size(400, 700),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final service = _FakeCustomerService(
    creditSales: creditSales,
    historyCount: historyCount,
  );
  await tester.pumpWidget(ProviderScope(
    overrides: [
      loyaltyServiceProvider.overrideWithValue(_FakeLoyaltyService()),
      customerServiceProvider.overrideWithValue(service),
      currencyCodeProvider.overrideWith((ref) async => 'USD'),
    ],
    child: const MaterialApp(
      localizationsDelegates: testLocalizationsDelegates,
      supportedLocales: testSupportedLocales,
      home: MobileCustomerDetailScreen(customerId: 1),
    ),
  ));
  await tester.pumpAndSettle();
  return service;
}

Finder get _list => find.byType(ListView).last;

/// Advances a bounded amount of time. Used instead of `pumpAndSettle` while
/// the load-more spinner may be on screen: an indeterminate spinner animates
/// forever, so the tree never "settles".
Future<void> _advance(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  tearDown(() => PosTheme.applyMainColor(const Color(0xFF009688)));

  group('Credit Sales', () {
    testWidgets(
        'collapsed to the first 3 sales, See all shows the rest and Hide '
        'collapses it again', (tester) async {
      await _openDetail(tester, creditSales: 5);
      await tester.scrollUntilVisible(find.text('TKT-1'), 300,
          scrollable: find.byType(Scrollable).last);

      expect(find.text('TKT-1'), findsOneWidget);
      expect(find.text('TKT-3'), findsOneWidget);
      expect(find.text('TKT-4'), findsNothing);
      expect(find.text('TKT-5'), findsNothing);
      expect(find.text('See all'), findsOneWidget);
      expect(find.text('Hide'), findsNothing);

      await tester.tap(find.text('See all'));
      await tester.pumpAndSettle();
      expect(find.text('TKT-4'), findsOneWidget);
      expect(find.text('TKT-5'), findsOneWidget);
      expect(find.text('Hide'), findsOneWidget);
      expect(find.text('See all'), findsNothing);

      await tester.tap(find.text('Hide'));
      await tester.pumpAndSettle();
      expect(find.text('TKT-3'), findsOneWidget);
      expect(find.text('TKT-4'), findsNothing);
      expect(find.text('See all'), findsOneWidget);
    });

    testWidgets('no button when there are no more than 3 credit sales',
        (tester) async {
      await _openDetail(tester, creditSales: 3);
      await tester.scrollUntilVisible(find.text('TKT-3'), 300,
          scrollable: find.byType(Scrollable).last);

      expect(find.text('TKT-3'), findsOneWidget);
      expect(find.text('See all'), findsNothing);
      expect(find.text('Hide'), findsNothing);
    });
  });

  group('Purchase History', () {
    testWidgets(
        'loads 15 sales, then the next page as the list is scrolled, until a '
        'short page ends it', (tester) async {
      final service = await _openDetail(tester, historyCount: 40);

      expect(service.historyRequests, [
        {'page': 0, 'size': 15}
      ]);

      for (var i = 0; i < 30; i++) {
        await tester.drag(_list, const Offset(0, -900));
        await _advance(tester);
      }
      await tester.pumpAndSettle(); // the last page has arrived: no spinner

      // 40 sales = pages of 15, 15, 10 (the short one ends it), and nothing
      // beyond was requested.
      expect(service.historyRequests.map((r) => r['page']), [0, 1, 2]);
      expect(service.historyRequests.every((r) => r['size'] == 15), isTrue);
      // Newest first: the oldest of the 40 (sale #961) is the very last row.
      expect(find.text('Sale #961'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets(
        'a screen tall enough to show a whole page keeps loading pages by '
        'itself', (tester) async {
      final service = await _openDetail(tester,
          historyCount: 40, size: const Size(400, 9000));

      expect(service.historyRequests.map((r) => r['page']), [0, 1, 2]);
      expect(find.text('Sale #961'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });

    testWidgets('a customer with under a page of sales never asks for more',
        (tester) async {
      final service = await _openDetail(tester,
          historyCount: 5, size: const Size(400, 9000));

      expect(service.historyRequests, hasLength(1));
      expect(find.text('Sale #996'), findsOneWidget);
    });
  });

  group('scroll to top', () {
    testWidgets(
        'appears once the page is scrolled well down, and takes you back to '
        'the top', (tester) async {
      await _openDetail(tester, historyCount: 40);

      double offset() =>
          tester.state<ScrollableState>(find.byType(Scrollable).last)
              .position
              .pixels;
      double buttonOpacity() => tester
          .widget<AnimatedOpacity>(find.descendant(
            of: find.byType(ScrollToTopButton),
            matching: find.byType(AnimatedOpacity),
          ))
          .opacity;

      expect(buttonOpacity(), 0);

      // Scroll past two screenfuls (2 × 700px).
      while (offset() < 1500) {
        await tester.drag(_list, const Offset(0, -600));
        await _advance(tester);
      }
      expect(buttonOpacity(), 1);

      await tester.tap(find.byType(ScrollToTopButton));
      // The scroll animation runs 400ms; the spinner may still be on screen.
      for (var i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(offset(), 0);
      expect(buttonOpacity(), 0);
    });
  });
}
