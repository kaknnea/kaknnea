import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../../core/services/printing/print_typography.dart';
import '../../../core/utils/khmer_text.dart';
import '../../../core/utils/print_khmer_boost.dart';
import '../services/printing/receipt_labels.dart';
import '../services/printing/receipt_layout_spec.dart';
import '../services/printing/receipt_view_model.dart';

/// The logical width [ReceiptContent] is designed and measured at in the
/// primary on-screen preview ([ReceiptPreviewScreen], via [ReceiptPaperView]
/// below) — the exact surface [ReceiptBitmapRenderer] mounts [ReceiptContent]
/// at too (see receipt_bitmap_renderer.dart), so the Khmer raster/PDF path
/// lays out from the *same* logical width as what the cashier already saw
/// on screen instead of an independently-chosen one (previously
/// `paperSize.dotWidth`, i.e. 384/576 logical px — nearly double this,
/// which is why the Khmer PDF used to look "much wider" than the preview).
/// `ReceiptsScreen`'s reprint pane deliberately renders the same
/// [ReceiptContent] at its own wider `380` — that's a second, independent
/// on-screen surface with more room, not something the printed output needs
/// to match; only the value used for *rasterization* needs a single source
/// of truth, which is this constant.
const double kReceiptContentWidth = 300;

/// The single on-screen rendering of a [ReceiptViewModel] — used by both the
/// post-payment [ReceiptPreviewScreen] and [ReceiptsScreen]'s reprint detail
/// pane, so a receipt looks identical no matter where it's opened from.
/// Screen-specific chrome (app bar, action buttons, refund menu, ...) stays
/// in the caller; this widget only renders the receipt paper itself, reading
/// every label from `receipt.labels` — no BuildContext/l10n needed here.
class ReceiptPaperView extends StatelessWidget {
  final ReceiptViewModel receipt;
  final double width;

  /// Forwarded to [ReceiptContent] — see its doc comment. On-screen preview
  /// callers that want the live font-scale control to affect this preview
  /// pass `ReceiptTypography.from(ReceiptFontSizes.mmXX.scaled(scaleOffset))`
  /// (never [ReceiptTypography.forPrint] — that's the print pipeline's own,
  /// intentionally different sizing).
  final ReceiptTypography? typography;

  const ReceiptPaperView({
    super.key,
    required this.receipt,
    this.width = kReceiptContentWidth,
    this.typography,
  });

  @override
  Widget build(BuildContext context) {
    if (kDebugMode) {
      // This on-screen preview is deliberately paper-size-agnostic (always
      // renders at `width`, regardless of the store's configured 58mm/80mm
      // printer) — logged here as a reference point for the raster/PDF
      // path's matching `[ReceiptLayout] mode=raster ...` log in
      // receipt_bitmap_renderer.dart, so the two can be compared directly.
      debugPrint('[ReceiptLayout] mode=preview logicalWidth=$width');
    }
    return _ReceiptPaper(
        width: width,
        child: ReceiptContent(receipt: receipt, typography: typography));
  }
}

/// The receipt body itself — header, metadata, items, totals, payment,
/// exchange rate, footer — with no surrounding "paper card" chrome (shadow,
/// rounded corners, page background). This is the actual visual source of
/// truth for what a receipt looks like: [ReceiptPaperView] wraps it in a
/// card for on-screen preview, and [ReceiptBitmapRenderer] wraps it in a
/// plain opaque background for rasterization (a thermal/PDF receipt has no
/// "card" — it's the whole printed page). Both renderers mount this exact
/// widget so the printed Khmer receipt can't structurally drift from what
/// the cashier previewed on screen — see receipt_bitmap_renderer.dart's
/// doc comment for the history of why that drift happened before.
class ReceiptContent extends StatelessWidget {
  final ReceiptViewModel receipt;

