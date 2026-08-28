import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import 'khmer_pdf_font.dart';
import 'printer_profile.dart';
import 'receipt_bitmap_renderer.dart';
import 'table_qr_card_content.dart';

/// Builds a small, single-page printable/shareable PDF card for a table's
/// QR code — sized for a table-tent/laminated card, not a full A4 report
/// (`a4_report_pdf.dart`) or an 80mm receipt roll (`printer_pdf_format
/// .dart`'s `PrinterPaperSize` formats, which are infinite-height roll
/// paper and don't fit a one-off small card).
///
/// Reuses this app's existing Khmer-safe print pipeline exactly like
/// `print_service.dart`'s queue-number ticket: [TableQrCardContent] is
/// mounted off-screen and rasterized via
/// [ReceiptBitmapRenderer.renderWidgetImage] — the *undithered* renderer
/// (not [ReceiptBitmapRenderer.renderWidget], which Floyd-Steinberg
/// dithers for 1-bit thermal raster output; a PDF embed wants the full
/// antialiased quality instead, exactly like `print_service.dart`'s
/// `_khmerImagePageContent`/`_khmerImageWidgetContent` already do) — so
/// `businessName`/section/"Scan to Order" all render correctly regardless
/// of script, and the QR modules themselves stay crisp.
class TableQrPdf {
  TableQrPdf._();

  /// ~90mm x 130mm — comfortably smaller than a half-A4 report page but
  /// bigger than an 80mm receipt roll, since this is meant to be printed
  /// once and displayed/laminated on a table, not rolled off continuously.
  static const PdfPageFormat cardPageFormat = PdfPageFormat(
    90 * PdfPageFormat.mm,
    130 * PdfPageFormat.mm,
    marginLeft: 8 * PdfPageFormat.mm,
    marginRight: 8 * PdfPageFormat.mm,
    marginTop: 10 * PdfPageFormat.mm,
    marginBottom: 10 * PdfPageFormat.mm,
  );

  /// Renders [TableQrCardContent] and embeds it as a single full-page
  /// image, scaled to fit within [cardPageFormat]'s printable area on
  /// both axes (never just width, in case future content grows tall
  /// enough to overflow height first) and centered.
  static Future<Uint8List> build({
    required BuildContext context,
    String? businessName,
    required String tableName,
    String? section,
    required String qrData,
    required String scanLabel,
    ReceiptBitmapRenderer bitmapRenderer = const ReceiptBitmapRenderer(),
  }) async {
    final theme = await KhmerPdfFont.loadTheme();
    if (!context.mounted) {
      throw StateError('TableQrPdf.build: context unmounted after font load');
    }
    final doc = pw.Document(theme: theme);

    final decoded = await bitmapRenderer.renderWidgetImage(
      context,
      TableQrCardContent(
        businessName: businessName,
        tableName: tableName,
        section: section,
        qrData: qrData,
        scanLabel: scanLabel,
        // Printer output must be black-only — see TableQrCardContent's
        // forPrint doc comment. The on-screen preview
        // (mobile_table_qr_screen.dart) mounts this widget directly, with
        // forPrint left at its default false, so its grey hierarchy is
        // unaffected.
        forPrint: true,
      ),
      // Only used here to derive a sensible raster pixel density (dotWidth
      // / logicalWidth) — mm80's higher dot count keeps the QR modules and
      // text crisp; this PDF never uses `PrinterPaperSize.pdfPageFormat`
      // (the roll-paper page format), only `cardPageFormat` above.
      PrinterPaperSize.mm80,
    );

    final availableWidth = cardPageFormat.availableWidth;
    final availableHeight = cardPageFormat.availableHeight;
    final scale = math.min(
      availableWidth / decoded.width,
      availableHeight / decoded.height,
    );
    final targetWidth = decoded.width * scale;
    final targetHeight = decoded.height * scale;

    doc.addPage(
      pw.Page(
        pageFormat: cardPageFormat,
        build: (_) => pw.Center(
          child: pw.Image(
            pw.ImageImage(decoded),
            width: targetWidth,
            height: targetHeight,
            fit: pw.BoxFit.contain,
          ),
        ),
      ),
    );

    return doc.save();
  }
}
