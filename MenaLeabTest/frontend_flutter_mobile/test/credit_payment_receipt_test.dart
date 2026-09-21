import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:shared_preferences/shared_preferences.dart';

import 'package:frontend_flutter_mobile/core/services/api_service.dart';
import 'package:frontend_flutter_mobile/features/pos/screens/payment_screen.dart';
import 'package:frontend_flutter_mobile/features/pos/services/print_service.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/printer_profile.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/receipt_bitmap_renderer.dart';
import 'package:frontend_flutter_mobile/features/pos/services/printing/thermal_printer_service.dart';

import 'test_l10n_helper.dart';

/// Returns a trivial image instantly and counts calls — proves WHICH path
/// (native text vs Khmer bitmap) the receipt took without real off-screen
/// rendering (same approach as khmer_receipt_dispatch_test.dart).
class _FakeBitmapRenderer extends ReceiptBitmapRenderer {
  int renderWidgetCalls = 0;

  @override
  Future<img.Image> renderWidget(
    BuildContext context,
    Widget child,
    PrinterPaperSize paperSize,
  ) async {
    renderWidgetCalls++;
    return img.Image(width: paperSize.dotWidth, height: 24);
  }
}

/// A thermal printer that records the raw ESC/POS bytes it was asked to send.
class _FakeThermalPrinter extends ThermalPrinterService {
  _FakeThermalPrinter(this.config);

  PrinterConfig config;
  final List<List<int>> printed = [];
  bool failPrint = false;

  @override
  Future<PrinterConfig> loadConfig() async => config;

  @override
  Future<void> printRaw(List<int> bytes, PrinterConfig config) async {
    if (failPrint) throw Exception('printer offline');
    printed.add(bytes);
  }
}

const _thermal = PrinterConfig(
  transportType: PrinterTransportType.network,
  paperSize: PrinterPaperSize.mm80,
  networkHost: '192.168.0.50',
);

const _gsV0RasterHeader = [0x1D, 0x76, 0x30];