  /// True only when this widget is being mounted for rasterization into a
  /// printed bitmap ([ReceiptBitmapRenderer]), not for the on-screen
  /// preview. The dashed/solid dividers and the bill table banner border
  /// use a light grey ([Colors.grey]\[300\]) on screen for a subtle visual
  /// hierarchy, but that grey is light enough to fall below
  /// `esc_pos_utils_plus`'s fixed 1-bit threshold (127) after this widget's
  /// own thermal gamma-darkening pass — the divider simply doesn't print at
  /// all, not just faded. [forPrint] swaps those to solid black so every
  /// printed line actually survives the trip to paper, without touching how
  /// the screen preview looks.
  final bool forPrint;

  /// Base font sizes for this receipt. Defaults to 80mm sizing (this
  /// widget is otherwise deliberately paper-size-agnostic — see
  /// [kReceiptContentWidth]'s doc comment); callers that know the target
  /// paper size / current [printFontScaleOffsetProvider] value pass
  /// `paperSize.receiptTypography(scaleOffset: scaleOffset, forPrint: ...)`
  /// explicitly — `forPrint: true` only from the print pipeline (see
  /// [forPrint] on this class), never from an on-screen preview.
  final ReceiptTypography typography;

  ReceiptContent({
    super.key,
    required this.receipt,
    this.forPrint = false,
    ReceiptTypography? typography,
  }) : typography = typography ?? ReceiptTypography.mm80;

  /// [_amber]/[_green] on screen (the "UNPAID" bill status and the amber
  /// bill-banner title, the "Change" amount) but pure black when [forPrint]
  /// — printer output must never carry any non-black color (thermal/PDF
  /// alike; this same widget tree is what [ReceiptBitmapRenderer] rasterizes
  /// for both), while the on-screen preview keeps the KAKNNEA POS status
  /// colors unchanged. Same reasoning/pattern as [_dashed]/[_solid]/
  /// [_billTableBanner]'s existing `forPrint` handling above.
  Color get _amberForContext => forPrint ? Colors.black : _amber;
  Color get _greenForContext => forPrint ? Colors.black : _green;

