import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../../core/utils/khmer_text.dart';
import '../../../../core/utils/print_khmer_boost.dart';

/// The printable/shareable table-QR card — business name, table name +
/// section, the QR image itself, and a "Scan to Order" line. Used in two
/// places for exactly the same content: `mobile_table_qr_screen.dart`
/// mounts it directly for the on-screen preview, and `TableQrPdf` mounts
/// it off-screen and rasterizes it via `ReceiptBitmapRenderer
/// .renderWidgetImage` (the same Khmer-safe pipeline
/// `print_service.dart`'s queue-number ticket uses) to embed into the
/// printable/shareable PDF — so the printed card always matches what was
/// previewed on screen.
///
/// Colors are fixed (not `PosTheme`-driven / theme-aware) on purpose: the
/// off-screen rasterization path (`ReceiptBitmapRenderer`) always mounts
/// its subtree over a forced *white* background regardless of the app's
/// current light/dark theme, so theme-aware text colors here could
/// silently render invisible (e.g. white-on-white) whenever the app is in
/// dark mode. This mirrors `ticket_line_widgets.dart`'s
/// `WaitingNumberTicketContent`, which fixes its colors for the same
/// reason. The card owns its own white rounded-card background (like
/// `pairing_qr_section.dart`'s QR container) so it reads the same on a
/// dark screen as it does printed on white paper.
class TableQrCardContent extends StatelessWidget {
  const TableQrCardContent({
    super.key,
    required this.businessName,
    required this.tableName,
    required this.section,
    required this.qrData,
    required this.scanLabel,
    this.forPrint = false,
  });

  /// The store's business name, or `null`/blank to omit that line.
  final String? businessName;

  /// The table's display name/number, e.g. "Table A1".
  final String tableName;

  /// The table's section/area, or `null`/blank to omit that line.
  final String? section;

  /// The full URL the QR code encodes — `{menuBaseUrl}/table/{qrToken}`.
  final String qrData;

  /// e.g. "Scan to Order" / "ស្កេនដើម្បីកម្មង់", localized by the caller.
  final String scanLabel;

  /// True only when this widget is being mounted for rasterization into the
  /// printable card (`TableQrPdf`), not for `mobile_table_qr_screen.dart`'s
  /// on-screen preview. Printer output must never carry any non-black
  /// color, so [forPrint] forces [_darkText]/[_greyText]/[_borderGrey] to
  /// pure black — the on-screen preview keeps its dark-grey/mid-grey/
  /// light-grey hierarchy unchanged. Same pattern as `receipt_paper_view
  /// .dart`'s `ReceiptContent.forPrint`.
  final bool forPrint;

  static const _darkText = Color(0xFF212121);
  static const _greyText = Color(0xFF757575);
  static const _borderGrey = Color(0xFFE0E0E0);

  Color get _darkTextForContext => forPrint ? Colors.black : _darkText;
  Color get _greyTextForContext => forPrint ? Colors.black : _greyText;
  Color get _borderGreyForContext => forPrint ? Colors.black : _borderGrey;

  /// [baseSize], boosted by the printer-only Khmer legibility amount when
  /// (a) [forPrint] and (b) [text] itself actually contains Khmer — used
  /// directly (not via the ambient `PrintKhmerBoost.of(context)` other
  /// files use) because this widget already knows [forPrint] as its own
  /// field, and computes this inline while building its own subtree, before
  /// any `PrintKhmerBoost` wrapper around it would be visible as an
  /// ancestor to `context.dependOnInheritedWidgetOfExactType`.
  double _size(String text, double baseSize) =>
      forPrint && containsKhmerText(text)
      ? baseSize + kPrintKhmerSizeBoostPx
      : baseSize;

  @override
  Widget build(BuildContext context) {
    final hasBusinessName = businessName != null && businessName!.isNotEmpty;
    final hasSection = section != null && section!.isNotEmpty;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: _borderGreyForContext),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (hasBusinessName) ...[
            Text(
              businessName!,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: _size(businessName!, 18),
                fontWeight: FontWeight.bold,
                color: _darkTextForContext,
              ),
            ),
            const SizedBox(height: 6),
          ],
          Text(
            tableName,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: _size(tableName, 24),
              fontWeight: FontWeight.bold,
              color: _darkTextForContext,
            ),
          ),
          if (hasSection) ...[
            const SizedBox(height: 2),
            Text(
              section!,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: _size(section!, 13),
                color: _greyTextForContext,
              ),
            ),
          ],
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border.all(color: _borderGreyForContext),
              borderRadius: BorderRadius.circular(8),
            ),
            child: QrImageView(
              data: qrData,
              size: 220,
              backgroundColor: Colors.white,
              errorCorrectionLevel: QrErrorCorrectLevel.M,
            ),
          ),
          const SizedBox(height: 18),
          Text(
            scanLabel,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: _size(scanLabel, 16),
              fontWeight: FontWeight.w600,
              color: _darkTextForContext,
            ),
          ),
        ],
      ),
    );
  }
}