bool _containsBytes(List<int> haystack, List<int> needle) {
  for (var i = 0; i <= haystack.length - needle.length; i++) {
    var match = true;
    for (var j = 0; j < needle.length; j++) {
      if (haystack[i + j] != needle[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

final _refProvider = Provider<Ref>((ref) => ref);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('PaymentMethodX.fromCode', () {
    test('resolves every backend code, case-insensitively', () {
      expect(PaymentMethodX.fromCode('CASH'), PaymentMethod.cash);
      expect(PaymentMethodX.fromCode('cash'), PaymentMethod.cash);
      expect(PaymentMethodX.fromCode('Card'), PaymentMethod.card);
      expect(PaymentMethodX.fromCode('ABA'), PaymentMethod.aba);
      expect(PaymentMethodX.fromCode('KHQR'), PaymentMethod.khqr);
      expect(PaymentMethodX.fromCode('bank_transfer'), PaymentMethod.bankTransfer);
      expect(PaymentMethodX.fromCode('WING'), PaymentMethod.wing);
      expect(PaymentMethodX.fromCode('ACLEDA'), PaymentMethod.acleda);
      expect(PaymentMethodX.fromCode('CHECK'), PaymentMethod.check);
    });

    test('an unknown method falls back to "other" instead of throwing', () {
      expect(PaymentMethodX.fromCode('BITCOIN'), PaymentMethod.other);
      expect(PaymentMethodX.fromCode(''), PaymentMethod.other);
    });

    test('is the exact inverse of .code for every method', () {
      for (final m in PaymentMethod.values) {
        expect(PaymentMethodX.fromCode(m.code), m);
      }
    });
  });

  group('PrintService.printCreditPaymentReceipt (thermal / ESC-POS)', () {
    late _FakeThermalPrinter thermal;
    late _FakeBitmapRenderer bitmap;
    late PrintService service;
    late ProviderContainer container;

    Future<BuildContext> pumpContext(WidgetTester tester) async {
      late BuildContext ctx;
      await tester.pumpWidget(
        MaterialApp(
          localizationsDelegates: testLocalizationsDelegates,
          supportedLocales: testSupportedLocales,
          home: Builder(
            builder: (context) {
              ctx = context;
              return const SizedBox();
            },
          ),
        ),
      );
      return ctx;
    }

    setUp(() {
      thermal = _FakeThermalPrinter(_thermal);
      bitmap = _FakeBitmapRenderer();
      container = ProviderContainer(
        overrides: [thermalPrinterServiceProvider.overrideWithValue(thermal)],
      );
      addTearDown(container.dispose);
      service = PrintService(
        ApiService(),
        container.read(_refProvider),
        bitmapRenderer: bitmap,
      );
    });

    testWidgets('prints the stub as native text: title, sale, customer, '
        'balances, due date and method', (tester) async {
      final ctx = await pumpContext(tester);

      final ok = await tester.runAsync(
        () => service.printCreditPaymentReceipt(
          ctx,
          creditSaleNumber: 'INV-0042',
          customerName: 'Sok Dara',
          amount: 30,
          previousBalance: 80,
          remainingBalance: 50,
          dueDate: DateTime(2026, 10, 5),
          method: 'CARD',
          cashierName: 'Vanna',
          currency: 'USD',
        ),
      );

      expect(ok, isTrue);
      expect(thermal.printed, hasLength(1));
      final bytes = thermal.printed.single;
      final text = latin1.decode(bytes, allowInvalid: true);
      expect(text, contains('CREDIT PAYMENT'));
      expect(text, contains('INV-0042'));
      expect(text, contains('Sok Dara'));
      expect(text, contains('Vanna'));
      expect(text, contains(r'$80.00'), reason: 'previous balance');
      expect(text, contains(r'$30.00'), reason: 'payment');
      expect(text, contains(r'$50.00'), reason: 'remaining balance');
      expect(text, contains('2026-10-05'));
      expect(text, contains('Card'));
      // English + ASCII currency: never needs the bitmap path.
      expect(bitmap.renderWidgetCalls, 0);
      expect(_containsBytes(bytes, _gsV0RasterHeader), isFalse);
    });

    testWidgets('omits the cashier and due-date rows when there is nothing '
        'to show', (tester) async {
      final ctx = await pumpContext(tester);

      await tester.runAsync(
        () => service.printCreditPaymentReceipt(
          ctx,
          creditSaleNumber: 'INV-1',
          customerName: 'Sok',
          amount: 1,
          previousBalance: 2,
          remainingBalance: 1,
          method: 'CASH',
          currency: 'USD',
        ),
      );

      final text = latin1.decode(thermal.printed.single, allowInvalid: true);
      expect(text, isNot(contains('Cashier')));
      expect(text, isNot(contains('Due')));
      // Blank (not null) cashier is treated the same.
      thermal.printed.clear();
      await tester.runAsync(
        () => service.printCreditPaymentReceipt(
          ctx,
          creditSaleNumber: 'INV-1',
          customerName: 'Sok',
          amount: 1,
          previousBalance: 2,
          remainingBalance: 1,
          method: 'CASH',
          cashierName: '',
          currency: 'USD',
        ),
      );
      expect(
        latin1.decode(thermal.printed.single, allowInvalid: true),
        isNot(contains('Cashier')),
      );
    });

    testWidgets('a Khmer customer name rasterizes the whole stub as ONE '
        'bitmap (native ESC/POS text has no Khmer glyphs)', (tester) async {
      final ctx = await pumpContext(tester);

      final ok = await tester.runAsync(
        () => service.printCreditPaymentReceipt(
          ctx,
          creditSaleNumber: 'INV-7',
          customerName: 'សុខ ដារ៉ា',
          amount: 10,
          previousBalance: 20,
          remainingBalance: 10,
          method: 'CASH',
          currency: 'USD',
        ),
      );

      expect(ok, isTrue);
      expect(bitmap.renderWidgetCalls, 1);
      expect(_containsBytes(thermal.printed.single, _gsV0RasterHeader), isTrue);
    });

    testWidgets('a printer failure is reported as false, never thrown — a '
        'repayment that already succeeded must not blow up', (tester) async {
      final ctx = await pumpContext(tester);
      thermal.failPrint = true;

      final ok = await tester.runAsync(
        () => service.printCreditPaymentReceipt(
          ctx,
          creditSaleNumber: 'INV-1',
          customerName: 'Sok',
          amount: 1,
          previousBalance: 2,
          remainingBalance: 1,
          method: 'CASH',
          currency: 'USD',
        ),
      );

      expect(ok, isFalse);
    });
  });
}