  @override
  Widget build(BuildContext context) {
    final labels = receipt.labels;
    final t = typography;
    final column = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // ═══════════════════════════════════════════
        //  BILL BANNER (pre-payment bill only)
        // ═══════════════════════════════════════════
        if (receipt.isBill) ...[
          const _Spacer(16),
          Center(
              child: _Text(labels.billHeaderTitle, t.businessInfo,
                  bold: PrintTextRole.body.isBold,
                  color: _amberForContext,
                  letterSpacing: 2.0,
                  boost: false)),
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  HEADER
        // ═══════════════════════════════════════════
        if (!receipt.isBill) const _Spacer(20),
        Center(
            child: _Text(receipt.businessName, t.businessTitle,
                bold: PrintTextRole.brand.isBold, letterSpacing: 1.5)),
        const _Spacer(6),
        if (receipt.address != null && receipt.address!.isNotEmpty)
          Center(
              child: _Text(receipt.address!, t.businessInfo,
                  bold: PrintTextRole.address.isBold, boost: false)),
        if (receipt.phone != null && receipt.phone!.isNotEmpty)
          Center(
              child: _Text(labels.telFormat(receipt.phone!), t.businessInfo,
                  bold: PrintTextRole.address.isBold, boost: false)),
        const _Spacer(3),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  TABLE / ORDER TYPE (pre-payment bill only) — prominent, so the
        //  cashier can identify the order at a glance, separate from the
        //  smaller plain metadata row every receipt already has.
        // ═══════════════════════════════════════════
        if (receipt.isBill && receipt.tableNumber != null) ...[
          _billTableBanner(receipt, labels, t),
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  INFO
        // ═══════════════════════════════════════════
        _info(receipt.isBill ? labels.ticket : labels.invoiceNumber,
            receipt.invoiceNumber, t,
            role: PrintTextRole.invoiceNumber),
        _info(labels.date, receipt.date, t, role: PrintTextRole.date),
        _info(labels.time, receipt.time, t, role: PrintTextRole.date),
        if (receipt.cashierName != null)
          _info(labels.cashier, receipt.cashierName!, t,
              role: PrintTextRole.cashier),
        if (receipt.customerName != null)
          _info(labels.customer, receipt.customerName!, t,
              role: PrintTextRole.cashier),
        if (receipt.tableNumber != null)
          _info(labels.table, receipt.tableNumber!, t,
              role: PrintTextRole.cashier),
        // Order type on every document — the pre-payment bill, the paid
        // receipt, and a reprint from the receipts history — so the same
        // sale reads the same way wherever it's looked at. Omitted entirely
        // when the sale carries no order type (see
        // [ReceiptViewModel.orderMode]).
        if (receipt.orderModeLabel != null)
          _info(labels.orderType, receipt.orderModeLabel!, t,
              role: PrintTextRole.cashier),
        const _Spacer(5),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  ITEMS HEADER
        // ═══════════════════════════════════════════
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            _Text(labels.item, t.tableHeader,
                bold: PrintTextRole.tableColumnHeader.isBold, boost: false),
            const Spacer(),
            _Text(labels.qty, t.tableHeader,
                bold: PrintTextRole.tableColumnHeader.isBold,
                width: 32,
                align: TextAlign.right,
                boost: false),
            _Text(labels.total, t.tableHeader,
                bold: PrintTextRole.tableColumnHeader.isBold,
                width: 68,
                align: TextAlign.right,
                boost: false),
          ],
        ),
        const _Spacer(4),
        _solid,
        const _Spacer(6),

        // ═══════════════════════════════════════════
        //  ITEMS
        // ═══════════════════════════════════════════
        if (receipt.lines.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: Center(
                child: _Text(labels.emptyCart, t.itemName,
                    bold: PrintTextRole.itemName.isBold, boost: false)),
          )
        else if (receipt.tableGroups != null)
          ...List.generate(receipt.tableGroups!.length, (i) {
            final table = receipt.tableGroups![i];
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (i > 0) ...[const _Spacer(5), _solid, const _Spacer(5)],
                _Text(
                    '${labels.table.toUpperCase()}  ${table.tableNumber ?? ''}'
                        .trim(),
                    t.itemName,
                    bold: true,
                    boost: false),
                const _Spacer(6),
                ..._buildTicketGroups(table.tickets, labels, receipt, t),
              ],
            );
          })
        else if (receipt.ticketGroups != null)
          ..._buildTicketGroups(receipt.ticketGroups!, labels, receipt, t)
        else if (receipt.roundGroups != null)
          ...List.generate(receipt.roundGroups!.length, (i) {
            final group = receipt.roundGroups![i];
            final isLast = i == receipt.roundGroups!.length - 1;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Text(labels.orderRoundFormat(group.roundNumber), t.itemName,
                    bold: PrintTextRole.body.isBold, boost: false),
                const _Spacer(6),
                ...List.generate(group.lines.length, (j) {
                  final isLastLine = j == group.lines.length - 1;
                  return Column(
                    children: [
                      _buildRow(group.lines[j], receipt, t),
                      if (!isLastLine) const _Spacer(6),
                    ],
                  );
                }),
                const _Spacer(6),
                _total(labels.subtotal, receipt.fmt(group.subtotal), t,
                    role: PrintTextRole.summaryLabelValue),
                if (!isLast) ...[const _Spacer(5), _dashed, const _Spacer(5)],
              ],
            );
          })
        else
          ...List.generate(receipt.lines.length, (i) {
            final isLast = i == receipt.lines.length - 1;
            return Column(
              children: [
                _buildRow(receipt.lines[i], receipt, t),
                if (!isLast) const _Spacer(6),
              ],
            );
          }),

        const _Spacer(5),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  TOTALS
        // ═══════════════════════════════════════════
        _total(labels.subtotal, receipt.fmt(receipt.subtotal), t,
            role: PrintTextRole.summaryLabelValue),
        for (final adj in receipt.adjustments) ...[
          const _Spacer(3),
          _total(adj.type.labelFrom(labels), receipt.fmtAdjustment(adj), t,
              role: PrintTextRole.body),
        ],
        // A solid rule above the grand Total separates it from the Subtotal
        // (a hallmark of polished POS receipts) so the Total clearly stands
        // out as the final amount due.
        const _Spacer(6),
        _solid,
        const _Spacer(6),
        _total(labels.total, receipt.fmt(receipt.total), t,
            role: PrintTextRole.summaryLabelValue, large: true),
        const _Spacer(4),
        _solid,
        const _Spacer(3),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  PAYMENT  (or UNPAID status, for a pre-payment bill)
        // ═══════════════════════════════════════════
        if (receipt.isBill) ...[
          Center(
              child: _Text(labels.paymentStatus, t.summaryLabel,
                  bold: PrintTextRole.body.isBold, boost: false)),
          const _Spacer(4),
          Center(
              child: _Text(labels.unpaid, t.totalValue,
                  bold: PrintTextRole.body.isBold, color: _amberForContext)),
          const _Spacer(8),
          Center(
              child: _Text(labels.billDisclaimer, t.itemNote,
                  bold: PrintTextRole.body.isBold)),
          const _Spacer(4),
          Center(
              child: _Text(labels.billCashierNotice, t.summaryLabel,
                  bold: PrintTextRole.body.isBold,
                  color: _amberForContext,
                  boost: false)),
          const _Spacer(5),
          _dashed,
          const _Spacer(5),
        ] else ...[
          _total(labels.paid, receipt.fmt(receipt.paidAmount), t,
              role: PrintTextRole.body),
          const _Spacer(3),
          // Cash Received/Change only make sense together — showing Change
          // alone next to a Paid amount that already equals the Total
          // (paidAmount is the amount APPLIED to the sale, never more) reads
          // as if change appeared from nowhere. Cash Received (= paidAmount
          // + changeAmount, i.e. what the customer actually handed over)
          // makes the arithmetic legible: Cash Received - Change = Paid.
          if (receipt.changeAmount > 0) ...[
            _total(labels.cashReceived,
                receipt.fmt(receipt.paidAmount + receipt.changeAmount), t,
                role: PrintTextRole.body),
            const _Spacer(3),
            _total(labels.change, receipt.fmt(receipt.changeAmount), t,
                role: PrintTextRole.body, color: _greenForContext),
            const _Spacer(5),
            _dashed,
            const _Spacer(5),
          ],
        ],

        // ═══════════════════════════════════════════
        //  EXCHANGE RATE (KHR bill → informational USD equivalent, from
        //  the live rate saved in Settings — see
        //  ReceiptViewModel.khrToUsdDisplay)
        // ═══════════════════════════════════════════
        if (receipt.khrToUsdDisplay != null) ...[
          _dashed,
          const _Spacer(8),
          Center(
              child: _Text(labels.exchangeRate, t.metadataLabel,
                  bold: PrintTextRole.body.isBold, boost: false)),
          const _Spacer(4),
          Center(
              child: _Text(receipt.khrToUsdDisplay!.rateLine, t.summaryValue,
                  bold: PrintTextRole.body.isBold)),
          const _Spacer(4),
          Center(
              child: _Text(receipt.khrToUsdDisplay!.totalLine, t.summaryValue,
                  bold: PrintTextRole.body.isBold)),
          const _Spacer(10),
          _solid,
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  EXCHANGE RATE
        // ═══════════════════════════════════════════
        if (receipt.showExchangeRate) ...[
          Center(
              child: _Text('─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─', t.metadataLabel,
                  bold: PrintTextRole.body.isBold, boost: false)),
          const _Spacer(8),
          Center(
              child: _Text(labels.exchangeRate, t.metadataLabel,
                  bold: PrintTextRole.body.isBold, boost: false)),
          const _Spacer(4),
          Center(
              child: _Text(
                  labels.exchangeRateValueFormat(
                      ReceiptViewModel.khrGroup(receipt.exchangeRateKhr!)),
                  t.summaryValue,
                  bold: PrintTextRole.body.isBold)),
          const _Spacer(4),
          Center(
              child: _Text(
                  '${labels.totalRiel}:  ${ReceiptViewModel.khrGroup(receipt.khrTotal)} ៛',
                  t.summaryValue,
                  bold: PrintTextRole.body.isBold)),
          const _Spacer(10),
          _solid,
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  FOOTER
        // ═══════════════════════════════════════════
        const _Spacer(12),
        Center(
            child: _Text(receipt.footer, t.footer,
                bold: PrintTextRole.footer.isBold)),
        // Settings → Company Profile's "Website" field — never a hardcoded
        // placeholder, and never rendered at all when unset (see
        // ReceiptViewModel.website's doc comment).
        if (receipt.website != null && receipt.website!.isNotEmpty) ...[
          const _Spacer(4),
          Center(
              child: _Text(receipt.website!, t.footerSmall,
                  bold: PrintTextRole.footer.isBold, boost: false)),
        ],
        const _Spacer(2),
        Center(
            child: _Text(labels.poweredBy, t.footerSmall,
                bold: PrintTextRole.footer.isBold, boost: false)),
        const _Spacer(20),
      ],
    );
    // Printer-only Khmer legibility boost (+kPrintKhmerSizeBoostPx per Khmer text element,
    // never applied to English/numeric text or the on-screen preview) —
    // see core/utils/print_khmer_boost.dart. Only wrapped when [forPrint],
    // matching the divider/border/status-color `forPrint` handling above.
    return forPrint ? PrintKhmerBoost(child: column) : column;
  }

  // ── Build helpers ────────────────────────────────

  Widget _buildRow(ReceiptLineViewModel line, ReceiptViewModel receipt,
      ReceiptTypography t) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
                child: _Text(line.name, t.itemName,
                    bold: PrintTextRole.itemName.isBold, boost: false)),
            _Text(line.qty.toStringAsFixed(0), t.itemQty,
                bold: PrintTextRole.itemName.isBold,
                width: 32,
                align: TextAlign.right),
            _Text(receipt.fmt(line.lineTotal), t.itemPrice,
                bold: PrintTextRole.itemName.isBold,
                width: 68,
                align: TextAlign.right),
          ],
        ),
        if (line.modifierAmount != 0)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(
                'Base: ${receipt.fmt(line.basePrice)} + Modifiers: ${receipt.fmt(line.modifierAmount)}',
                t.itemNote,
                bold: PrintTextRole.body.isBold),
          ),
        if (line.modifierSummary != null && line.modifierSummary!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(line.modifierSummary!, t.itemNote,
                bold: PrintTextRole.body.isBold),
          ),
        if (line.note != null && line.note!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child:
                _Text(line.note!, t.itemNote, bold: PrintTextRole.body.isBold),
          ),
      ],
    );
  }

  /// One block per [ReceiptTicketGroup] — a bold ticket-number tag, its own
  /// lines, then its own Subtotal/Discount/Total, with a dashed divider
  /// between tickets (solid only between tables, drawn by the caller). See
  /// [ReceiptViewModel.ticketGroups]/[ReceiptViewModel.tableGroups].
  List<Widget> _buildTicketGroups(List<ReceiptTicketGroup> groups,
      ReceiptLabels labels, ReceiptViewModel receipt, ReceiptTypography t) {
    return List.generate(groups.length, (i) {
      final group = groups[i];
      final isLast = i == groups.length - 1;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
            color: forPrint ? Colors.black : Colors.grey[850],
            child: _Text(
                group.ticketNumber ?? '${labels.ticket} ${i + 1}', t.itemName,
                bold: true, color: Colors.white, boost: false),
          ),
          const _Spacer(6),
          ...List.generate(group.lines.length, (j) {
            final isLastLine = j == group.lines.length - 1;
            return Column(
              children: [
                _buildRow(group.lines[j], receipt, t),
                if (!isLastLine) const _Spacer(6),
              ],
            );
          }),
          const _Spacer(6),
          _total(labels.subtotal, receipt.fmt(group.subtotal), t,
              role: PrintTextRole.summaryLabelValue),
          if (group.discountAmount > 0)
            _total(labels.discount, '-${receipt.fmt(group.discountAmount)}', t,
                role: PrintTextRole.body),
          _total(labels.total, receipt.fmt(group.total), t,
              role: PrintTextRole.summaryLabelValue),
          if (!isLast) ...[const _Spacer(5), _dashed, const _Spacer(5)],
        ],
      );
    });
  }

  /// Bordered "TABLE T05 / DINE IN" block for a pre-payment bill — bigger
  /// and more prominent than the plain [_info] row every receipt already
  /// has for the table, so the cashier can spot which table an order
  /// belongs to at a glance (see [ReceiptViewModel.isBill] doc comment).
  Widget _billTableBanner(
      ReceiptViewModel receipt, ReceiptLabels labels, ReceiptTypography t) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        border: Border.all(color: forPrint ? Colors.black : Colors.grey[300]!),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Column(
        children: [
          _Text(receipt.tableNumber!.toUpperCase(), t.businessInfo,
              bold: PrintTextRole.body.isBold,
              align: TextAlign.center,
              letterSpacing: 1.0,
              boost: false),
          if (receipt.isDineIn) ...[
            const _Spacer(2),
            _Text((receipt.orderModeLabel ?? labels.dineIn).toUpperCase(),
                t.metadataLabel,
                bold: PrintTextRole.body.isBold,
                align: TextAlign.center,
                letterSpacing: 1.0,
                boost: false),
          ],
        ],
      ),
    );
  }

  Widget _info(String label, String value, ReceiptTypography t,
      {PrintTextRole role = PrintTextRole.body}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        // Expanded label so a long localized label shrinks/ellipsizes instead
        // of pushing the value off the right edge (matches the PDF path's
        // `_safeRow`). Mirrors the on-screen preview so the Khmer raster
        // receipt can't clip the value on a narrow 80mm/72mm print.
        Expanded(
            child:
                _Text(label, t.metadataLabel, bold: role.isBold, boost: false)),
        const SizedBox(width: 6),
        _Text(value, t.metadataValue, bold: role.isBold, boost: false),
      ]),
    );
  }

  Widget _total(String label, String value, ReceiptTypography t,
      {PrintTextRole role = PrintTextRole.body,
      bool large = false,
      Color? color}) {
    // [role] decides weight per the spec's Bold/Normal table; [large] bumps
    // only the grand-Total row a couple of px above the rest of this block.
    // Label and value read distinct [ReceiptTypography] fields — on the
    // on-screen preview ([ReceiptTypography.from]) those collapse onto the
    // same "Totals" base size (so this is a no-op there), but on the printed
    // document ([ReceiptTypography.forPrint]) the label side is smaller than
    // the value side, and — only for the Subtotal/Total rows specifically
    // (every call site passing `role: summaryLabelValue` is one of those two
    // rows; every other summary row — Paid/Change/Cash Received/
    // adjustments/credit — passes `role: body`) — the value side is smaller
    // too, per the printing spec.
    final isSubtotalOrTotal = role == PrintTextRole.summaryLabelValue;
    final labelSize = isSubtotalOrTotal ? t.totalLabel : t.summaryLabel;
    final valueSize = isSubtotalOrTotal
        ? (large ? t.totalValue + 2 : t.totalValue)
        : t.summaryValue;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Expanded(
            child: _Text(label, labelSize, bold: role.isBold, boost: false)),
        const SizedBox(width: 6),
        _Text(value, valueSize, bold: role.isBold, color: color),
      ]),
    );
  }

  // ── Divider helpers ─────────────────────────────

  Widget get _dashed => LayoutBuilder(
        builder: (_, c) => Wrap(
          spacing: 0,
          runSpacing: 0,
          children: List.generate(
            (c.maxWidth / 8).ceil(),
            (i) => SizedBox(
                width: 4,
                height: 1,
                child: Container(
                    color: forPrint ? Colors.black : Colors.grey[300])),
          ),
        ),
      );

  Widget get _solid =>
      Container(height: 1, color: forPrint ? Colors.black : Colors.grey[300]);
}

