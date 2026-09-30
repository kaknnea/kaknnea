import 'dart:convert';

import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';
import 'package:flutter/widgets.dart';

import '../../../../core/services/printing/print_typography.dart';
import '../../../../core/utils/print_perf.dart';
import 'printer_profile.dart';
import 'receipt_bitmap_renderer.dart';
import 'receipt_view_model.dart';

/// Ported from `frontend-flutter-pos/lib/features/pos/services/printing/
/// escpos_receipt_builder.dart` — COPY/ADAPT NEARLY EXACTLY, full file.
///
/// Builds the raw ESC/POS byte stream for a [ReceiptViewModel], ready to
/// hand to any [PrinterTransport].
///
/// Reliability strategy: thermal printer firmware support for Khmer is
/// inconsistent, so mixing native ESC/POS text commands with per-line font
/// switches is fragile. Instead: pure-Latin receipts print as fast native
/// ESC/POS text; any receipt containing Khmer prints as a single
/// rasterized bitmap of the whole receipt (rendered by
/// [ReceiptBitmapRenderer], which reuses Flutter's own text shaping) — one
/// simple, reliable rule instead of a hybrid per-glyph fallback.
class EscPosReceiptBuilder {
  const EscPosReceiptBuilder({
    this.bitmapRenderer = const ReceiptBitmapRenderer(),
  });

  final ReceiptBitmapRenderer bitmapRenderer;

  /// Builds the full print job. [context] is only used when the receipt
  /// needs bitmap rendering (see [ReceiptBitmapRenderer.render]).
  /// [scaleOffset] is the current value of `printFontScaleOffsetProvider`
  /// (see print_typography.dart) — applied precisely on the bitmap path (it
  /// reuses the same scaled [ReceiptTypography] the on-screen widget does)
  /// and approximated on the native-text path via [scaledPosTextSize],
  /// since ESC/POS firmware only offers 8 discrete size steps.
  Future<List<int>> build(
    BuildContext context,
    ReceiptViewModel receipt,
    PrinterPaperSize paperSize, {
    double scaleOffset = 0,
  }) async {
    return timePrintStage('escposBuildTotal', () async {
      final profile = await timePrintStage(
        'escposCapabilityLoad',
        () => CapabilityProfile.load(),
      );
      final generator = Generator(paperSize.escPosPaperSize, profile);
      var bytes = <int>[];
      bytes += generator.reset();

      if (receipt.containsKhmer || !_nativeTextIsAsciiSafe(receipt)) {
        final image = await timePrintStage(
          'escposBitmapRender',
          () => bitmapRenderer.render(
            context,
            receipt,
            paperSize,
            scaleOffset: scaleOffset,
          ),
        );
        bytes += timePrintStageSync(
          'escposImageRasterEncode',
          () => generator.imageRaster(image, align: PosAlign.center),
        );
      } else {
        bytes += timePrintStageSync(
          'escposLatinText',
          () => _buildLatinText(generator, receipt, paperSize, scaleOffset),
        );
      }

      // The auto-cutter blade sits a fixed mechanical distance below the
      // print head — paper fed less than that gap after the last printed row
      // hasn't cleared the cutter yet, so the cut lands on/through the
      // still-unexposed tail of the receipt instead of below it.
      // `generator.cut()` already adds 5 lines of its own; 4 more here (9
      // combined) gives normal cutter clearance. This was misdiagnosed a few
      // rounds deep as needing much more feed (verified insufficient up to
      // ~112mm of raw dot-based feed) — the real cause turned out to be
      // [PrinterTransport.drain] tearing the connection down before the
      // printer had mechanically finished the job at all, which no amount of
      // feed distance could fix since the feed/cut bytes themselves, being
      // last in the stream, were what was getting dropped. See drain's doc
      // comment. Keeping a modest feed here regardless, for genuine cutter
      // clearance now that the job reliably completes.
      bytes += generator.feed(4);
      bytes += generator.cut();
      return bytes;
    });
  }

