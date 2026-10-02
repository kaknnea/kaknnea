// Regression test for a bug reported from real hardware: an all-English
// single-item kitchen ticket slip (the "+print" button on a cart row — see
// cart_items_list.dart's `_printItem`) printed with the "Qty" column header
// and the item's own quantity value both missing, while the identical
// Khmer-language slip printed correctly.
//
// Root cause: the slip's Item/Qty row used `generator.row()`/`PosColumn`,
// whose column boundaries are fixed to a share of the *physical* paper
// width while each column's character budget shrinks with the print-scale
// font multiplier (`esc_pos_utils_plus`'s `Generator._getCharWidth`). At
// this shop's configured print scale, the narrow Qty column's budget
// collapsed and the library silently deferred/dropped its content. This
// never surfaced before because Khmer content always renders through the
// bitmap-image path instead (real Flutter text layout, no column math to
// break) — nothing had printed an all-Latin ticket slip through the native
// ESC/POS text path until the single-item print button made one possible.
//
// The fix replaces the PosColumn-based row with a single manually-padded
// `line()` — there is no *column* left to overflow, only the whole line,
// which the printer hard-wraps instead of losing data. These tests assert
// the fix holds across the full print-scale range, not just at the default.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/providers/language_provider.dart';
import 'package:frontend_flutter_pos/core/services/printing/print_typography.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/escpos_receipt_builder.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/printer_profile.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/receipt_bitmap_renderer.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/receipt_view_model.dart';
import 'package:image/image.dart' as img;

class _FakeBitmapRenderer extends ReceiptBitmapRenderer {
  int renderCalls = 0;

  @override
  Future<img.Image> render(
    BuildContext context,
    ReceiptViewModel receipt,
    PrinterPaperSize paperSize, {
    double scaleOffset = 0,
  }) async {
    renderCalls++;
    return img.Image(width: paperSize.dotWidth, height: 24);
  }
}

ReceiptViewModel _englishTicketSlip({required double qty}) => ReceiptViewModel(
      language: AppLanguage.en,
      businessName: 'KAKNNEA POS',
      invoiceNumber: '',
      date: '',
      time: '',
      tableNumber: 'B1',
      // Explicit ASCII currency so this stays on the native-text path — a
      // null currency resolves to riel `៛`, which `_nativeTextIsAsciiSafe`
      // rejects regardless of language, routing to the bitmap path instead
      // (see khmer_receipt_dispatch_test.dart's identical fixture note).
      currencyCode: 'USD',
      lines: [
        ReceiptLineViewModel(
          name: 'anchor',
          qty: qty,
          unitPrice: 4000,
          lineTotal: 4000 * qty,
        ),
      ],
      subtotal: 4000 * qty,
      total: 4000 * qty,
      footer: 'Thank you',
      isBill: true,
      isDineIn: true,
      isTicketSlip: true,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<BuildContext> pumpContext(WidgetTester tester) async {
    late BuildContext ctx;
    await tester.pumpWidget(MaterialApp(
      home: Builder(builder: (context) {
        ctx = context;
        return const SizedBox();
      }),
    ));
    return ctx;
  }

  for (final paperSize in PrinterPaperSize.values) {
    for (final scaleOffset in [
      kPrintFontScaleMin,
      0.0,
      kPrintFontScaleMax,
    ]) {
      testWidgets(
          'English ticket slip on ${paperSize.name} at scale $scaleOffset: '
          'Qty header and quantity value both survive', (tester) async {
        final ctx = await pumpContext(tester);
        final fake = _FakeBitmapRenderer();
        final builder = EscPosReceiptBuilder(bitmapRenderer: fake);
        final receipt = _englishTicketSlip(qty: 1);
        expect(receipt.containsKhmer, isFalse,
            reason: 'this test only means something on the native-text '
                'path — a Khmer receipt would route to the (unaffected) '
                'bitmap path instead');

        final bytes = await tester.runAsync(
            () => builder.build(ctx, receipt, paperSize, scaleOffset: scaleOffset));

        expect(fake.renderCalls, 0, reason: 'must be the native-text path');
        final text = latin1.decode(bytes!, allowInvalid: true);
        expect(text.contains('Qty'), isTrue,
            reason: 'the Qty column heading must not be dropped');
        expect(text.contains('anchor'), isTrue);
        expect(text.contains('1'), isTrue,
            reason: 'the item\'s own quantity value must not be dropped');
      });
    }
  }
}