// ── Reusable styled text widget ───────────────────

// Grey label/value hierarchy was removed entirely (used to be lighter greys,
// 0xFF999999/0xFF666666): this same widget tree is what ReceiptBitmapRenderer
// rasterizes for thermal/PDF printing, and grey text surviving that
// pipeline's 1-bit conversion prints faint-to-invisible on real thermal
// paper. `_Text`'s `color` now defaults straight to `Colors.black`, so every
// role that doesn't set an explicit accent color (amber/green) is black by
// construction.
const _green = Color(0xFF4CAF50);

/// Warning/pending color for a pre-payment bill's "UNPAID" status — never
/// used on a paid receipt, whose payment section stays exactly as before.
const _amber = Color(0xFFE08900);

class _Text extends StatelessWidget {
  final String data;
  final double size;
  final bool bold;
  final Color? color;
  final double? width;
  final TextAlign align;
  final double letterSpacing;

  /// Whether this text is eligible for [khmerBoostedFontSize]'s printer-only
  /// +[kPrintKhmerSizeBoostPx] legibility bump. Defaults to `true` (the
  /// original behavior) — pass `false` for the roles the printing spec
  /// explicitly shrinks for print ([ReceiptPrintScale.subHeader]/
  /// [tableColumn]/[summaryLabel]/[itemName]), otherwise the flat +4px add-on
  /// (applied after that 30%/10% reduction) silently claws most or all of it
  /// back — e.g. an 80mm item name (16 * 0.9 = 14.4) boosted back up to 18.4
  /// would print *larger* than before the reduction, not smaller.
  final bool boost;

