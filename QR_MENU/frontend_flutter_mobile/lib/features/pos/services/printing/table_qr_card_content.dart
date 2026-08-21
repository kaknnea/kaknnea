import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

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

  static const _darkText = Color(0xFF212121);
  static const _greyText = Color(0xFF757575);
  static const _borderGrey = Color(0xFFE0E0E0);

  @override
  Widget build(BuildContext context) {
    final hasBusinessName = businessName != null && businessName!.isNotEmpty;
    final hasSection = section != null && section!.isNotEmpty;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: _borderGrey),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (hasBusinessName) ...[
            Text(
              businessName!,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: _darkText,
              ),
            ),
            const SizedBox(height: 6),
          ],
          Text(
            tableName,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: _darkText,
            ),
          ),
          if (hasSection) ...[
            const SizedBox(height: 2),
            Text(
              section!,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, color: _greyText),
            ),
          ],
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border.all(color: _borderGrey),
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
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: _darkText,
            ),
          ),
        ],
      ),
    );
  }
}
