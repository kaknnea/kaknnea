// A printed receipt carries the header of the SALE'S store: its name, address, phone and - when the store has one - its tax-id line.
// A store with no tax-id line prints none. Every printed layout (58 / 80 mm and A4) is rendered from the same ReceiptViewModel,
// so the view model and the ESC/POS text (the thermal path) are checked here.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_mobile_app/core/providers/language_provider.dart';
import 'package:frontend_flutter_mobile_app/features/pos/models/receipt_models.dart';
import 'package:frontend_flutter_mobile_app/features/pos/services/printing/escpos_receipt_builder.dart';
import 'package:frontend_flutter_mobile_app/features/pos/services/printing/printer_profile.dart';
import 'package:frontend_flutter_mobile_app/features/pos/services/printing/receipt_view_model.dart';
import 'package:frontend_flutter_mobile_app/l10n/generated/app_localizations_en.dart';

void main() {
  final l10n = AppLocalizationsEn();

  ReceiptViewModel fromReceipt({
    String? taxIdLine,
    String? wifiName,
    String? wifiPassword,
  }) => ReceiptViewModel.fromReceiptResponse(
    ReceiptResponse.fromJson({
      'saleId': 1,
      'businessName': 'Cafe Riverside',
      'address': 'A road 7',
      'phone': '012 000 111',
      'taxIdLine': taxIdLine,
      'wifiName': wifiName,
      'wifiPassword': wifiPassword,
      'currency': 'USD',
      'total': 5,
      'paidAmount': 5,
    }),
    AppLanguage.en,
    l10n,
  );

  ReceiptViewModel fromCart({
    String? taxIdLine,
    String? wifiName,
    String? wifiPassword,
  }) => ReceiptViewModel.fromCart(
    language: AppLanguage.en,
    l10n: l10n,
    total: 5,
    subtotal: 5,
    items: const [],
    paidAmount: 5,
    invoiceNumber: '#1',
    currency: 'USD',
    businessName: 'Cafe Riverside',
    businessAddress: 'A road 7',
    businessPhone: '012 000 111',
    businessTaxIdLine: taxIdLine,
    wifiName: wifiName,
    wifiPassword: wifiPassword,
  );

  test('the receipt of a sale carries its store\'s tax-id line', () {
    expect(fromReceipt(taxIdLine: 'VAT A-123').taxIdLine, 'VAT A-123');
    expect(fromReceipt().taxIdLine, isNull);
    expect(
      fromReceipt(taxIdLine: '  ').taxIdLine,
      isNull,
      reason: 'a blank line is no line',
    );
  });

  test('a bill or cart receipt takes the tax-id line it is given', () {
    expect(fromCart(taxIdLine: 'VAT A-123').taxIdLine, 'VAT A-123');
    expect(fromCart().taxIdLine, isNull);
  });

  test('sale and cart receipts carry configured Wi-Fi details', () {
    final sale = fromReceipt(wifiName: 'Cafe Guest', wifiPassword: 'guest-123');
    final cart = fromCart(wifiName: 'Cafe Guest', wifiPassword: 'guest-123');
    expect((sale.wifiName, sale.wifiPassword), ('Cafe Guest', 'guest-123'));
    expect((cart.wifiName, cart.wifiPassword), ('Cafe Guest', 'guest-123'));
    expect(fromReceipt(wifiName: ' ').wifiName, isNull);
  });

  group('ESC/POS (thermal 58 / 80 mm)', () {
    late BuildContext context;

    Future<String> render(
      WidgetTester tester,
      ReceiptViewModel receipt,
      PrinterPaperSize size,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (c) {
              context = c;
              return const SizedBox();
            },
          ),
        ),
      );
      final bytes = await tester.runAsync(
        () => const EscPosReceiptBuilder().build(context, receipt, size),
      );
      return latin1.decode(bytes!, allowInvalid: true);
    }

    for (final size in [PrinterPaperSize.mm58, PrinterPaperSize.mm80]) {
      testWidgets(
        '${size.name}: prints the tax-id line under the phone when the store has one',
        (tester) async {
          final text = await render(
            tester,
            fromReceipt(taxIdLine: 'VAT A-123'),
            size,
          );
          expect(text.contains('Cafe Riverside'), isTrue);
          expect(text.contains('VAT A-123'), isTrue);
          expect(
            text.indexOf('012 000 111') < text.indexOf('VAT A-123'),
            isTrue,
            reason: 'below the phone line',
          );
        },
      );

      testWidgets('${size.name}: a store with no tax-id line prints none', (
        tester,
      ) async {
        final text = await render(tester, fromReceipt(), size);
        expect(text.contains('VAT'), isFalse);
        expect(text.contains('Cafe Riverside'), isTrue);
      });

      testWidgets('${size.name}: prints Wi-Fi name and password', (
        tester,
      ) async {
        final text = await render(
          tester,
          fromReceipt(wifiName: 'Cafe Guest', wifiPassword: 'guest-123'),
          size,
        );
        expect(text.contains('Wi-Fi: Cafe Guest'), isTrue);
        expect(text.contains('Password: guest-123'), isTrue);
      });
    }
  });
}
