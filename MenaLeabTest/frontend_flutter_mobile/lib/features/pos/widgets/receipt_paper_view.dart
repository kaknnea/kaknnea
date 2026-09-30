import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../../core/services/printing/print_typography.dart';
import '../../../core/utils/khmer_text.dart';
import '../../../core/utils/print_khmer_boost.dart';
import '../services/printing/receipt_labels.dart';
import '../services/printing/receipt_layout_spec.dart';
import '../services/printing/receipt_view_model.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/widgets/
/// receipt_paper_view.dart` — COPY/ADAPT NEARLY EXACTLY, full file,
/// byte-for-byte on every font-size constant. This is a fixed print spec,
/// not app UI typography — Day 3's Khmer UI text-scaling
/// (`khmer_text_scaler.dart`) must NEVER be applied here, in either
/// direction, regardless of which language is selected in the app. `_Text`
/// below reads no `Theme`/`MediaQuery.textScaler` at all, by design.
///
/// [kReceiptContentWidth] is the logical width [ReceiptContent] is
/// designed/measured at — Day 14/15's Khmer bitmap/PDF rasterizer (not
/// built yet) will need to mount [ReceiptContent] at this exact same width
/// once it exists, so the printed Khmer raster never structurally drifts
/// from what this screen already previewed. `ReceiptsScreen`'s detail pane
/// deliberately renders at its own wider `380` — a second, independent
/// on-screen surface; only the *rasterization* width needs this single
/// source of truth.
const double kReceiptContentWidth = 300;

/// The single on-screen rendering of a [ReceiptViewModel] — used by both
/// `ReceiptPreviewScreen` and `ReceiptsScreen`'s detail pane, so a receipt
/// looks identical no matter where it's opened from. Screen-specific chrome
/// (app bar, action buttons, refund menu, ...) stays in the caller; this
/// widget only renders the receipt paper itself.
class ReceiptPaperView extends StatelessWidget {
  final ReceiptViewModel receipt;
  final double width;

  /// Forwarded to [ReceiptContent] — see its doc comment. Callers that
  /// want the live font-scale control to affect this preview pass
  /// `paperSize.receiptTypography(ref.watch(printFontScaleOffsetProvider))`.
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
      debugPrint('[ReceiptLayout] mode=preview logicalWidth=$width');
    }
    return _ReceiptPaper(
      width: width,
      child: ReceiptContent(receipt: receipt, typography: typography),
    );
  }
}

