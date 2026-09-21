import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/providers/auth_provider.dart';
import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/print_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/sale_service.dart';
import 'package:frontend_flutter_mobile/features/pos/widgets/credit_repayment_dialog.dart';

import 'test_l10n_helper.dart';

class _PrintCall {
  _PrintCall({
    required this.creditSaleNumber,
    required this.customerName,
    required this.amount,
    required this.previousBalance,
    required this.remainingBalance,
    required this.method,
    required this.currency,
    required this.cashierName,
  });
  final String creditSaleNumber;
  final String customerName;
  final double amount;
  final double previousBalance;
  final double remainingBalance;
  final String method;
  final String currency;
  final String? cashierName;
}

class _FakePrintService extends PrintService {
  _FakePrintService(Ref ref) : super(ApiService(), ref);

  final List<_PrintCall> calls = [];
  /// The real service never throws — a failed print (printer offline, render
  /// error) is reported as `false`. The fake fails the same way.
  bool failPrint = false;

  @override
  Future<bool> printCreditPaymentReceipt(
    BuildContext context, {
    required String creditSaleNumber,
    required String customerName,
    required double amount,
    required double previousBalance,
    required double remainingBalance,
    DateTime? dueDate,
    required String method,
    String? cashierName,
    String currency = 'KHR',
  }) async {
    calls.add(
      _PrintCall(
        creditSaleNumber: creditSaleNumber,
        customerName: customerName,
        amount: amount,
        previousBalance: previousBalance,
        remainingBalance: remainingBalance,
        method: method,
        currency: currency,
        cashierName: cashierName,
      ),
    );
    return !failPrint;
  }
}

class _FakeSaleService extends SaleService {
  _FakeSaleService() : super(ApiService());

  final List<({int id, double amount, String method})> repayCalls = [];
  bool failRepay = false;

  @override
  Future<SaleResponse> repayCreditSale(
    int saleId, {
    required double amount,
    required String method,
    String? notes,
  }) async {
    repayCalls.add((id: saleId, amount: amount, method: method));
    if (failRepay) throw Exception('backend unreachable');
    return SaleResponse(
      id: saleId,
      invoiceNumber: 'INV-42',
      status: 'CREDIT',
      grandTotal: 80,
      paidAmount: 30 + amount,
      currency: 'USD',
    );
  }
}

/// PrintService needs a Ref to construct; the fake never uses it, so any
/// container's Ref will do.
final _refProvider = Provider<Ref>((ref) => ref);

SaleResponse _openCreditSale() => SaleResponse(
  id: 42,
  invoiceNumber: 'INV-42',
  status: 'CREDIT',
  grandTotal: 80,
  paidAmount: 30, // 50 still owed
  customerName: 'Sok Dara',
  currency: 'USD',
);

Future<(_FakeSaleService, _FakePrintService, ValueNotifier<SaleResponse?>)>
_open(WidgetTester tester) async {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);

  final sale = _FakeSaleService();
  final result = ValueNotifier<SaleResponse?>(null);
  final refContainer = ProviderContainer();
  addTearDown(refContainer.dispose);
  final printService = _FakePrintService(refContainer.read(_refProvider));
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        saleServiceProvider.overrideWithValue(sale),
        printServiceProvider.overrideWithValue(printService),
        currentUserProvider.overrideWith((ref) => null),
      ],
      child: MaterialApp(
        localizationsDelegates: testLocalizationsDelegates,
        supportedLocales: testSupportedLocales,
        home: Consumer(
          builder: (context, ref, _) => Scaffold(
            body: Center(
              child: ElevatedButton(
                onPressed: () async {
                  result.value = await showCreditRepaymentDialog(
                    context,
                    ref,
                    sale: _openCreditSale(),
                  );
                },
                child: const Text('open'),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  return (sale, printService, result);
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('a successful repayment prints a Credit Payment Receipt with '
      'the balance before/after and the sale\'s own currency', (tester) async {
    final (sale, print, result) = await _open(tester);

    await tester.enterText(find.byType(TextField).first, '20');
    await tester.tap(find.textContaining(r'Pay $'));
    await tester.pumpAndSettle();

    expect(sale.repayCalls.single.amount, 20);
    expect(print.calls, hasLength(1));
    final call = print.calls.single;
    expect(call.creditSaleNumber, 'INV-42');
    expect(call.customerName, 'Sok Dara');
    expect(call.amount, 20);
    expect(call.previousBalance, 50, reason: 'owed BEFORE this payment');
    expect(call.remainingBalance, 30, reason: 'owed AFTER (80 - 30 - 20)');
    expect(call.method, 'CASH');
    expect(call.currency, 'USD');
    // The dialog closed with the updated sale.
    expect(result.value?.paidAmount, 50);
  });

  testWidgets('a printer that fails must not undo or hide a repayment that '
      'already succeeded', (tester) async {
    final (sale, print, result) = await _open(tester);
    print.failPrint = true;

    await tester.enterText(find.byType(TextField).first, '10');
    await tester.tap(find.textContaining(r'Pay $'));
    await tester.pumpAndSettle();

    expect(sale.repayCalls, hasLength(1));
    expect(print.calls, hasLength(1), reason: 'the print WAS attempted');
    expect(result.value, isNotNull, reason: 'payment recorded, dialog closed');
    expect(find.text('Payment recorded'), findsOneWidget);
  });

  testWidgets('a FAILED repayment prints nothing (no receipt for a payment '
      'that was not recorded)', (tester) async {
    final (sale, print, result) = await _open(tester);
    sale.failRepay = true;

    await tester.enterText(find.byType(TextField).first, '10');
    await tester.tap(find.textContaining(r'Pay $'));
    await tester.pumpAndSettle();

    expect(print.calls, isEmpty);
    expect(result.value, isNull);
    expect(find.textContaining('Payment failed'), findsOneWidget);
  });

  testWidgets('an over-balance amount is rejected before anything is '
      'submitted or printed', (tester) async {
    final (sale, print, _) = await _open(tester);

    await tester.enterText(find.byType(TextField).first, '999');
    await tester.tap(find.textContaining(r'Pay $'));
    await tester.pumpAndSettle();

    expect(sale.repayCalls, isEmpty);
    expect(print.calls, isEmpty);
    expect(find.text('Amount exceeds remaining balance'), findsOneWidget);
  });
}
