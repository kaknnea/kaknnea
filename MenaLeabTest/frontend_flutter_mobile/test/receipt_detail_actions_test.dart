import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/receipts_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';

import 'test_l10n_helper.dart';

class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());

  List<SaleResponse> sales = [];
  Map<String, dynamic> receiptExtras = const {};
  int listFetches = 0;
  final List<({int id, String email, String password})> restores = [];
  Object? restoreError;

  @override
  Future<List<SaleResponse>> getActiveShiftSales({
    String status = 'PAID',
    int? page,
    int? size,
  }) async {
    listFetches++;
    return sales;
  }

  @override
  Future<Map<String, dynamic>> getReceipt(int saleId) async {
    final sale = sales.firstWhere((s) => s.id == saleId);
    return {
      'saleId': sale.id,
      'saleNumber': sale.invoiceNumber,
      'status': sale.status,
      'total': sale.grandTotal,
      'paidAmount': sale.paidAmount,
      'currency': 'USD',
      'customerName': 'Sok Dara',
      ...receiptExtras,
    };
  }

  @override
  Future<SaleResponse> restoreSale(
    int saleId, {
    required String managerEmail,
    required String managerPassword,
  }) async {
    restores.add((id: saleId, email: managerEmail, password: managerPassword));
    if (restoreError != null) throw restoreError!;
    return sales.firstWhere((s) => s.id == saleId);
  }
}

SaleResponse _sale(
  int id,
  String status, {
  double total = 80,
  double paid = 0,
}) => SaleResponse(
  id: id,
  status: status,
  grandTotal: total,
  paidAmount: paid,
  invoiceNumber: 'TKT-$id',
  currency: 'USD',
);

Future<_FakeSaleService> _openDetail(
  WidgetTester tester,
  SaleResponse sale, {
  Map<String, dynamic> receiptExtras = const {},
}) async {
  tester.view.physicalSize = const Size(800, 2000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final service = _FakeSaleService()
    ..sales = [sale]
    ..receiptExtras = receiptExtras;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [saleServiceProvider.overrideWithValue(service)],
      child: const MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: ReceiptsScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text(sale.invoiceNumber!));
  await tester.pumpAndSettle();
  return service;
}

void main() {
  group('Record Payment (credit sales)', () {
    testWidgets(
      'an open credit sale with a balance owing offers Record '
      'Payment, and shows its computed status instead of a generic "Credit"',
      (tester) async {
        await _openDetail(
          tester,
          _sale(1, 'CREDIT', paid: 30),
          receiptExtras: {'creditStatus': 'OVERDUE', 'remainingBalance': 50.0},
        );

        expect(find.text('Record Payment'), findsOneWidget);
        expect(find.text('Overdue'), findsOneWidget);
        // A credit sale is not refundable/restorable.
        expect(find.text('Refund'), findsNothing);
        expect(find.text('Restore'), findsNothing);
      },
    );

    testWidgets('a credit sale with nothing left owing does not offer it', (
      tester,
    ) async {
      await _openDetail(
        tester,
        _sale(1, 'CREDIT', paid: 80),
        receiptExtras: {'creditStatus': 'PAID', 'remainingBalance': 0.0},
      );

      expect(find.text('Record Payment'), findsNothing);
    });

    testWidgets('a normal PAID sale never offers Record Payment', (
      tester,
    ) async {
      await _openDetail(tester, _sale(1, 'PAID', paid: 80));

      expect(find.text('Record Payment'), findsNothing);
      expect(find.text('Refund'), findsOneWidget);
    });

    testWidgets('tapping Record Payment opens the repayment dialog for '
        'THIS sale, pre-filled with what is owed', (tester) async {
      await _openDetail(
        tester,
        _sale(1, 'CREDIT', paid: 30),
        receiptExtras: {'creditStatus': 'OPEN', 'remainingBalance': 50.0},
      );

      await tester.tap(find.text('Record Payment'));
      await tester.pumpAndSettle();

      // The dialog is titled "Record Payment" too, so two are now on screen
      // (the button behind it + the dialog title).
      expect(find.text('Record Payment'), findsNWidgets(2));
      expect(find.text('Remaining Balance'), findsWidgets);
      expect(find.textContaining(r'$50.00'), findsWidgets);
    });
  });

  group('Restore (voided sales)', () {
    testWidgets('a VOID ticket offers Restore, not Refund', (tester) async {
      await _openDetail(tester, _sale(1, 'VOID'));

      expect(find.text('Restore'), findsOneWidget);
      expect(find.text('Refund'), findsNothing);
    });

    testWidgets('a PAID ticket does not offer Restore', (tester) async {
      await _openDetail(tester, _sale(1, 'PAID', paid: 80));

      expect(find.text('Restore'), findsNothing);
    });

    testWidgets('restoring asks for a MANAGER\'s credentials and sends them '
        'with the sale id, then refreshes the list and leaves the detail', (
      tester,
    ) async {
      final service = await _openDetail(tester, _sale(7, 'VOID'));
      final fetchesBefore = service.listFetches;

      await tester.tap(find.text('Restore'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Restore TKT-7 back to an active ticket?'),
        findsOneWidget,
      );

      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), '  boss@shop.com  ');
      await tester.enterText(fields.at(1), 's3cret');
      await tester.tap(find.widgetWithText(ElevatedButton, 'Confirm Restore'));
      await tester.pumpAndSettle();

      expect(service.restores, hasLength(1));
      expect(service.restores.single.id, 7);
      expect(service.restores.single.email, 'boss@shop.com', reason: 'trimmed');
      expect(
        service.restores.single.password,
        's3cret',
        reason: 'password sent exactly as typed',
      );
      expect(
        service.listFetches,
        greaterThan(fetchesBefore),
        reason: 'the list behind is refreshed',
      );
      // Back on the list, with the confirmation.
      expect(find.text('Ticket restored'), findsOneWidget);
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets('a rejected restore (wrong manager / already paid) keeps the '
        'dialog open with the reason and does not refresh', (tester) async {
      final service = await _openDetail(tester, _sale(7, 'VOID'));
      service.restoreError = Exception('Invalid manager credentials');
      final fetchesBefore = service.listFetches;

      await tester.tap(find.text('Restore'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).at(0), 'x@y.com');
      await tester.enterText(find.byType(TextField).at(1), 'bad');
      await tester.tap(find.widgetWithText(ElevatedButton, 'Confirm Restore'));
      await tester.pumpAndSettle();

      expect(
        find.textContaining('Invalid manager credentials'),
        findsOneWidget,
      );
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(service.listFetches, fetchesBefore);
      expect(find.text('Ticket restored'), findsNothing);
    });

    testWidgets('Cancel closes the dialog without calling the backend', (
      tester,
    ) async {
      final service = await _openDetail(tester, _sale(7, 'VOID'));

      await tester.tap(find.text('Restore'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(TextButton, 'Cancel'));
      await tester.pumpAndSettle();

      expect(service.restores, isEmpty);
      expect(find.byType(AlertDialog), findsNothing);
    });
  });
}