/// The receipt body itself — header, metadata, items, totals, payment,
/// exchange rate, footer — with no surrounding "paper card" chrome. This is
/// the actual visual source of truth for what a receipt looks like; Day
/// 14/15's rasterizer will mount this exact widget too, once it exists, so
/// the printed Khmer receipt can't structurally drift from what the
/// cashier previewed on screen.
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
  /// widget is otherwise deliberately paper-size-agnostic); callers that
  /// know the target paper size / current [printFontScaleOffsetProvider]
  /// value pass `paperSize.receiptTypography(scaleOffset)` explicitly.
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
  /// colors unchanged. Same reasoning/pattern as [_dashed]/[_solid]'s
  /// existing `forPrint` handling below. Same as frontend-flutter-pos.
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
            child: _Text(
              labels.billHeaderTitle,
              t.businessInfo,
              bold: PrintTextRole.body.isBold,
              color: _amberForContext,
              letterSpacing: 2.0,
            ),
          ),
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  HEADER
        // ═══════════════════════════════════════════
        if (!receipt.isBill) const _Spacer(20),
        Center(
          child: _Text(
            receipt.businessName,
            t.businessTitle,
            bold: PrintTextRole.brand.isBold,
            letterSpacing: 4.0,
          ),
        ),
        const _Spacer(6),
        if (receipt.address != null && receipt.address!.isNotEmpty)
          Center(
            child: _Text(
              receipt.address!,
              t.businessInfo,
              bold: PrintTextRole.address.isBold,
            ),
          ),
        if (receipt.phone != null && receipt.phone!.isNotEmpty)
          Center(
            child: _Text(
              labels.telFormat(receipt.phone!),
              t.businessInfo,
              bold: PrintTextRole.address.isBold,
            ),
          ),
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
        _info(
          receipt.isBill ? labels.ticket : labels.invoiceNumber,
          receipt.invoiceNumber,
          t,
          role: PrintTextRole.invoiceNumber,
        ),
        _info(labels.date, receipt.date, t, role: PrintTextRole.date),
        _info(labels.time, receipt.time, t, role: PrintTextRole.date),
        if (receipt.cashierName != null)
          _info(
            labels.cashier,
            receipt.cashierName!,
            t,
            role: PrintTextRole.cashier,
          ),
        if (receipt.customerName != null)
          _info(
            labels.customer,
            receipt.customerName!,
            t,
            role: PrintTextRole.cashier,
          ),
        if (receipt.tableNumber != null)
          _info(
            labels.table,
            receipt.tableNumber!,
            t,
            role: PrintTextRole.cashier,
          ),
        // Order type on every document — the pre-payment bill, the paid
        // receipt, and a reprint from the receipts history — so the same
        // sale reads the same way wherever it's looked at. Omitted entirely
        // when the sale carries no order type (see
        // [ReceiptViewModel.orderMode]).
        if (receipt.orderModeLabel != null)
          _info(
            labels.orderType,
            receipt.orderModeLabel!,
            t,
            role: PrintTextRole.cashier,
          ),
        const _Spacer(5),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  ITEMS HEADER
        // ═══════════════════════════════════════════
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            _Text(
              labels.item,
              t.tableHeader,
              bold: PrintTextRole.tableColumnHeader.isBold,
            ),
            const Spacer(),
            _Text(
              labels.qty,
              t.tableHeader,
              bold: PrintTextRole.tableColumnHeader.isBold,
              width: 32,
              align: TextAlign.right,
            ),
            _Text(
              labels.total,
              t.tableHeader,
              bold: PrintTextRole.tableColumnHeader.isBold,
              width: 60,
              align: TextAlign.right,
            ),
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
              child: _Text(
                labels.emptyCart,
                t.itemName,
                bold: PrintTextRole.itemName.isBold,
              ),
            ),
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
                ),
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
                _Text(
                  labels.orderRoundFormat(group.roundNumber),
                  t.itemName,
                  bold: PrintTextRole.body.isBold,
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
                _total(
                  labels.subtotal,
                  receipt.fmt(group.subtotal),
                  t,
                  role: PrintTextRole.summaryLabelValue,
                ),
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
        _total(
          labels.subtotal,
          receipt.fmt(receipt.subtotal),
          t,
          role: PrintTextRole.summaryLabelValue,
        ),
        for (final adj in receipt.adjustments) ...[
          const _Spacer(3),
          _total(
            adj.type.labelFrom(labels),
            receipt.fmtAdjustment(adj),
            t,
            role: PrintTextRole.body,
          ),
        ],
        const _Spacer(3),
        _total(
          labels.total,
          receipt.fmt(receipt.total),
          t,
          role: PrintTextRole.summaryLabelValue,
          large: true,
        ),
        const _Spacer(7),
        _dashed,
        const _Spacer(5),

        // ═══════════════════════════════════════════
        //  PAYMENT  (or UNPAID status, for a pre-payment bill)
        // ═══════════════════════════════════════════
        if (receipt.isBill) ...[
          Center(
            child: _Text(
              labels.paymentStatus,
              t.summaryLabel,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              labels.unpaid,
              t.totalValue,
              bold: PrintTextRole.body.isBold,
              color: _amberForContext,
            ),
          ),
          const _Spacer(8),
          Center(
            child: _Text(
              labels.billDisclaimer,
              t.itemNote,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              labels.billCashierNotice,
              t.summaryLabel,
              bold: PrintTextRole.body.isBold,
              color: _amberForContext,
            ),
          ),
          const _Spacer(5),
          _dashed,
          const _Spacer(5),
        ] else ...[
          _total(
            labels.paid,
            receipt.fmt(receipt.paidAmount),
            t,
            role: PrintTextRole.body,
          ),
          const _Spacer(3),
          // Cash Received/Change only make sense together — showing Change
          // alone next to a Paid amount that already equals the Total reads
          // as if change appeared from nowhere. Cash Received (= paidAmount
          // + changeAmount) makes the arithmetic legible: Cash Received -
          // Change = Paid.
          if (receipt.changeAmount > 0) ...[
            _total(
              labels.cashReceived,
              receipt.fmt(receipt.paidAmount + receipt.changeAmount),
              t,
              role: PrintTextRole.body,
            ),
            const _Spacer(3),
            _total(
              labels.change,
              receipt.fmt(receipt.changeAmount),
              t,
              role: PrintTextRole.body,
              color: _greenForContext,
            ),
            const _Spacer(5),
            _dashed,
            const _Spacer(5),
          ],
        ],

        // ═══════════════════════════════════════════
        //  EXCHANGE RATE
        // ═══════════════════════════════════════════
        if (receipt.showExchangeRate) ...[
          Center(
            child: _Text(
              '─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─',
              t.metadataLabel,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(8),
          Center(
            child: _Text(
              labels.exchangeRate,
              t.metadataLabel,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              labels.exchangeRateValueFormat(
                ReceiptViewModel.khrGroup(receipt.exchangeRateKhr!),
              ),
              t.summaryValue,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              '${labels.totalRiel}:  ${ReceiptViewModel.khrGroup(receipt.khrTotal)} ៛',
              t.summaryValue,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(10),
          _solid,
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  KHR → USD (informational, from the rate saved in Settings)
        // ═══════════════════════════════════════════
        if (receipt.khrToUsdDisplay != null) ...[
          _dashed,
          const _Spacer(8),
          Center(
            child: _Text(
              labels.exchangeRate,
              t.metadataLabel,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              receipt.khrToUsdDisplay!.rateLine,
              t.summaryValue,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(4),
          Center(
            child: _Text(
              receipt.khrToUsdDisplay!.totalLine,
              t.summaryValue,
              bold: PrintTextRole.body.isBold,
            ),
          ),
          const _Spacer(10),
          _solid,
          const _Spacer(10),
        ],

        // ═══════════════════════════════════════════
        //  FOOTER
        // ═══════════════════════════════════════════
        const _Spacer(12),
        Center(
          child: _Text(
            receipt.footer,
            t.footer,
            bold: PrintTextRole.footer.isBold,
          ),
        ),
        if (receipt.website != null && receipt.website!.isNotEmpty) ...[
          const _Spacer(4),
          Center(
            child: _Text(
              receipt.website!,
              t.footerSmall,
              bold: PrintTextRole.footer.isBold,
            ),
          ),
        ],
        const _Spacer(2),
        Center(
          child: _Text(
            labels.poweredBy,
            t.footerSmall,
            bold: PrintTextRole.footer.isBold,
          ),
        ),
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

  /// One block per [ReceiptTicketGroup] — a bold ticket-number tag, its own
  /// lines, then its own Subtotal/Discount/Total, with a dashed rule between
  /// tickets. See [ReceiptViewModel.ticketGroups]/
  /// [ReceiptViewModel.tableGroups]. The tag is solid black under [forPrint]
  /// (a real thermal print has no grey), a dark grey block on screen.
  List<Widget> _buildTicketGroups(
    List<ReceiptTicketGroup> groups,
    ReceiptLabels labels,
    ReceiptViewModel receipt,
    ReceiptTypography t,
  ) {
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
              group.ticketNumber ?? '${labels.ticket} ${i + 1}',
              t.itemName,
              bold: true,
              color: Colors.white,
            ),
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
          _total(
            labels.subtotal,
            receipt.fmt(group.subtotal),
            t,
            role: PrintTextRole.summaryLabelValue,
          ),
          if (group.discountAmount > 0)
            _total(
              labels.discount,
              '-${receipt.fmt(group.discountAmount)}',
              t,
              role: PrintTextRole.body,
            ),
          _total(
            labels.total,
            receipt.fmt(group.total),
            t,
            role: PrintTextRole.summaryLabelValue,
          ),
          if (!isLast) ...[const _Spacer(5), _dashed, const _Spacer(5)],
        ],
      );
    });
  }

  Widget _buildRow(
    ReceiptLineViewModel line,
    ReceiptViewModel receipt,
    ReceiptTypography t,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: _Text(
                line.name,
                t.itemName,
                bold: PrintTextRole.itemName.isBold,
              ),
            ),
            _Text(
              line.qty.toStringAsFixed(0),
              t.itemQty,
              bold: PrintTextRole.itemName.isBold,
              width: 32,
              align: TextAlign.right,
            ),
            _Text(
              receipt.fmt(line.lineTotal),
              t.itemPrice,
              width: 60,
              align: TextAlign.right,
              bold: PrintTextRole.itemName.isBold,
            ),
          ],
        ),
        if (line.modifierAmount != 0)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(
              'Base: ${receipt.fmt(line.basePrice)} + Modifiers: ${receipt.fmt(line.modifierAmount)}',
              t.itemNote,
              bold: PrintTextRole.body.isBold,
            ),
          ),
        if (line.modifierSummary != null && line.modifierSummary!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(
              line.modifierSummary!,
              t.itemNote,
              bold: PrintTextRole.body.isBold,
            ),
          ),
        if (line.note != null && line.note!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(
              line.note!,
              t.itemNote,
              bold: PrintTextRole.body.isBold,
            ),
          ),
      ],
    );
  }

  /// Bordered "TABLE T05 / DINE IN" block for a pre-payment bill — bigger
  /// and more prominent than the plain [_info] row every receipt already
  /// has for the table, so the cashier can spot which table an order
  /// belongs to at a glance.
  Widget _billTableBanner(
    ReceiptViewModel receipt,
    ReceiptLabels labels,
    ReceiptTypography t,
  ) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        border: Border.all(color: forPrint ? Colors.black : Colors.grey[300]!),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Column(
        children: [
          _Text(
            receipt.tableNumber!.toUpperCase(),
            t.businessInfo,
            bold: PrintTextRole.body.isBold,
            align: TextAlign.center,
            letterSpacing: 1.0,
          ),
          if (receipt.isDineIn) ...[
            const _Spacer(2),
            _Text(
              (receipt.orderModeLabel ?? labels.dineIn).toUpperCase(),
              t.metadataLabel,
              bold: PrintTextRole.body.isBold,
              align: TextAlign.center,
              letterSpacing: 1.0,
            ),
          ],
        ],
      ),
    );
  }

  Widget _info(
    String label,
    String value,
    ReceiptTypography t, {
    PrintTextRole role = PrintTextRole.body,
  }) {
    // Expanded label so a long localized label shrinks/ellipsizes instead
    // of pushing the value off the right edge — needed now that the base
    // font sizes are large enough for ordinary label/value pairs to
    // overflow a fixed-width receipt (never an issue at the old, much
    // smaller sizes). Matches frontend-flutter-pos's `_info`.
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(child: _Text(label, t.metadataLabel, bold: role.isBold)),
          const SizedBox(width: 6),
          _Text(value, t.metadataValue, bold: role.isBold),
        ],
      ),
    );
  }

  Widget _total(
    String label,
    String value,
    ReceiptTypography t, {
    PrintTextRole role = PrintTextRole.body,
    bool large = false,
    Color? color,
  }) {
    // [role] decides weight per the spec's Bold/Normal table; [large] bumps
    // only the grand-Total row a couple of px above the rest of this block
    // (every other row here already shares [ReceiptTypography.summaryValue]
    // == [ReceiptTypography.totalValue], since both collapse onto the same
    // "Totals" base size).
    final effectiveSize = large ? t.totalValue + 2 : t.summaryValue;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(child: _Text(label, effectiveSize, bold: role.isBold)),
          const SizedBox(width: 6),
          _Text(value, effectiveSize, bold: role.isBold, color: color),
        ],
      ),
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
          child: Container(color: forPrint ? Colors.black : Colors.grey[300]),
        ),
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
  const _Text(
    this.data,
    this.size, {
    this.bold = false,
    this.color,
    this.width,
    this.align = TextAlign.left,
    this.letterSpacing = 0.0,
  });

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
        fontSize: khmerBoostedFontSize(context, data, size),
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
/// reused by Day 14/15's rasterizer once it exists: a printed receipt has
/// no "card" sitting on a page background to cast a shadow.
class _ReceiptPaper extends StatelessWidget {
  final double width;
  final Widget child;
  const _ReceiptPaper({required this.width, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(2),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 16,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: child,
    );
  }
}