  /// Whether the fast native ESC/POS text path can safely encode this
  /// receipt as native text commands.
  ///
  /// `esc_pos_utils_plus` encodes native text with an ASCII/Latin-1 codec
  /// (`Generator._encode` → `dart:convert`'s ascii), so any non-ASCII
  /// character in the byte stream throws an `ArgumentError` at encode time.
  /// The Cambodian Riel symbol `៛` (U+17DB) — the store's default currency,
  /// emitted whenever `currencyCode` is null/unknown via
  /// `formatAmount()`'s KHR fallback — is NOT ASCII, so a "pure-Latin"
  /// receipt priced in riel would crash the native path. The exchange-rate
  /// block (Total in riel) adds a hardcoded `៛` too. Route all of these to
  /// the bitmap path (Flutter text shaping → raster) instead, which handles
  /// any glyph — the same single-rule policy as Khmer content.
  bool _nativeTextIsAsciiSafe(ReceiptViewModel receipt) {
    if (receipt.containsKhmer) return false;
    // The Total-in-riel line always uses a literal `៛`, regardless of the
    // receipt's own currency code.
    if (receipt.showExchangeRate) return false;
    // The KHR→USD display block's rate line also has a literal `៛`.
    if (receipt.khrToUsdDisplay != null) return false;
    try {
      ascii.encode(receipt.fmt(receipt.total));
      return true;
    } on ArgumentError {
      return false;
    }
  }