  const _Text(this.data, this.size,
      {this.bold = false,
      this.color,
      this.width,
      this.align = TextAlign.left,
      this.letterSpacing = 0.0,
      this.boost = true});

  @override
  Widget build(BuildContext context) {
    final widget = Text(
      data,
      textAlign: align,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(
        // NotoSans, not the generic 'monospace' family this used to name:
        // 'monospace' resolves to whatever font the OS/browser happens to
        // ship (Courier New on many platforms), which often has no true
        // bold face — Flutter then fakes bold by skewing/thickening the
        // regular glyph, which reads as thin/grey instead of solid black at
        // these small (8-10px) receipt font sizes, and draws ASCII
        // punctuation (e.g. '$') with whatever flourish that particular
        // system font uses. NotoSans is bundled with a real 700-weight bold
        // file (see pubspec.yaml), so bold here is an actual bold glyph, not
        // a synthesized one, and rendering is identical across every
        // platform instead of depending on the local system font.
        fontFamily: 'NotoSans',
        fontFamilyFallback: const ['NotoSansKhmer'],
        fontSize: boost ? khmerBoostedFontSize(context, data, size) : size,
        fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
        color: color ?? Colors.black,
        letterSpacing: letterSpacing,
        // Khmer's stacked diacritics need more vertical room than Latin
        // glyphs at the same size — a uniformly tight line-height clips
        // them, so only non-Khmer rows tighten to shrink the receipt's
        // overall printed length.
        height: containsKhmerText(data) ? 1.3 : 1.25,
      ),
    );
    if (width == null) return widget;
    return SizedBox(width: width, child: widget);
  }
}

class _Spacer extends StatelessWidget {
  final double height;
  const _Spacer(this.height);
  @override
  Widget build(BuildContext context) => SizedBox(height: height);
}

/// Wraps the receipt content in a white card with subtle shadow, simulating
/// thermal receipt paper — on-screen preview chrome only. Deliberately NOT
/// reused by [ReceiptBitmapRenderer]: a rasterized/printed receipt has no
/// "card" sitting on a page background to cast a shadow, so baking this
/// shadow into the raster would show up as a faint, unwanted gradient at the
/// image edges in the final PDF/thermal output.
class _ReceiptPaper extends StatelessWidget {
  final double width;
  final Widget child;
  const _ReceiptPaper({required this.width, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      // Inner margin so the on-screen preview card reads like paper with a
      // print margin instead of text running edge-to-edge — cosmetic only,
      // this wrapper is never reused by the raster/PDF path (see the class
      // doc comment above), so it can't drift the actual printed margins
      // (those are [PrinterConfig.marginLeft]/[marginRight], see
      // printer_pdf_format.dart).
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(2),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withValues(alpha: 0.06),
              blurRadius: 16,
              offset: const Offset(0, 4)),
        ],
      ),
      child: child,
    );
  }
}
