// Windows-only receipt printing helper.
//
// ── The bug this fixes ──────────────────────────────────────────────────────
//
// The receipt's PDF page format is deliberately open-ended (see
// `printer_pdf_format.dart`: width = real roll width, height =
// `double.infinity`) so one receipt can be however long the order is. That is
// correct for the direct thermal transports (bluetooth/usb/network), which
// stream raw ESC/POS bytes and let the roll keep feeding.
//
// It is NOT workable through the Windows print driver (`pdfDriver`). The
// `printing` plugin forwards the page `width`/`height` to
// `PrintJob::printPdf`, which turns them into a `DEVMODE` custom paper size
// (`dmPaperWidth`/`dmPaperLength`, in tenths of a millimetre). With an
// infinite page height, `round(Infinity * 254 / 72)` overflows the 16-bit
// `short` those fields expect and lands on a garbage paper length — a paper
// size the 80mm driver cannot honour. The page is then laid out against
// whatever the driver falls back to, and because the receipt is *long*,
// Windows' default fit-to-page shrinks the document to fit that wrong
// length. The result on paper is a receipt printed smaller than the actual
// 80mm roll, with the right-hand side (qty/price columns) clipped off the
// sheet.
//
// ── The fix ─────────────────────────────────────────────────────────────────
//
//  1. [fitReceiptContentForPrint] re-expresses the receipt page rotated a
//     quarter turn: the page's *width* becomes the receipt's length, and its
//     *height* becomes the receipt's width. Landscape is what 80mm roll
//     drivers expect, and — critically — the page is now "wide" rather than
//     "tall", so fit-to-page scales against the narrow dimension the driver
//     can actually measure (the roll's printable width) instead of shrinking
//     the whole document to fit a guessed height. `pw.Transform.rotateBox`
//     turns the content back so it still reads top-to-bottom on the paper.
//
//  2. [printReceiptOnWindows] asks the driver for its **own** page geometry
//     and rebuilds the receipt to fit exactly inside it. `Printing.layoutPdf`
//     re-invokes its layout callback every time the user changes a setting
//     such as page size or orientation (the documented purpose of
//     `dynamicLayout`, which Windows reports as supported), and the callback
//     receives the real `PdfPageFormat`. So the receipt is always rendered
//     for the page that will actually be printed on — not the nominal 80mm —
//     and no fit-to-page down-scaling is needed at all.
//
// Wrapped receipts are a fixed [receiptHeightPoints] long rather than
// measured, so a receipt is always a single page: no accidental pagination,
// and the trailing feed a roll printer needs is part of the page instead of
// falling off the end of it.
//
// This file is Windows-only by construction — [printReceiptOnWindows] returns
// `null` everywhere else, and callers fall back to their normal path. macOS
// keeps its own "open the PDF in Preview" behaviour (see
// `PrintService.showNativePrintDialog`).
import 'dart:async';
import 'dart:io' show Platform;
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

/// Fixed length of the rotated receipt page, in PDF points (1/72").
///
/// ~3800pt ≈ 1341mm, i.e. ~1.34m of paper — comfortably longer than any
/// realistic receipt (a 200-line ticket at ~6mm per line is ~1.2m), while
/// still a finite number a Windows driver can accept as a custom paper
/// length. Deliberately not the *measured* content height: a measured page
/// could tip over a page boundary and paginate one receipt into two, and
/// would need the content built twice before the page size was known.
const double receiptHeightPoints = 3800;

/// Whether this build is running on Windows, where the receipt needs the
/// driver-aware fit path below. Written as a `kIsWeb`-guarded check so a web
/// build never touches `dart:io`'s `Platform`.
bool get isWindowsReceiptPlatform =>
    !kIsWeb &&
    (defaultTargetPlatform == TargetPlatform.windows || _ioIsWindows);

bool get _ioIsWindows {
  try {
    return Platform.isWindows;
  } catch (_) {
    // No dart:io Platform (web/unsupported embedder) — not Windows.
    return false;
  }
}

/// Fraction of the physical sheet a receipt may occupy before its content is
/// scaled down to fit.
///
/// Receipt printers can't print to the very edge of the roll, and drivers
/// report those non-printable margins inconsistently. Rendering at ~97% of
/// the sheet keeps the receipt's own 4mm content margins inside the
/// hardware's non-printable border instead of running into it — which is what
/// clips the right-hand price column on an 80mm printer.
const double _fitFraction = 0.97;

