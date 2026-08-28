// Temporary, throwaway visual-check harness — NOT part of the regular test
// suite. Renders a realistic Khmer receipt through the real
// ReceiptBitmapRenderer (the exact path production Khmer thermal/PDF
// printing uses) and dumps it to a PNG so the new smaller sizing can be
// inspected without a physical printer attached to this machine. Deleted
// after use.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/providers/language_provider.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/printer_profile.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/receipt_bitmap_renderer.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/receipt_labels.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/receipt_view_model.dart';
import 'package:frontend_flutter_pos/l10n/generated/app_localizations_km.dart';
import 'package:image/image.dart' as img;

void main() {
  testWidgets('dump a sample mm80 Khmer receipt to PNG for visual review',
      (tester) async {
    late BuildContext ctx;
    await tester.pumpWidget(MaterialApp(
      home: Builder(builder: (context) {
        ctx = context;
        return const SizedBox();
      }),
    ));

    final labels = ReceiptLabels.fromL10n(AppLocalizationsKm());
    final lines = [
      const ReceiptLineViewModel(
          name: 'កាហ្វេទឹកកក Iced Coffee', qty: 2, unitPrice: 2.5, lineTotal: 5.0),
      const ReceiptLineViewModel(
          name: 'នំបុ័ង Croissant', qty: 1, unitPrice: 1.75, lineTotal: 1.75),
      const ReceiptLineViewModel(
          name: 'ទឹកក្រូច Orange Juice', qty: 3, unitPrice: 1.5, lineTotal: 4.5),
    ];
    final subtotal = lines.fold(0.0, (s, l) => s + l.lineTotal);
    const taxRate = 0.10;
    final tax = subtotal * taxRate;
    final total = subtotal + tax;

    final receipt = ReceiptViewModel(
      language: AppLanguage.km,
      businessName: 'KAKNNEA POS',
      address: 'Phnom Penh, Cambodia',
      phone: '855 23 123 456',
      invoiceNumber: 'INV-000123',
      date: '2026-08-25',
      time: '14:30:00',
      cashierName: 'Sothy',
      lines: lines,
      subtotal: subtotal,
      taxAmount: tax,
      total: total,
      paidAmount: total,
      currencyCode: 'USD',
      footer: labels.thankYou,
      labels: labels,
    );

    final image = await tester.runAsync(() => const ReceiptBitmapRenderer()
        .renderImage(ctx, receipt, PrinterPaperSize.mm80));

    final pngBytes = img.encodePng(image!);
    final outFile = File(
        '/tmp/claude-1000/-home-luffy-KAKNNEA-MeanLeab/a7a04b5d-27cc-4929-a9b2-c2eacf55ccfe/scratchpad/test_receipt_mm80.png');
    await outFile.writeAsBytes(pngBytes);
    // ignore: avoid_print
    print('WROTE ${outFile.path} ${image.width}x${image.height}');
  });
}
