import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/models/dining_session_models.dart';
import 'package:frontend_flutter_mobile/features/pos/models/receipt_models.dart';
import 'package:frontend_flutter_mobile/features/pos/providers/receipt_provider.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/receipts_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/print_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/receipt_view_model.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';

import 'test_l10n_helper.dart';

/// Records which bill lookups were made and what got printed.
class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());

  List<SaleResponse> sales = [];
  final Map<String, BillDetailResponse> bills = {};
  final Map<String, BillDetailResponse> combined = {};
  final List<String> billFetches = [];
  final List<String> combinedFetches = [];
  bool failBillFetch = false;

  @override
  Future<List<SaleResponse>> getActiveShiftSales({
    String status = 'PAID',
    int? page,
    int? size,
  }) async => sales;

  @override
  Future<BillDetailResponse> getBillByNumber(String billNumber) async {
    billFetches.add(billNumber);
    if (failBillFetch) throw Exception('backend unreachable');
    return bills[billNumber]!;
  }

  @override
  Future<BillDetailResponse> getCombinedBillByNumber(
    String combinedBillNumber,
  ) async {
    combinedFetches.add(combinedBillNumber);
    return combined[combinedBillNumber]!;
  }
}

class _FakePrintService extends PrintService {
  _FakePrintService(Ref ref) : super(ApiService(), ref);

  final List<({ReceiptViewModel vm, String? jobName})> printed = [];

  @override
  Future<bool> printReceiptViewModel(
    BuildContext context,
    ReceiptViewModel receipt, {
    String? jobName,
    double scaleOffset = 0,
  }) async {
    printed.add((vm: receipt, jobName: jobName));
    return true;
  }
}

final _refProvider = Provider<Ref>((ref) => ref);

SaleResponse _sale(
  int id, {
  String status = 'PAID',
  String? bill,
  String? combinedBill,
  String? table,
  double total = 10,
  String? createdAt,
}) => SaleResponse(
  id: id,
  status: status,
  grandTotal: total,
  paidAmount: total,
  invoiceNumber: 'TKT-$id',
  billNumber: bill,
  combinedBillNumber: combinedBill,
  tableNumber: table,
  currency: 'USD',
  createdAt: createdAt,
);

Map<String, dynamic> _item(String name, double price) => {
  'saleId': 1,
  'productNameEn': name,
  'quantity': 1,
  'unitPrice': price,
  'lineTotal': price,
};

BillDetailResponse _bill(
  String number, {
  String type = 'PAID',
  String? customer,
  List<Map<String, dynamic>>? tableSections,
}) => BillDetailResponse.fromJson({
  'billNumber': number,
  'tableNumber': 'T1',
  'saleIds': [1, 2],
  'items': [_item('Tea', 10), _item('Cake', 5)],
  'tickets': const [],
  'subtotal': 15,
  'taxAmount': 0,
  'grandTotal': 15,
  'paidAmount': type == 'PAID' ? 15 : 0,
  'currency': 'USD',
  'paymentType': type,
  'customerName': customer,
  'tableSections': ?tableSections,
});