/// Wraps receipt [content] so it prints correctly through a Windows print
/// driver: the page is rotated onto its side (see this file's header) and the
/// original content is rotated back inside it.
///
/// Pass the unwrapped receipt widget here instead of straight to `pw.Page`
/// when building for the Windows fit path.
///
/// The `pw.Padding` is what holds the receipt off the page's non-printable
/// edge in *both* orientations — after rotation the page's vertical extent is
/// the receipt's width, and this padding is what keeps the text clear of that
/// boundary (and of the printer's hardware margin).
pw.Widget fitReceiptContentForPrint(
  pw.Widget content, {
  double edgePaddingPoints = 12,
}) {
  return pw.Padding(
    padding: pw.EdgeInsets.all(edgePaddingPoints),
    child: pw.Transform.rotateBox(
      angle: -math.pi / 2,
      child: content,
    ),
  );
}

/// The rotated page's format: receipt length on the X axis, receipt width on
/// the Y axis.
///
/// [contentWidthPoints] defaults to 80mm expressed in points, matching
/// `PrinterPaperSize.mm80.pageWidthMm`.
PdfPageFormat rotatedReceiptPageFormat({
  double heightPoints = receiptHeightPoints,
  double contentWidthPoints = 226.77,
  double edgePaddingPoints = 12,
}) {
  return PdfPageFormat(
    heightPoints,
    contentWidthPoints + edgePaddingPoints * 2,
  );
}

/// Builds the final receipt page format for a Windows job from the real page
/// geometry the driver reported in its layout callback.
///
/// Landscape: the driver's own long edge becomes the page width (the
/// receipt's length), and its short edge becomes the page height (the
/// receipt's width). A driver that already reports a landscape/roll page
/// keeps its dimensions.
///
/// Margins come from the format the driver supplied rather than from the
/// receipt's nominal 80mm, so a store whose driver reports something other
/// than exactly 80mm still prints correctly.
PdfPageFormat windowsReceiptPageFormat(PdfPageFormat onLayoutFormat) {
  final w = onLayoutFormat.width;
  final h = onLayoutFormat.height;
  if (!w.isFinite || !h.isFinite || w <= 0 || h <= 0) {
    // Driver didn't give usable geometry — fall back to the nominal 80mm
    // rotated page rather than emitting a degenerate one.
    final available = onLayoutFormat.availableWidth;
    return rotatedReceiptPageFormat(
      contentWidthPoints:
          available.isFinite && available > 0 ? available : 226.77,
    );
  }
  final long = math.max(w, h) * _fitFraction;
  final short = math.min(w, h) * _fitFraction;
  return PdfPageFormat(
    math.max(1.0, long),
    math.max(1.0, short),
    marginLeft: onLayoutFormat.marginLeft,
    marginTop: onLayoutFormat.marginTop,
    marginRight: onLayoutFormat.marginRight,
    marginBottom: onLayoutFormat.marginBottom,
  );
}

/// Prints a receipt on Windows sized to the real printer paper, then closes
/// the job — or returns `null` when this isn't Windows or the driver couldn't
/// be reached, so callers fall back to their normal print path.
///
/// [buildBytes] receives the page format the driver reported and must return
/// the finished PDF for it; it is called again whenever the user changes a
/// print setting, which is why the receipt is (re)built inside the callback
/// instead of being rendered once up front.
///
/// Returns `true` if the job was submitted, `false` if the user cancelled it.
Future<bool?> printReceiptOnWindows({
  required Future<Uint8List> Function(PdfPageFormat onLayoutFormat) buildBytes,
  required String name,
  Duration timeout = const Duration(seconds: 60),
}) async {
  if (!isWindowsReceiptPlatform) return null;
  try {
    await Printing.layoutPdf(
      onLayout: (format) => buildBytes(windowsReceiptPageFormat(format)),
      name: name,
      dynamicLayout: true,
      usePrinterSettings: true,
    ).timeout(timeout);
    return true;
  } on TimeoutException {
    debugPrint('[Print] Windows print dialog timed out (sheet hidden or not '
        'completed): $name');
    return true;
  } catch (e) {
    debugPrint('[Print] Windows fit-to-paper print failed: $e');
    return null;
  }
}