  /// [paperSize]/[scaleOffset] pick the base [ReceiptFontSizes] this
  /// receipt's role sizes/weights are resolved from — see [build]'s doc
  /// comment on why this is only an approximation of the exact scaled size.
  List<int> _buildLatinText(
    Generator generator,
    ReceiptViewModel receipt,
    PrinterPaperSize paperSize,
    double scaleOffset,
  ) {
    var bytes = <int>[];
    final base = paperSize == PrinterPaperSize.mm58
        ? ReceiptFontSizes.mm58
        : ReceiptFontSizes.mm80;
    PosTextSize sizeFor(double roleSize) =>
        scaledPosTextSize(roleSize, scaleOffset, bodySize: base.body);

    void line(
      String text, {
      PosAlign align = PosAlign.left,
      PrintTextRole role = PrintTextRole.body,
      double? roleSize,
      bool reverse = false,
    }) {
      final size = sizeFor(roleSize ?? base.body);
      bytes += generator.text(
        text,
        styles: PosStyles(
          align: align,
          bold: role.isBold,
          reverse: reverse,
          height: size,
          width: size,
        ),
      );
    }

    void row(
      String left,
      String right, {
      PrintTextRole role = PrintTextRole.body,
      double? roleSize,
    }) {
      final size = sizeFor(roleSize ?? base.body);
      bytes += generator.row([
        PosColumn(
          text: left,
          width: 8,
          styles: PosStyles(
            bold: role.isBold,
            align: PosAlign.left,
            height: size,
            width: size,
          ),
        ),
        PosColumn(
          text: right,
          width: 4,
          styles: PosStyles(
            bold: role.isBold,
            align: PosAlign.right,
            height: size,
            width: size,
          ),
        ),
      ]);
    }

    final labels = receipt.labels;

    if (receipt.isBill) {
      line(
        labels.billHeaderTitle,
        align: PosAlign.center,
        roleSize: base.subHeader,
      );
    }
    line(
      receipt.businessName,
      align: PosAlign.center,
      role: PrintTextRole.brand,
      roleSize: base.header,
    );
    if (receipt.address != null && receipt.address!.isNotEmpty) {
      line(
        receipt.address!,
        align: PosAlign.center,
        role: PrintTextRole.address,
        roleSize: base.subHeader,
      );
    }
    if (receipt.phone != null && receipt.phone!.isNotEmpty) {
      line(
        labels.telFormat(receipt.phone!),
        align: PosAlign.center,
        role: PrintTextRole.address,
        roleSize: base.subHeader,
      );
    }
    bytes += generator.hr();
    if (receipt.isBill && receipt.tableNumber != null) {
      line(
        receipt.tableNumber!.toUpperCase(),
        align: PosAlign.center,
        roleSize: base.subHeader,
      );
      if (receipt.isDineIn) {
        line(
          (receipt.orderModeLabel ?? labels.dineIn).toUpperCase(),
          align: PosAlign.center,
        );
      }
      bytes += generator.hr(ch: '-');
    }
    row(receipt.invoiceNumber, receipt.date, role: PrintTextRole.invoiceNumber);
    if (receipt.time.isNotEmpty) line(receipt.time, role: PrintTextRole.date);
    if (receipt.cashierName != null) {
      line(receipt.cashierName!, role: PrintTextRole.cashier);
    }
    if (receipt.customerName != null) {
      line(receipt.customerName!, role: PrintTextRole.cashier);
    }
    if (receipt.tableNumber != null) {
      line(receipt.tableNumber!, role: PrintTextRole.cashier);
    }
    // Order type on every document — pre-payment bill, paid receipt and
    // reprint alike — so the same sale reads the same way wherever it's
    // looked at. Omitted entirely when the sale carries no order type (see
    // [ReceiptViewModel.orderMode]).
    if (receipt.orderModeLabel != null) {
      row(
        labels.orderType,
        receipt.orderModeLabel!,
        role: PrintTextRole.cashier,
      );
    }
    bytes += generator.hr();

    // One ESC/POS `line`/`row` per item, shared by the flat list below and
    // every [ReceiptTicketGroup]'s own lines.
    void printLine(ReceiptLineViewModel l) {
      line(l.name, role: PrintTextRole.itemName);
      row(
        '  ${l.qty.toStringAsFixed(0)} x ${receipt.fmt(l.unitPrice)}',
        receipt.fmt(l.lineTotal),
        role: PrintTextRole.itemName,
      );
      if (l.modifierSummary != null) {
        line('  ${l.modifierSummary}', role: PrintTextRole.body);
      }
      if (l.note != null) line('  ${l.note}', role: PrintTextRole.body);
    }

    // One block per [ReceiptTicketGroup] — a reverse-video (white-on-black)
    // ticket-number tag, its lines, then its own Subtotal/Discount/Total,
    // dashed rule between tickets. See `ReceiptContent._buildTicketGroups`
    // (on-screen widget) for the matching layout this mirrors. `reverse:
    // true` is the actual thermal-printer equivalent of a black-fill tag — a
    // real inverted print, not a simulated grey box — so it stays pure
    // black-and-white ink.
    void printTicketGroups(List<ReceiptTicketGroup> groups) {
      for (var i = 0; i < groups.length; i++) {
        final group = groups[i];
        line(
          ' ${group.ticketNumber ?? '${labels.ticket} ${i + 1}'} ',
          reverse: true,
        );
        for (final l in group.lines) {
          printLine(l);
        }
        row(
          labels.subtotal,
          receipt.fmt(group.subtotal),
          role: PrintTextRole.summaryLabelValue,
          roleSize: base.totals,
        );
        if (group.discountAmount > 0) {
          row(
            labels.discount,
            '-${receipt.fmt(group.discountAmount)}',
            roleSize: base.totals,
          );
        }
        row(
          labels.total,
          receipt.fmt(group.total),
          role: PrintTextRole.summaryLabelValue,
          roleSize: base.totals,
        );
        if (i < groups.length - 1) bytes += generator.hr(ch: '-');
      }
    }

    if (receipt.tableGroups != null) {
      for (final table in receipt.tableGroups!) {
        if (table != receipt.tableGroups!.first) bytes += generator.hr();
        line(
          '${labels.table.toUpperCase()}  ${table.tableNumber ?? ''}'.trim(),
        );
        printTicketGroups(table.tickets);
      }
    } else if (receipt.ticketGroups != null) {
      printTicketGroups(receipt.ticketGroups!);
    } else {
      for (final l in receipt.lines) {
        printLine(l);
      }
    }
    bytes += generator.hr(ch: '-');

    row(
      labels.subtotal,
      receipt.fmt(receipt.subtotal),
      role: PrintTextRole.summaryLabelValue,
      roleSize: base.totals,
    );
    // Iterate the shared adjustments list (discount/delivery/other/tax) —
    // checking discountAmount/taxAmount directly would silently drop a
    // delivery or other/service charge from thermal output, unlike the
    // PDF/on-screen preview.
    for (final adj in receipt.adjustments) {
      row(
        adj.type.labelFrom(labels),
        receipt.fmtAdjustment(adj),
        roleSize: base.totals,
      );
    }
    bytes += generator.hr();
    row(
      labels.total.toUpperCase(),
      receipt.fmt(receipt.total),
      role: PrintTextRole.summaryLabelValue,
      roleSize: base.totals,
    );

    if (receipt.showExchangeRate) {
      row(
        labels.exchangeRate,
        labels.exchangeRateValueFormat(
          ReceiptViewModel.khrGroup(receipt.exchangeRateKhr!),
        ),
        roleSize: base.totals,
      );
      row(
        labels.totalRiel,
        '${ReceiptViewModel.khrGroup(receipt.khrTotal)} ៛',
        roleSize: base.totals,
      );
    }
    if (receipt.isBill) {
      bytes += generator.hr(ch: '-');
      line(labels.paymentStatus, align: PosAlign.center, roleSize: base.totals);
      line(labels.unpaid, align: PosAlign.center, roleSize: base.totals);
      line(labels.billDisclaimer, align: PosAlign.center);
      line(
        labels.billCashierNotice,
        align: PosAlign.center,
        roleSize: base.totals,
      );
    } else {
      if (receipt.paidAmount > 0) {
        row(
          labels.paid,
          receipt.fmt(receipt.paidAmount),
          roleSize: base.totals,
        );
      }
      if (receipt.changeAmount > 0) {
        // Cash Received (= paidAmount + changeAmount) makes Change legible
        // — Paid alone is the amount APPLIED to the sale (never more than
        // the total), so Change would otherwise look like it appeared from
        // nowhere.
        row(
          labels.cashReceived,
          receipt.fmt(receipt.paidAmount + receipt.changeAmount),
          roleSize: base.totals,
        );
        row(
          labels.change,
          receipt.fmt(receipt.changeAmount),
          roleSize: base.totals,
        );
      }
      if (receipt.paymentMethodLabel != null) {
        row(
          labels.paymentMethod,
          receipt.paymentMethodLabel!,
          roleSize: base.totals,
        );
      }
    }
    // Credit ("pay later") sale — status, due date and what's still owed.
    // Never printed for a sale that was never a credit sale.
    if (receipt.creditStatus != null) {
      bytes += generator.hr(ch: '-');
      row(
        labels.creditStatus,
        receipt.creditStatusDisplay ?? receipt.creditStatus!,
      );
      if (receipt.creditDueAt != null) {
        row(labels.dueDate, receipt.creditDueAt!);
      }
      if (receipt.remainingBalance != null && receipt.remainingBalance! > 0) {
        row(labels.remaining, receipt.fmt(receipt.remainingBalance!));
      }
    }
    // KHR bill → informational USD equivalent, from the live rate saved in
    // Settings — see ReceiptViewModel.khrToUsdDisplay.
    if (receipt.khrToUsdDisplay != null) {
      bytes += generator.hr(ch: '-');
      line(labels.exchangeRate, align: PosAlign.center, roleSize: base.totals);
      line(
        receipt.khrToUsdDisplay!.rateLine,
        align: PosAlign.center,
        roleSize: base.totals,
      );
      line(
        receipt.khrToUsdDisplay!.totalLine,
        align: PosAlign.center,
        roleSize: base.totals,
      );
    }
    // Customer loyalty — printed only once there's something to show (see
    // ReceiptViewModel.hasLoyaltyActivity), so a walk-in/no-customer sale's
    // receipt is completely unaffected by this feature. Ported from
    // frontend-flutter-pos's EscPosReceiptBuilder of the same shape.
    if (receipt.hasLoyaltyActivity) {
      bytes += generator.hr(ch: '-');
      if (receipt.redeemedRewardName != null && receipt.pointsRedeemed > 0) {
        row(
          labels.rewardRedeemed,
          '${receipt.redeemedRewardName} (-${receipt.pointsRedeemed})',
          roleSize: base.totals,
        );
      }
      if (receipt.pointsEarned > 0) {
        row(
          labels.pointsEarned,
          '+${receipt.pointsEarned}',
          roleSize: base.totals,
        );
      }
      row(
        labels.updatedBalance,
        '${receipt.customerLoyaltyPoints}',
        roleSize: base.totals,
      );
    }
    bytes += generator.hr();
    line(
      receipt.footer,
      align: PosAlign.center,
      role: PrintTextRole.footer,
      roleSize: base.footer,
    );
    // Settings → Company Profile's "Website" field — same source as the
    // PDF/preview footer (ReceiptViewModel.website); never printed at all
    // when unset, never a hardcoded placeholder.
    if (receipt.website != null && receipt.website!.isNotEmpty) {
      line(
        receipt.website!,
        align: PosAlign.center,
        role: PrintTextRole.footer,
        roleSize: base.footer,
      );
    }
    return bytes;
  }
}
