import 'package:flutter_test/flutter_test.dart';
import 'package:frontend_flutter_pos/core/services/printing/windows_receipt_fit.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/printer_pdf_format.dart';
import 'package:frontend_flutter_pos/features/pos/services/printing/printer_profile.dart';
import 'package:pdf/pdf.dart';

/// The Windows print driver receives the receipt's PDF page width/height and
/// turns them into a `DEVMODE` custom paper size. These tests pin the two
/// properties that make an 80mm receipt print at full width on Windows
/// instead of being shrunk — and having its right-hand columns clipped — by
/// fit-to-page:
///
///  1. the rotated page is *landscape* (length on X, 80mm width on Y), and
///  2. the driver's own reported geometry is what the page is built from.
void main() {
  group('rotatedReceiptPageFormat', () {
    test('is landscape for 80mm: length on X, 80mm width on Y', () {
      final format = rotatedReceiptPageFormat(
        contentWidthPoints:
            PrinterPaperSize.mm80.pageWidthMm * PdfPageFormat.mm,
      );

      // The long edge must be the page width — that is what stops the
      // Windows driver from squeezing the receipt to fit a guessed height.
      expect(format.width, greaterThan(format.height));
      expect(format.width, receiptHeightPoints);
      // Page height carries the roll width plus the edge padding that keeps
      // the receipt clear of the printer's non-printable border.
      expect(format.height, closeTo(80 * PdfPageFormat.mm + 24, 0.01));
    });

    test('is landscape for 58mm too', () {
      final format = rotatedReceiptPageFormat(
        contentWidthPoints:
            PrinterPaperSize.mm58.pageWidthMm * PdfPageFormat.mm,
      );

      expect(format.width, greaterThan(format.height));
      expect(format.height, closeTo(57 * PdfPageFormat.mm + 24, 0.01));
    });

    test('height is finite so the driver gets a valid paper length', () {
      final format = rotatedReceiptPageFormat();
      expect(format.width.isFinite, isTrue);
      expect(format.height.isFinite, isTrue);
    });
  });

  group('windowsReceiptPageFormat', () {
    test('maps the driver geometry to a landscape page, keeping its margins',
        () {
      final driver = PdfPageFormat(
        80 * PdfPageFormat.mm,
        40 * PdfPageFormat.mm,
        marginLeft: 4 * PdfPageFormat.mm,
        marginRight: 4 * PdfPageFormat.mm,
        marginTop: 5 * PdfPageFormat.mm,
        marginBottom: 5 * PdfPageFormat.mm,
      );

      final format = windowsReceiptPageFormat(driver);

      expect(format.width, greaterThan(format.height));
      expect(format.width, closeTo(80 * PdfPageFormat.mm * 0.97, 0.01));
      expect(format.height, closeTo(40 * PdfPageFormat.mm * 0.97, 0.01));
      expect(format.marginLeft, driver.marginLeft);
      expect(format.marginRight, driver.marginRight);
    });

    test('an already-landscape driver page keeps its orientation', () {
      final driver = PdfPageFormat(
        200 * PdfPageFormat.mm,
        80 * PdfPageFormat.mm,
      );

      final format = windowsReceiptPageFormat(driver);

      expect(format.width, greaterThan(format.height));
      expect(format.width, closeTo(200 * PdfPageFormat.mm * 0.97, 0.01));
      expect(format.height, closeTo(80 * PdfPageFormat.mm * 0.97, 0.01));
    });

    test('falls back to the nominal 80mm page when geometry is unusable', () {
      final format = windowsReceiptPageFormat(
        const PdfPageFormat(double.infinity, double.infinity),
      );

      expect(format.width, receiptHeightPoints);
      expect(format.height, greaterThan(0));
      expect(format.height.isFinite, isTrue);
    });
  });
}
