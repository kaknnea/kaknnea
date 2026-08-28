import '../../../../core/services/printing/print_typography.dart';
import 'printer_profile.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// receipt_layout_spec.dart` — COPY/ADAPT NEARLY EXACTLY, full file. The
/// single source of truth for what a receipt is supposed to LOOK like,
/// shared by `receipt_paper_view.dart`'s on-screen `_Text` sizes and
/// `print_service.dart`'s PDF `pw.TextStyle` sizes, so the printed PDF
/// can't silently drift into a different-looking document.
///
/// The actual base numbers live in [ReceiptFontSizes] (core/services/
/// printing/print_typography.dart), shared with A4 report/inventory PDFs —
/// this class only maps those 6 generic roles onto the 15 specific named
/// slots every receipt renderer's call sites already depend on, so this
/// file's shape doesn't need to change every time the base numbers do.
class ReceiptTypography {
  const ReceiptTypography({
    required this.businessTitle,
    required this.businessInfo,
    required this.metadataLabel,
    required this.metadataValue,
    required this.tableHeader,
    required this.itemName,
    required this.itemQty,
    required this.itemPrice,
    required this.itemNote,
    required this.summaryLabel,
    required this.summaryValue,
    required this.totalLabel,
    required this.totalValue,
    required this.footer,
    required this.footerSmall,
  });

  final double businessTitle;
  final double businessInfo;
  final double metadataLabel;
  final double metadataValue;
  final double tableHeader;
  final double itemName;
  final double itemQty;
  final double itemPrice;
  final double itemNote;
  final double summaryLabel;
  final double summaryValue;
  final double totalLabel;
  final double totalValue;
  final double footer;
  final double footerSmall;

  /// Maps the 6 generic [ReceiptFontSizes] roles onto this class's 15
  /// specific named slots. Subtotal/summary rows and the grand Total row
  /// intentionally resolve to the same [ReceiptFontSizes.totals] size —
  /// see the Totals role in the printing spec: only 6 sizes are specified,
  /// not a distinct one per row.
  factory ReceiptTypography.from(ReceiptFontSizes f) => ReceiptTypography(
        businessTitle: f.header,
        businessInfo: f.subHeader,
        metadataLabel: f.body,
        metadataValue: f.body,
        tableHeader: f.tableColumn,
        itemName: f.body,
        itemQty: f.body,
        itemPrice: f.body,
        itemNote: f.body,
        summaryLabel: f.totals,
        summaryValue: f.totals,
        totalLabel: f.totals,
        totalValue: f.totals,
        footer: f.footer,
        footerSmall: f.footer,
      );

  static final mm80 = ReceiptTypography.from(ReceiptFontSizes.mm80);
  static final mm58 = ReceiptTypography.from(ReceiptFontSizes.mm58);
}

/// Vertical spacing constants, shared by every receipt section regardless
/// of paper width.
class ReceiptSpacing {
  ReceiptSpacing._();

  // Reduced ~30% from 10, then another ~30% from 7 — 80mm receipts were
  // still printing longer than needed.
  static const double sectionGap = 5;
  static const double smallGap = 4;
  // Reduced ~30% from 8 alongside sectionGap.
  static const double dividerGap = 6;
  static const double rowGap = 6;
  static const double footerGap = 12;
}

extension PrinterPaperSizeReceiptTypography on PrinterPaperSize {
  /// [scaleOffset] is the current value of `printFontScaleOffsetProvider`
  /// (see print_typography.dart) — added to every base font size via
  /// [ReceiptFontSizes.scaled] before deriving the 15 named sizes.
  ReceiptTypography receiptTypography([double scaleOffset = 0]) {
    final base = this == PrinterPaperSize.mm58
        ? ReceiptFontSizes.mm58
        : ReceiptFontSizes.mm80;
    return ReceiptTypography.from(base.scaled(scaleOffset));
  }
}