void main() {
  group('ReceiptState grouping', () {
    ReceiptState state(List<SaleResponse> sales, {String? query}) =>
        ReceiptState(loading: false, sales: sales, searchQuery: query);

    test('bills groups sales by shared billNumber, summing totals; sales '
        'with no bill are excluded', () {
      final bills = state([
        _sale(1, bill: 'BILL-1', table: 'T1', total: 10),
        _sale(2, bill: 'BILL-1', table: 'T1', total: 5),
        _sale(3, bill: 'BILL-2', total: 7),
        _sale(4), // walk-in, no bill
      ]).bills;

      expect(bills.map((b) => b.billNumber), ['BILL-1', 'BILL-2']);
      expect(bills.first.grandTotal, 15);
      expect(bills.first.ticketCount, 2);
      expect(bills.first.tableNumber, 'T1');
      expect(bills.last.grandTotal, 7);
    });

    test('combinedBills groups by combinedBillNumber and counts DISTINCT '
        'tables', () {
      final combined = state([
        _sale(1, combinedBill: 'CB-1', table: 'T1', total: 10),
        _sale(2, combinedBill: 'CB-1', table: 'T1', total: 5),
        _sale(3, combinedBill: 'CB-1', table: 'T2', total: 8),
        _sale(4, bill: 'BILL-9'), // a plain bill is not a combined bill
      ]).combinedBills;

      expect(combined, hasLength(1));
      expect(combined.single.combinedBillNumber, 'CB-1');
      expect(combined.single.grandTotal, 23);
      expect(combined.single.ticketCount, 3);
      expect(combined.single.tableCount, 2, reason: 'T1 twice + T2 = 2 tables');
    });

    test('a sale that belongs to a combined bill is still grouped under its '
        'own per-table bill number too', () {
      final s = state([
        _sale(1, bill: 'BILL-1', combinedBill: 'CB-1', table: 'T1'),
        _sale(2, bill: 'BILL-2', combinedBill: 'CB-1', table: 'T2'),
      ]);
      expect(s.bills.map((b) => b.billNumber), ['BILL-1', 'BILL-2']);
      expect(s.combinedBills.map((b) => b.combinedBillNumber), ['CB-1']);
    });

    test('search now matches bill and combined-bill numbers, not just the '
        'ticket number', () {
      final sales = [
        _sale(1, bill: 'BILL-77', combinedBill: 'CB-500'),
        _sale(2, bill: 'BILL-88'),
      ];
      expect(state(sales, query: 'bill-77').filteredSales.map((s) => s.id), [
        1,
      ]);
      expect(state(sales, query: 'cb-500').filteredSales.map((s) => s.id), [1]);
      expect(state(sales, query: 'tkt-2').filteredSales.map((s) => s.id), [2]);
      // ...and the grouped views follow the same filter.
      expect(state(sales, query: 'bill-88').bills.map((b) => b.billNumber), [
        'BILL-88',
      ]);
    });
  });

  group('ReceiptNotifier', () {
    late _FakeSaleService service;
    late ReceiptNotifier notifier;

    setUp(() {
      service = _FakeSaleService();
      notifier = ReceiptNotifier(service);
    });

    test(
      'loadBill / loadCombinedBill fetch by number and select the result',
      () async {
        service.bills['BILL-1'] = _bill('BILL-1');
        service.combined['CB-1'] = _bill('CB-1');

        await notifier.loadBill('BILL-1');
        expect(notifier.state.selectedBill?.billNumber, 'BILL-1');
        expect(service.billFetches, ['BILL-1']);
        expect(notifier.state.loading, isFalse);

        await notifier.loadCombinedBill('CB-1');
        expect(notifier.state.selectedBill?.billNumber, 'CB-1');
        expect(service.combinedFetches, ['CB-1']);
      },
    );

    test('a failed loadBill records the error and leaves no stale bill '
        'selected', () async {
      service.bills['BILL-1'] = _bill('BILL-1');
      await notifier.loadBill('BILL-1');
      expect(notifier.state.selectedBill, isNotNull);

      service.failBillFetch = true;
      await notifier.loadBill('BILL-1');

      expect(notifier.state.error, contains('backend unreachable'));
      expect(notifier.state.selectedBill, isNull);
      expect(notifier.state.loading, isFalse);
    });

    test(
      'switching mode clears the detail that belongs to the other mode',
      () async {
        service.bills['BILL-1'] = _bill('BILL-1');
        await notifier.loadBill('BILL-1');
        expect(notifier.state.selectedBill, isNotNull);

        notifier.setViewMode(ReceiptViewMode.ticket);
        expect(notifier.state.viewMode, ReceiptViewMode.ticket);
        expect(notifier.state.selectedBill, isNull);

        // ...and the reverse: leaving ticket mode drops the open ticket receipt.
        notifier.state = notifier.state.copyWith(
          selectedReceipt: ReceiptResponse(saleId: 1),
        );
        expect(notifier.state.selectedReceipt, isNotNull);
        notifier.setViewMode(ReceiptViewMode.combinedBill);
        expect(notifier.state.viewMode, ReceiptViewMode.combinedBill);
        expect(notifier.state.selectedReceipt, isNull);
      },
    );

    test('loading a single ticket receipt drops any open bill', () async {
      service.bills['BILL-1'] = _bill('BILL-1');
      await notifier.loadBill('BILL-1');
      expect(notifier.state.selectedBill, isNotNull);

      // (getReceipt is unimplemented on the fake -> the load fails, but it
      // must still have cleared the bill first.)
      await notifier.loadReceipt(1);
      expect(notifier.state.selectedBill, isNull);
    });
  });

  group('Receipts screen', () {
    late _FakeSaleService service;
    late _FakePrintService print;

    Future<void> pump(WidgetTester tester) async {
      tester.view.physicalSize = const Size(800, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      final container = ProviderContainer();
      addTearDown(container.dispose);
      print = _FakePrintService(container.read(_refProvider));
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            saleServiceProvider.overrideWithValue(service),
            printServiceProvider.overrideWithValue(print),
          ],
          child: const MaterialApp(
            localizationsDelegates: testLocalizationsDelegates,
            supportedLocales: testSupportedLocales,
            home: ReceiptsScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    setUp(() {
      service = _FakeSaleService()
        ..sales = [
          _sale(1, bill: 'BILL-1', table: 'T1', total: 10),
          _sale(2, bill: 'BILL-1', table: 'T1', total: 5),
          _sale(3, bill: 'BILL-2', combinedBill: 'CB-1', table: 'T2', total: 7),
          _sale(4, bill: 'BILL-3', combinedBill: 'CB-1', table: 'T3', total: 8),
          _sale(5), // walk-in
        ];
      service.bills['BILL-1'] = _bill('BILL-1');
      service.combined['CB-1'] = _bill(
        'CB-1',
        tableSections: [
          {
            'sessionId': 1,
            'tableNumber': 'T2',
            'items': [_item('Tea', 7)],
            'tickets': const [],
            'subtotal': 7,
            'taxAmount': 0,
            'grandTotal': 7,
          },
          {
            'sessionId': 2,
            'tableNumber': 'T3',
            'items': [_item('Cake', 8)],
            'tickets': const [],
            'subtotal': 8,
            'taxAmount': 0,
            'grandTotal': 8,
          },
        ],
      );
    });

    testWidgets('Ticket is the default and shows every ticket, with the '
        'bill number on tickets that belong to one', (tester) async {
      await pump(tester);

      expect(find.text('TKT-1'), findsOneWidget);
      expect(find.text('TKT-5'), findsOneWidget);
      expect(find.text('Bill: BILL-1'), findsNWidgets(2));
      expect(find.text('6 receipts'), findsNothing);
    });

    testWidgets('Bill mode lists one row per bill number with table and '
        'ticket counts', (tester) async {
      await pump(tester);

      await tester.tap(find.text('Bill'));
      await tester.pumpAndSettle();

      expect(find.text('BILL-1'), findsOneWidget);
      expect(find.text('BILL-2'), findsOneWidget);
      expect(find.text('BILL-3'), findsOneWidget);
      expect(find.text('2 tickets'), findsOneWidget);
      expect(find.text('Table T1'), findsOneWidget);
      // Individual tickets are no longer listed, and the walk-in ticket has no
      // bill so it is not in this view at all.
      expect(find.text('TKT-1'), findsNothing);
      expect(find.text('TKT-5'), findsNothing);
    });

    testWidgets('CBill mode lists one row per combined bill with a table '
        'count', (tester) async {
      await pump(tester);

      await tester.tap(find.text('CBill'));
      await tester.pumpAndSettle();

      expect(find.text('CB-1'), findsOneWidget);
      expect(find.text('2 tables'), findsOneWidget);
      expect(find.text('2 tickets'), findsOneWidget);
      expect(find.text('BILL-1'), findsNothing);
    });

    testWidgets('tapping a bill fetches it by number and opens its detail '
        'with the itemized receipt', (tester) async {
      await pump(tester);
      await tester.tap(find.text('Bill'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('BILL-1'));
      await tester.pumpAndSettle();

      expect(service.billFetches, ['BILL-1']);
      // Detail screen: AppBar title is the bill number; the paper view lists
      // the items both tickets settled.
      expect(find.text('BILL-1'), findsWidgets);
      expect(find.text('Tea'), findsOneWidget);
      expect(find.text('Cake'), findsOneWidget);
      expect(find.text('2 tickets'), findsOneWidget);
    });

    testWidgets('tapping a combined bill fetches via the combined endpoint '
        'and renders each table under its own heading', (tester) async {
      await pump(tester);
      await tester.tap(find.text('CBill'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('CB-1'));
      await tester.pumpAndSettle();

      expect(service.combinedFetches, ['CB-1']);
      expect(service.billFetches, isEmpty);
      expect(find.text('TABLE  T2'), findsOneWidget);
      expect(find.text('TABLE  T3'), findsOneWidget);
    });

    testWidgets('a row\'s print button fetches the bill and prints the same '
        'view model the detail shows (grouped per table for a combined '
        'bill)', (tester) async {
      await pump(tester);
      await tester.tap(find.text('CBill'));
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip('Print Receipt'));
      await tester.pumpAndSettle();

      expect(service.combinedFetches, ['CB-1']);
      expect(print.printed, hasLength(1));
      expect(print.printed.single.jobName, 'CB-1');
      final vm = print.printed.single.vm;
      expect(vm.tableGroups, hasLength(2));
      expect(vm.tableGroups!.map((t) => t.tableNumber), ['T2', 'T3']);
      // A settled bill is a real receipt, never the "UNPAID" pre-payment form.
      expect(vm.isBill, isFalse);
    });

    testWidgets('a bill that fails to load shows the error and does not '
        'open a detail screen', (tester) async {
      service.failBillFetch = true;
      await pump(tester);
      await tester.tap(find.text('Bill'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('BILL-1'));
      await tester.pumpAndSettle();

      expect(find.textContaining('backend unreachable'), findsOneWidget);
      expect(find.text('Tea'), findsNothing);
    });

    testWidgets('"Print All" is disabled in a bill view (it prints tickets)', (
      tester,
    ) async {
      await pump(tester);
      // The AppBar's own Print All button (list rows have print icons too).
      IconButton printAll() => tester.widget<IconButton>(
        find.ancestor(
          of: find.descendant(
            of: find.byType(AppBar),
            matching: find.byIcon(Icons.print_outlined),
          ),
          matching: find.byType(IconButton),
        ),
      );
      expect(printAll().onPressed, isNotNull);

      await tester.tap(find.text('Bill'));
      await tester.pumpAndSettle();
      expect(printAll().onPressed, isNull);
    });

    testWidgets('searching a bill number narrows the bill list', (
      tester,
    ) async {
      await pump(tester);
      await tester.tap(find.text('Bill'));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).first, 'bill-2');
      await tester.pumpAndSettle();

      expect(find.text('BILL-2'), findsOneWidget);
      expect(find.text('BILL-1'), findsNothing);
    });
  });
}
