import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import 'package:esc_pos_utils_plus/esc_pos_utils_plus.dart';

import '../../../core/config/currency_utils.dart';
import '../../../core/providers/currency_provider.dart';
import '../../../core/providers/khr_usd_exchange_rate_provider.dart';
import '../../../core/providers/language_provider.dart';
import '../../../core/services/api_service.dart';
import '../../../core/services/printing/print_typography.dart';
import '../../../core/utils/khmer_text.dart';
import '../../../core/utils/print_perf.dart';
import '../../../l10n/generated/app_localizations.dart';
import '../models/receipt_models.dart';
import '../screens/payment_screen.dart' show PaymentMethodX;
import 'printing/khmer_pdf_font.dart';
import 'printing/printer_pdf_format.dart';
import 'printing/printer_profile.dart';
import 'printing/receipt_bitmap_renderer.dart';
import 'printing/receipt_labels.dart';
import 'printing/receipt_layout_spec.dart';
import 'printing/receipt_view_model.dart';
import 'printing/thermal_printer_service.dart';
import 'printing/ticket_line_widgets.dart';

// Printer output must be pure black — light greys (0xFF999999 / 0xFF666666)
// print faint-to-invisible on real thermal/driver printers, even though
// they read fine as a screen hierarchy. Matches the equivalent flattening
// in receipt_paper_view.dart's `_grey`/`_greyDark`. `_green`/`_amber` used
// to be actual colors here (0xFF4CAF50 / 0xFFE08900, mirroring
// receipt_paper_view.dart's on-screen "Change"/"UNPAID" colors) — printer
// output must never carry any non-black color, so both are pure black here
// unconditionally (this native-`pw.Text` PDF path has no "preview" use to
// preserve color for, unlike receipt_paper_view.dart's widget tree, which
// keeps its on-screen amber/green and only forces black when
// `forPrint`/rasterized for print — see that file's `_amberForContext`/
// `_greenForContext`).
const _grey = PdfColors.black;
const _greyDark = PdfColors.black;
const _green = PdfColors.black;
const _amber = PdfColors.black;

/// Bold-vs-normal weight for a given [PrintTextRole], per the shared role
/// table in `print_typography.dart` — the single source of truth every
/// receipt PDF text call in this file resolves its `fontWeight` from.
pw.FontWeight _weightFor(PrintTextRole role) =>
    role.isBold ? pw.FontWeight.bold : pw.FontWeight.normal;

/// Ported from `frontend-flutter-pos/lib/features/pos/services/
/// print_service.dart` — PARTIAL PORT. `printReceipt`/`buildReceiptPdf`/
/// `_pageContent`/`_khmerImagePageContent`/`_receiptPageContent` and all
/// its private row-building helpers are COPY/ADAPT NEARLY EXACTLY —
/// confirmed (like source) zero platform-conditional code needed anywhere
/// in this pipeline, PDF or Khmer-bitmap-embedded PDF alike.
///
/// `buildReceiptsPdf` (one combined PDF for "Print All") was added once
/// `receipts_screen.dart` grew that action — see its doc comment.
///
/// `printReceipt`'s non-`pdfDriver` branch (bluetooth/usb/network, wired
/// via `ThermalPrinterService.printReceipt` — Day 15/16) can only be
/// reached once Settings (Day 19) lets a cashier actually pick one of
/// those — until then `ThermalPrinterService.loadConfig()` always returns
/// `PrinterConfig.defaultConfig` (`pdfDriver`), so it's a
/// currently-unreachable defensive branch, not dead code to delete —
/// deleting it would silently break the day a real Day 19 transport gets
/// configured.
class PrintService {
  PrintService(
    this._api,
    this._ref, {
    this.bitmapRenderer = const ReceiptBitmapRenderer(),
  });

  final ApiService _api;
  final Ref _ref;

  /// Injectable for tests — the same pattern [EscPosReceiptBuilder]
  /// (Day 15) uses to substitute a fake renderer that skips real
  /// off-screen widget mounting (which needs a live `Overlay`/frame pump).
  final ReceiptBitmapRenderer bitmapRenderer;

  /// Print a receipt for the given [saleId]. Returns true if the print job
  /// was submitted successfully.
  Future<bool> printReceipt(
    BuildContext context,
    int saleId, {
    double scaleOffset = 0,
  }) async {
    try {
      final receiptJson = await _api.get<Map<String, dynamic>>(
        '/api/pos/sales/$saleId/receipt',
      );
      if (!context.mounted) return false;
      final receipt = ReceiptResponse.fromJson(receiptJson);
      final language = _ref.read(appLanguageProvider);
      // Fallback for a sale with no frozen exchangeRateKhr (created before
      // that field existed) — the live tender rate is the best available.
      double? liveKhrRate;
      try {
        final rates = await _ref.read(tenderCurrenciesProvider.future);
        liveKhrRate = rates['KHR']?.ratePerUsd;
      } catch (_) {
        // Rate unavailable — the receipt simply omits the exchange block.
      }
      if (!context.mounted) return false;
      final l10n = AppLocalizations.of(context);
      final viewModel = ReceiptViewModel.fromReceiptResponse(
        receipt,
        language,
        l10n,
        exchangeRateKhrFallback: liveKhrRate,
        localKhrUsdRate: _ref.read(khrUsdExchangeRateProvider),
      );

      return printReceiptViewModel(
        context,
        viewModel,
        jobName: 'receipt_$saleId',
        scaleOffset: scaleOffset,
      );
    } catch (e) {
      debugPrint('Print failed: $e');
      return false;
    }
  }

  /// Print an already-built [receipt] directly — no backend sale lookup.
  /// Used for [printReceipt] itself (after it fetches and builds the view
  /// model) and for a pre-payment "bill" print of an in-progress cart or
  /// held ticket (see [ReceiptViewModel.fromCart]), where no sale exists
  /// yet. Shares the exact PDF/thermal transport branching [printReceipt]
  /// already used, so a pre-payment bill and the final paid receipt always
  /// come out of the same pipeline. Returns true if the print job was
  /// submitted successfully.
  Future<bool> printReceiptViewModel(
    BuildContext context,
    ReceiptViewModel receipt, {
    required String jobName,
    double scaleOffset = 0,
  }) async {
    try {
      final config = await _ref
          .read(thermalPrinterServiceProvider)
          .loadConfig();
      if (!context.mounted) return false;
      if (config.transportType == PrinterTransportType.pdfDriver) {
        final pdfBytes = await buildReceiptPdf(
          receipt,
          config.paperSize,
          context: context,
          scaleOffset: scaleOffset,
        );
        await Printing.layoutPdf(onLayout: (_) => pdfBytes, name: jobName);
      } else {
        if (!context.mounted) return false;
        await _ref
            .read(thermalPrinterServiceProvider)
            .printReceipt(context, receipt, config, scaleOffset: scaleOffset);
      }
      return true;
    } catch (e) {
      if (e is ReceiptRenderException) {
        debugPrint('Khmer receipt render failed: ${e.message}');
      } else {
        debugPrint('Print failed: $e');
      }
      return false;
    }
  }

  /// Prints a compact queue-number ticket — just the number in large print,
  /// not an itemized bill — so a customer can carry it and be called up
  /// when their order is ready. Distinct from [printReceiptViewModel],
  /// which always renders the full receipt layout (header/items/totals)
  /// that a bare number ticket has no use for.
  ///
  /// [heading]/[instruction] are best-effort labels (e.g. "Your Number" /
  /// "Please come to the counter when your number is called") — the PDF
  /// path renders them through [KhmerPdfFont]'s fallback-aware theme same
  /// as every other PDF in the app. Native ESC/POS text has no Khmer glyphs
  /// at all, so if any of [businessName]/[heading]/[instruction] is Khmer,
  /// the whole ticket is rasterized as one bitmap via
  /// [ReceiptBitmapRenderer.renderWidget] (see [WaitingNumberTicketContent])
  /// instead of native ESC/POS text — a fully Latin/English ticket stays
  /// fast native text. Returns true if the print job was submitted
  /// successfully.
  Future<bool> printWaitingNumberTicket(
    BuildContext context, {
    required int waitingNumber,
    String? businessName,
    String? heading,
    String? instruction,
  }) async {
    final numberText = '#${waitingNumber.toString().padLeft(3, '0')}';
    // Native pw.Text (PDF) and native ESC/POS text both need this same
    // decision: package:pdf's font-fallback shaping isn't reliable for
    // Khmer (see [_khmerImagePageContent]'s doc comment) and native ESC/POS
    // text has no Khmer glyphs at all — so on EITHER transport, if any of
    // businessName/heading/instruction is Khmer, the whole ticket is
    // rasterized as one Flutter-shaped bitmap via WaitingNumberTicketContent
    // instead of native text. Computed once here so both builders below
    // agree on the same decision.
    final hasKhmer = [
      businessName,
      heading,
      instruction,
    ].whereType<String>().any(containsKhmerText);
    try {
      final config = await _ref
          .read(thermalPrinterServiceProvider)
          .loadConfig();
      if (!context.mounted) return false;
      if (config.transportType == PrinterTransportType.pdfDriver) {
        final pdfBytes = await _buildWaitingNumberPdf(
          context,
          numberText,
          config.paperSize,
          hasKhmer: hasKhmer,
          businessName: businessName,
          heading: heading,
          instruction: instruction,
        );
        await Printing.layoutPdf(
          onLayout: (_) => pdfBytes,
          name: 'ticket_$waitingNumber',
        );
      } else {
        if (!context.mounted) return false;
        final bytes = await _buildWaitingNumberEscPos(
          context,
          numberText,
          config.paperSize,
          hasKhmer: hasKhmer,
          businessName: businessName,
          heading: heading,
          instruction: instruction,
        );
        await _ref.read(thermalPrinterServiceProvider).printRaw(bytes, config);
      }
      return true;
    } catch (e) {
      debugPrint('Waiting number ticket print failed: $e');
      return false;
    }
  }

  Future<Uint8List> _buildWaitingNumberPdf(
    BuildContext context,
    String numberText,
    PrinterPaperSize paperSize, {
    required bool hasKhmer,
    String? businessName,
    String? heading,
    String? instruction,
  }) async {
    final doc = pw.Document(theme: await KhmerPdfFont.loadTheme());
    final content = hasKhmer && context.mounted
        ? await _khmerImageWidgetContent(
            context,
            WaitingNumberTicketContent(
              businessName: businessName,
              heading: heading,
              numberText: numberText,
              instruction: instruction,
            ),
            paperSize,
          )
        : pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.stretch,
            children: [
              if (businessName != null && businessName.isNotEmpty) ...[
                pw.Text(
                  businessName,
                  textAlign: pw.TextAlign.center,
                  style: pw.TextStyle(
                    fontSize: 14,
                    fontWeight: pw.FontWeight.bold,
                  ),
                ),
                pw.SizedBox(height: ReceiptSpacing.smallGap),
              ],
              if (heading != null && heading.isNotEmpty) ...[
                pw.Text(
                  heading,
                  textAlign: pw.TextAlign.center,
                  style: pw.TextStyle(fontSize: 13, color: _greyDark),
                ),
                pw.SizedBox(height: ReceiptSpacing.sectionGap),
              ],
              // Bordered box around the number — same "ticket stub" touch
              // as WaitingNumberTicketContent (the Khmer bitmap path's
              // widget), so the printed ticket looks the same regardless
              // of which pipeline produced it. Stretched to the page's full
              // available width (via the outer Column's `stretch`, not
              // wrapped in `pw.Center`) so FittedBox has a genuinely bounded
              // width to shrink into — at a fixed 64pt, "#055" plus this
              // box's own padding doesn't fit `mm58`'s ~136pt usable width
              // (only `mm80`'s ~204pt), so without this the number silently
              // overflowed/clipped on the small paper size specifically.
              pw.Container(
                padding: const pw.EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 8,
                ),
                decoration: pw.BoxDecoration(
                  border: pw.Border.all(color: PdfColors.black, width: 1.5),
                  borderRadius: pw.BorderRadius.circular(6),
                ),
                child: pw.FittedBox(
                  fit: pw.BoxFit.scaleDown,
                  child: pw.Text(
                    numberText,
                    style: pw.TextStyle(
                      fontSize: 64,
                      fontWeight: pw.FontWeight.bold,
                    ),
                  ),
                ),
              ),
              if (instruction != null && instruction.isNotEmpty) ...[
                pw.SizedBox(height: ReceiptSpacing.sectionGap),
                pw.Text(
                  instruction,
                  textAlign: pw.TextAlign.center,
                  style: pw.TextStyle(fontSize: 11, color: _greyDark),
                ),
              ],
            ],
          );
    doc.addPage(
      pw.Page(pageFormat: paperSize.pdfPageFormat, build: (_) => content),
    );
    return doc.save();
  }

  Future<List<int>> _buildWaitingNumberEscPos(
    BuildContext context,
    String numberText,
    PrinterPaperSize paperSize, {
    required bool hasKhmer,
    String? businessName,
    String? heading,
    String? instruction,
  }) async {
    final profile = await CapabilityProfile.load();
    final generator = Generator(paperSize.escPosPaperSize, profile);
    var bytes = <int>[];
    bytes += generator.reset();

    if (hasKhmer) {
      final image = await bitmapRenderer.renderWidget(
        context,
        WaitingNumberTicketContent(
          businessName: businessName,
          heading: heading,
          numberText: numberText,
          instruction: instruction,
        ),
        paperSize,
      );
      bytes += generator.imageRaster(image, align: PosAlign.center);
    } else {
      void line(
        String text, {
        bool bold = false,
        PosTextSize size = PosTextSize.size1,
      }) {
        bytes += generator.text(
          text,
          styles: PosStyles(
            align: PosAlign.center,
            bold: bold,
            height: size,
            width: size,
          ),
        );
      }

      if (businessName != null && businessName.isNotEmpty) {
        line(businessName, bold: true);
      }
      if (heading != null && heading.isNotEmpty) {
        line(heading);
      }
      bytes += generator.feed(1);
      line(numberText, bold: true, size: PosTextSize.size6);
      bytes += generator.feed(1);
      if (instruction != null && instruction.isNotEmpty) {
        line(instruction);
      }
    }

    bytes += generator.feed(2);
    bytes += generator.cut();
    return bytes;
  }

  /// Prints a "Credit Payment Receipt" — the transaction-only stub for one
  /// repayment against a credit sale (previous/paid/remaining balance, due
  /// date, method), not the full itemized bill. Distinct from
  /// [printReceiptViewModel] (which prints the itemized sale receipt — used
  /// for the *initial* credit sale) the same way [printWaitingNumberTicket]
  /// is distinct from it: a lightweight, non-[ReceiptViewModel] layout built
  /// directly with the same PDF/ESC-POS primitives.
  ///
  /// Every label is resolved once here via [_CreditPaymentLabels.fromL10n]
  /// and [method] (a raw code like `'CASH'`/`'KHQR'`, see
  /// `payment_screen.dart`'s `PaymentMethod.code`) is resolved to its
  /// display label the same way the payment screen itself does — this used
  /// to hardcode every label in English and print [method] verbatim, so a
  /// Khmer-language store's printed credit-payment stub never matched the
  /// rest of the (localized) app. [customerName]/[cashierName] are
  /// user-entered and can independently be Khmer even when [context]'s
  /// language is English. On a thermal transport, if anything on the ticket
  /// is Khmer, the whole ticket is rasterized as one bitmap via
  /// [ReceiptBitmapRenderer.renderWidget] (see
  /// [CreditPaymentReceiptContent]) instead of native ESC/POS text, which
  /// has no Khmer glyphs at all. Returns true if the print job was
  /// submitted successfully.
  Future<bool> printCreditPaymentReceipt(
    BuildContext context, {
    required String creditSaleNumber,
    required String customerName,
    required double amount,
    required double previousBalance,
    required double remainingBalance,
    DateTime? dueDate,
    required String method,
    String? cashierName,
    String currency = 'KHR',
  }) async {
    try {
      final l10n = AppLocalizations.of(context);
      final labels = _CreditPaymentLabels.fromL10n(l10n);
      final methodLabel = PaymentMethodX.fromCode(method).label(l10n);
      final dueDateText = dueDate == null ? null : _formatDate(dueDate);
      // Native pw.Text (PDF) and native ESC/POS text both need this same
      // decision: package:pdf's font-fallback shaping isn't reliable for
      // Khmer (see [_khmerImagePageContent]'s doc comment) and native
      // ESC/POS text has no Khmer glyphs at all. Once the receipt's own
      // labels are localized, a Khmer-language store has Khmer text on
      // nearly every row (not just an occasional Khmer customer name), so
      // rather than decide per-row, check once here and, if anything at
      // all is Khmer, rasterize the whole ticket as one Flutter-shaped
      // bitmap via CreditPaymentReceiptContent on EITHER transport. Native
      // text stays the fast path for a fully Latin/English ticket.
      final hasKhmer = <String>[
        labels.title,
        labels.creditSale,
        labels.customer,
        labels.cashier,
        labels.previousBalance,
        labels.payment,
        labels.remaining,
        labels.dueDate,
        labels.method,
        customerName,
        cashierName ?? '',
        methodLabel,
      ].any(containsKhmerText);
      final config = await _ref
          .read(thermalPrinterServiceProvider)
          .loadConfig();
      if (!context.mounted) return false;
      if (config.transportType == PrinterTransportType.pdfDriver) {
        final pdfBytes = await _buildCreditPaymentPdf(
          context,
          config.paperSize,
          hasKhmer: hasKhmer,
          labels: labels,
          creditSaleNumber: creditSaleNumber,
          customerName: customerName,
          amount: amount,
          previousBalance: previousBalance,
          remainingBalance: remainingBalance,
          dueDateText: dueDateText,
          methodLabel: methodLabel,
          cashierName: cashierName,
          currency: currency,
        );
        await Printing.layoutPdf(
          onLayout: (_) => pdfBytes,
          name: 'credit_payment_$creditSaleNumber',
        );
      } else {
        if (!context.mounted) return false;
        final bytes = await _buildCreditPaymentEscPos(
          context,
          config.paperSize,
          hasKhmer: hasKhmer,
          labels: labels,
          creditSaleNumber: creditSaleNumber,
          customerName: customerName,
          amount: amount,
          previousBalance: previousBalance,
          remainingBalance: remainingBalance,
          dueDateText: dueDateText,
          methodLabel: methodLabel,
          cashierName: cashierName,
          currency: currency,
        );
        await _ref.read(thermalPrinterServiceProvider).printRaw(bytes, config);
      }
      return true;
    } catch (e) {
      debugPrint('Credit payment receipt print failed: $e');
      return false;
    }
  }

  Future<Uint8List> _buildCreditPaymentPdf(
    BuildContext context,
    PrinterPaperSize paperSize, {
    required bool hasKhmer,
    required _CreditPaymentLabels labels,
    required String creditSaleNumber,
    required String customerName,
    required double amount,
    required double previousBalance,
    required double remainingBalance,
    String? dueDateText,
    required String methodLabel,
    String? cashierName,
    required String currency,
  }) async {
    final doc = pw.Document(theme: await KhmerPdfFont.loadTheme());
    // Every row on this thermal receipt is bold (700) — regular-weight
    // strokes render too faintly on thermal paper — so [bold] no longer
    // toggles weight.
    pw.Widget row(String label, String value, {bool bold = false}) =>
        pw.Padding(
          padding: const pw.EdgeInsets.symmetric(vertical: 3),
          child: pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            children: [
              pw.Text(
                label,
                style: pw.TextStyle(
                  fontSize: 11,
                  fontWeight: pw.FontWeight.bold,
                ),
              ),
              pw.Text(
                value,
                style: pw.TextStyle(
                  fontSize: 11,
                  fontWeight: pw.FontWeight.bold,
                  color: PdfColors.black,
                ),
              ),
            ],
          ),
        );
    final content = hasKhmer && context.mounted
        ? await _khmerImageWidgetContent(
            context,
            CreditPaymentReceiptContent(
              title: labels.title,
              creditSaleLabel: labels.creditSale,
              creditSaleNumber: creditSaleNumber,
              customerLabel: labels.customer,
              customerName: customerName,
              cashierLabel: labels.cashier,
              cashierName: cashierName,
              previousBalanceLabel: labels.previousBalance,
              previousBalanceValue: formatAmount(previousBalance, currency),
              paymentLabel: labels.payment,
              paymentValue: formatAmount(amount, currency),
              remainingLabel: labels.remaining,
              remainingValue: formatAmount(remainingBalance, currency),
              dueDateLabel: labels.dueDate,
              dueDateValue: dueDateText,
              methodFieldLabel: labels.method,
              methodValue: methodLabel,
            ),
            paperSize,
          )
        : pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.stretch,
            children: [
              pw.Text(
                labels.title,
                textAlign: pw.TextAlign.center,
                style: pw.TextStyle(
                  fontSize: 16,
                  fontWeight: pw.FontWeight.bold,
                ),
              ),
              pw.SizedBox(height: ReceiptSpacing.sectionGap),
              row(labels.creditSale, creditSaleNumber),
              row(labels.customer, customerName),
              if (cashierName != null && cashierName.isNotEmpty)
                row(labels.cashier, cashierName),
              pw.SizedBox(height: ReceiptSpacing.smallGap),
              pw.Divider(color: PdfColors.black, thickness: 0.75, height: 1),
              pw.SizedBox(height: ReceiptSpacing.smallGap),
              row(
                labels.previousBalance,
                formatAmount(previousBalance, currency),
              ),
              row(labels.payment, formatAmount(amount, currency), bold: true),
              row(
                labels.remaining,
                formatAmount(remainingBalance, currency),
                bold: true,
              ),
              if (dueDateText != null) row(labels.dueDate, dueDateText),
              row(labels.method, methodLabel),
            ],
          );
    doc.addPage(
      pw.Page(pageFormat: paperSize.pdfPageFormat, build: (_) => content),
    );
    return doc.save();
  }

  Future<List<int>> _buildCreditPaymentEscPos(
    BuildContext context,
    PrinterPaperSize paperSize, {
    required bool hasKhmer,
    required _CreditPaymentLabels labels,
    required String creditSaleNumber,
    required String customerName,
    required double amount,
    required double previousBalance,
    required double remainingBalance,
    String? dueDateText,
    required String methodLabel,
    String? cashierName,
    required String currency,
  }) async {
    final previousBalanceText = formatAmount(previousBalance, currency);
    final amountText = formatAmount(amount, currency);
    final remainingText = formatAmount(remainingBalance, currency);

    final profile = await CapabilityProfile.load();
    final generator = Generator(paperSize.escPosPaperSize, profile);
    var bytes = <int>[];
    bytes += generator.reset();

    if (hasKhmer) {
      // The awaits above (capability profile load) may have outlived the
      // screen; the Khmer bitmap render needs a live context. The caller
      // treats this as a failed (best-effort) print.
      if (!context.mounted) {
        throw StateError('Context unmounted before rendering the receipt');
      }
      final image = await bitmapRenderer.renderWidget(
        context,
        CreditPaymentReceiptContent(
          title: labels.title,
          creditSaleLabel: labels.creditSale,
          creditSaleNumber: creditSaleNumber,
          customerLabel: labels.customer,
          customerName: customerName,
          cashierLabel: labels.cashier,
          cashierName: cashierName,
          previousBalanceLabel: labels.previousBalance,
          previousBalanceValue: previousBalanceText,
          paymentLabel: labels.payment,
          paymentValue: amountText,
          remainingLabel: labels.remaining,
          remainingValue: remainingText,
          dueDateLabel: labels.dueDate,
          dueDateValue: dueDateText,
          methodFieldLabel: labels.method,
          methodValue: methodLabel,
        ),
        paperSize,
      );
      bytes += generator.imageRaster(image, align: PosAlign.left);
    } else {
      void line(
        String text, {
        PosAlign align = PosAlign.left,
        bool bold = false,
      }) {
        bytes += generator.text(
          text,
          styles: PosStyles(align: align, bold: bold),
        );
      }

      void row(String left, String right, {bool bold = false}) {
        bytes += generator.row([
          PosColumn(
            text: left,
            width: 6,
            styles: PosStyles(bold: bold, align: PosAlign.left),
          ),
          PosColumn(
            text: right,
            width: 6,
            styles: PosStyles(bold: bold, align: PosAlign.right),
          ),
        ]);
      }

      line(labels.title, align: PosAlign.center, bold: true);
      bytes += generator.hr();
      row(labels.creditSale, creditSaleNumber);
      row(labels.customer, customerName);
      if (cashierName != null && cashierName.isNotEmpty) {
        row(labels.cashier, cashierName);
      }
      bytes += generator.hr(ch: '-');
      row(labels.previousBalance, previousBalanceText);
      row(labels.payment, amountText, bold: true);
      row(labels.remaining, remainingText, bold: true);
      if (dueDateText != null) row(labels.dueDate, dueDateText);
      row(labels.method, methodLabel);
    }

    bytes += generator.feed(2);
    bytes += generator.cut();
    return bytes;
  }

  /// Generate a PDF receipt from an already-localized [ReceiptViewModel],
  /// sized and margined for [paperSize]. Used for the immediate post-sale
  /// print (`receipt_preview_screen.dart`) and reprints
  /// (`receipts_screen.dart`), so there is exactly one PDF receipt design
  /// in the app, matching the on-screen preview section-for-section.
  Future<Uint8List> buildReceiptPdf(
    ReceiptViewModel r,
    PrinterPaperSize paperSize, {
    BuildContext? context,
    double scaleOffset = 0,
  }) async {
    final doc = pw.Document(theme: await KhmerPdfFont.loadTheme());
    final content = await _pageContent(context, r, paperSize, scaleOffset);

    doc.addPage(
      pw.Page(pageFormat: paperSize.pdfPageFormat, build: (_) => content),
    );

    return timePrintStage('receiptPdfDocSave', () => doc.save());
  }

  /// Builds ONE PDF document containing every receipt in [receipts], each
  /// on its own page (in `package:pdf`, a fresh [pw.Page] is a hard page
  /// boundary — the same boundary a single-receipt job already gets, just
  /// repeated). Used by "Print All" on `receipts_screen.dart` so a
  /// PDF/driver printer gets exactly one print job — and one OS print
  /// dialog — no matter how many receipts are in the batch, instead of one
  /// job per receipt. Each page reuses the identical layout [buildReceiptPdf]
  /// draws for a single receipt (via [_pageContent]), so a batch-printed
  /// receipt is pixel-for-pixel the same as one printed individually.
  ///
  /// [context] is threaded through to [buildReceiptPdf]'s Khmer bitmap path
  /// — see that method's doc comment. Receipts are rendered one at a time,
  /// in order (not `Future.wait`), the same sequential discipline
  /// [ThermalPrinterService.printReceipts] already uses for its batch, since
  /// concurrent off-screen widget mounts race against each other.
  Future<Uint8List> buildReceiptsPdf(
    List<ReceiptViewModel> receipts,
    PrinterPaperSize paperSize, {
    BuildContext? context,
    double scaleOffset = 0,
  }) async {
    final doc = pw.Document(theme: await KhmerPdfFont.loadTheme());

    await timePrintStage('receiptsPdfContentTotal', () async {
      for (final r in receipts) {
        final content = await _pageContent(context, r, paperSize, scaleOffset);
        doc.addPage(
          pw.Page(pageFormat: paperSize.pdfPageFormat, build: (_) => content),
        );
      }
    });

    return timePrintStage('receiptsPdfDocSave', () => doc.save());
  }

  /// [context] present and [r] Khmer → Flutter-rendered bitmap embedded as
  /// a `pw.Image`. Otherwise → the existing `pw.Text`-based layout. Without
  /// a [context], a Khmer receipt still renders — via the `pw.Text` path —
  /// rather than failing to produce a PDF at all.
  Future<pw.Widget> _pageContent(
    BuildContext? context,
    ReceiptViewModel r,
    PrinterPaperSize paperSize,
    double scaleOffset,
  ) async {
    if (r.containsKhmer && context != null && context.mounted) {
      return _khmerImagePageContent(
        context,
        r,
        paperSize,
        scaleOffset: scaleOffset,
      );
    }
    return _receiptPageContent(r, paperSize, scaleOffset: scaleOffset);
  }

  /// Renders [r] via [ReceiptBitmapRenderer] (the same renderer the ESC/POS
  /// thermal path uses for Khmer receipts — see `escpos_receipt_builder
  /// .dart`, Day 15) and embeds it as a single full-page image, sized to
  /// exactly fill the receipt's printable content width
  /// (`paperSize.pdfPageFormat.availableWidth`) with height computed from
  /// the source image's own aspect ratio, so it's never stretched/distorted
  /// and never needs a second resize pass after rendering.
  ///
  /// Embeds the decoded `image` package raster directly via [pw.ImageImage]
  /// instead of going through [pw.MemoryImage] with a PNG-encoded byte
  /// array, which would round-trip freshly-rendered pixels through a PNG
  /// encode only to have `doc.save()` immediately decode that same PNG
  /// again — pure waste, since [pw.ImageImage] accepts [decoded] as-is.
  Future<pw.Widget> _khmerImagePageContent(
    BuildContext context,
    ReceiptViewModel r,
    PrinterPaperSize paperSize, {
    double scaleOffset = 0,
  }) async {
    // render() (not renderImage()) — same contrast/gamma darkening pass
    // the thermal path already gets. Anti-aliased edges on a
    // multi-diacritic Khmer word (e.g. "សរុបរង") are semi-transparent
    // blends with the white background by construction — without this
    // pass a real printer renders those edges as visibly faint/grey
    // rather than solid black, even though the source color is opaque
    // black. Still embeds as a continuous-tone image (not 1-bit — that
    // thresholding is thermal-only), just darkened.
    final decoded = await timePrintStage(
      'receiptPdfBitmapRender',
      () => bitmapRenderer.render(
        context,
        r,
        paperSize,
        scaleOffset: scaleOffset,
      ),
    );
    if (kDebugMode) {
      debugPrint(
        '[PrintPerf] receiptPdfBitmapDimensions='
        '${decoded.width}x${decoded.height} '
        'rawBytes=${decoded.width * decoded.height * 4}',
      );
    }
    final targetWidth = paperSize.pdfPageFormat.availableWidth;
    final targetHeight = targetWidth * decoded.height / decoded.width;
    return pw.Image(
      pw.ImageImage(decoded),
      width: targetWidth,
      height: targetHeight,
      fit: pw.BoxFit.fill,
    );
  }

  /// [_khmerImagePageContent], generalized to an arbitrary Flutter [child]
  /// widget instead of a [ReceiptViewModel] — used by the waiting-number
  /// ticket PDF builder, which has no [ReceiptViewModel] of its own but
  /// needs the exact same "never send Khmer through pw.Text + font-fallback
  /// shaping" treatment (see [_khmerImagePageContent]'s doc comment for why
  /// that's unreliable for Khmer specifically).
  Future<pw.Widget> _khmerImageWidgetContent(
    BuildContext context,
    Widget child,
    PrinterPaperSize paperSize,
  ) async {
    // renderWidget() (not renderWidgetImage()) — same darkening pass as
    // thermal, so anti-aliased Khmer edges print solid black instead of
    // visibly grey/faint.
    final decoded = await timePrintStage(
      'receiptPdfBitmapRender',
      () => bitmapRenderer.renderWidget(context, child, paperSize),
    );
    if (kDebugMode) {
      debugPrint(
        '[PrintPerf] receiptPdfBitmapDimensions='
        '${decoded.width}x${decoded.height} '
        'rawBytes=${decoded.width * decoded.height * 4}',
      );
    }
    final targetWidth = paperSize.pdfPageFormat.availableWidth;
    final targetHeight = targetWidth * decoded.height / decoded.width;
    return pw.Image(
      pw.ImageImage(decoded),
      width: targetWidth,
      height: targetHeight,
      fit: pw.BoxFit.fill,
    );
  }

  pw.Widget _receiptPageContent(
    ReceiptViewModel r,
    PrinterPaperSize paperSize, {
    double scaleOffset = 0,
  }) {
    final t = paperSize.receiptTypography(scaleOffset);
    final labels = r.labels;
    return pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.stretch,
      children: [
        // ── Bill banner (pre-payment bill only) ──
        if (r.isBill) ...[
          _clipped(
            labels.billHeaderTitle,
            pw.TextStyle(
              fontSize: t.businessInfo,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _amber,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ],

        // ── Header ──
        _clipped(
          r.businessName,
          pw.TextStyle(
            fontSize: t.businessTitle,
            fontWeight: _weightFor(PrintTextRole.brand),
          ),
          textAlign: pw.TextAlign.center,
        ),
        if (r.address != null && r.address!.isNotEmpty) ...[
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            r.address!,
            pw.TextStyle(
              fontSize: t.businessInfo,
              fontWeight: _weightFor(PrintTextRole.address),
              color: _grey,
            ),
            textAlign: pw.TextAlign.center,
          ),
        ],
        if (r.phone != null && r.phone!.isNotEmpty)
          _clipped(
            labels.telFormat(r.phone!),
            pw.TextStyle(
              fontSize: t.businessInfo,
              fontWeight: _weightFor(PrintTextRole.address),
              color: _grey,
            ),
            textAlign: pw.TextAlign.center,
          ),
        pw.SizedBox(height: ReceiptSpacing.smallGap),
        _dashedDivider(),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),

        // ── Table / order type (pre-payment bill only) ──
        if (r.isBill && r.tableNumber != null) ...[
          _billTableBanner(r, labels, t),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ],

        // ── Invoice metadata ──
        _metadataRow(
          r.isBill ? labels.ticket : labels.invoiceNumber,
          r.invoiceNumber,
          t,
          role: PrintTextRole.invoiceNumber,
        ),
        _metadataRow(labels.date, r.date, t, role: PrintTextRole.date),
        _metadataRow(labels.time, r.time, t, role: PrintTextRole.date),
        if (r.cashierName != null)
          _metadataRow(
            labels.cashier,
            r.cashierName!,
            t,
            role: PrintTextRole.cashier,
          ),
        if (r.tableNumber != null)
          _metadataRow(
            labels.table,
            r.tableNumber!,
            t,
            role: PrintTextRole.cashier,
          ),
        // Order type on every document — pre-payment bill, paid receipt and
        // reprint alike (see [ReceiptViewModel.orderMode]).
        if (r.orderModeLabel != null)
          _metadataRow(
            labels.orderType,
            r.orderModeLabel!,
            t,
            role: PrintTextRole.cashier,
          ),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),
        _dashedDivider(),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),

        // ── Items header ──
        pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.end,
          children: [
            pw.Expanded(
              child: _clipped(
                labels.item,
                pw.TextStyle(
                  fontSize: t.tableHeader,
                  fontWeight: _weightFor(PrintTextRole.tableColumnHeader),
                  color: _greyDark,
                ),
              ),
            ),
            pw.SizedBox(
              width: 28,
              child: _clipped(
                labels.qty,
                pw.TextStyle(
                  fontSize: t.tableHeader,
                  fontWeight: _weightFor(PrintTextRole.tableColumnHeader),
                  color: _greyDark,
                ),
                textAlign: pw.TextAlign.right,
              ),
            ),
            pw.SizedBox(
              width: 50,
              child: _clipped(
                labels.total,
                pw.TextStyle(
                  fontSize: t.tableHeader,
                  fontWeight: _weightFor(PrintTextRole.tableColumnHeader),
                  color: _greyDark,
                ),
                textAlign: pw.TextAlign.right,
              ),
            ),
          ],
        ),
        pw.SizedBox(height: ReceiptSpacing.smallGap),
        pw.Divider(color: PdfColors.black, thickness: 0.75, height: 1),
        pw.SizedBox(height: ReceiptSpacing.dividerGap),

        // ── Line items ──
        if (r.lines.isEmpty)
          _clipped(
            '—',
            pw.TextStyle(
              fontSize: t.itemName,
              fontWeight: _weightFor(PrintTextRole.itemName),
              color: _grey,
            ),
            textAlign: pw.TextAlign.center,
          )
        else if (r.tableGroups != null)
          ...r.tableGroups!.expand((table) sync* {
            if (table != r.tableGroups!.first) {
              yield pw.SizedBox(height: ReceiptSpacing.sectionGap);
              yield pw.Divider(
                color: PdfColors.black,
                thickness: 0.75,
                height: 1,
              );
              yield pw.SizedBox(height: ReceiptSpacing.sectionGap);
            }
            yield _clipped(
              '${labels.table.toUpperCase()}  ${table.tableNumber ?? ''}'
                  .trim(),
              pw.TextStyle(
                fontSize: t.itemName,
                fontWeight: pw.FontWeight.bold,
              ),
            );
            yield pw.SizedBox(height: ReceiptSpacing.smallGap);
            yield* _ticketGroupsPdf(table.tickets, labels, r, t);
          })
        else if (r.ticketGroups != null)
          ..._ticketGroupsPdf(r.ticketGroups!, labels, r, t)
        else
          ...r.lines.expand((line) sync* {
            yield _itemRow(line, r, t);
            if (line != r.lines.last) {
              yield pw.SizedBox(height: ReceiptSpacing.rowGap);
            }
          }),

        pw.SizedBox(height: ReceiptSpacing.sectionGap),
        _dashedDivider(),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),

        // ── Totals ──
        _summaryRow(
          labels.subtotal,
          r.fmt(r.subtotal),
          t,
          role: PrintTextRole.summaryLabelValue,
        ),
        for (final adj in r.adjustments) ...[
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _summaryRow(
            adj.type.labelFrom(labels),
            r.fmtAdjustment(adj),
            t,
            role: PrintTextRole.body,
          ),
        ],
        pw.SizedBox(height: ReceiptSpacing.smallGap),
        _totalRow(labels.total, r.fmt(r.total), t),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),
        _dashedDivider(),
        pw.SizedBox(height: ReceiptSpacing.sectionGap),

        // ── Payment (or UNPAID status, for a pre-payment bill) ──
        if (r.isBill) ...[
          _clipped(
            labels.paymentStatus,
            pw.TextStyle(
              fontSize: t.summaryLabel,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _greyDark,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            labels.unpaid,
            pw.TextStyle(
              fontSize: t.totalValue,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _amber,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.dividerGap),
          _clipped(
            labels.billDisclaimer,
            pw.TextStyle(
              fontSize: t.itemNote,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _grey,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            labels.billCashierNotice,
            pw.TextStyle(
              fontSize: t.summaryLabel,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _amber,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
          _dashedDivider(),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ] else ...[
          _summaryRow(
            labels.paid,
            r.fmt(r.paidAmount),
            t,
            role: PrintTextRole.body,
          ),
          if (r.changeAmount > 0) ...[
            _summaryRow(
              labels.cashReceived,
              r.fmt(r.paidAmount + r.changeAmount),
              t,
              role: PrintTextRole.body,
            ),
            pw.SizedBox(height: ReceiptSpacing.smallGap),
            _summaryRow(
              labels.change,
              r.fmt(r.changeAmount),
              t,
              role: PrintTextRole.body,
              color: _green,
            ),
            pw.SizedBox(height: ReceiptSpacing.sectionGap),
            _dashedDivider(),
            pw.SizedBox(height: ReceiptSpacing.sectionGap),
          ],
        ],

        // ── Credit ── (only for a sale that is/was a credit sale)
        if (r.creditStatus != null) ...[
          _summaryRow(
            labels.creditStatus,
            r.creditStatusDisplay ?? r.creditStatus!,
            t,
            role: PrintTextRole.body,
          ),
          if (r.creditDueAt != null) ...[
            pw.SizedBox(height: ReceiptSpacing.smallGap),
            _summaryRow(
              labels.dueDate,
              r.creditDueAt!,
              t,
              role: PrintTextRole.body,
            ),
          ],
          if (r.remainingBalance != null && r.remainingBalance! > 0) ...[
            pw.SizedBox(height: ReceiptSpacing.smallGap),
            _summaryRow(
              labels.remaining,
              r.fmt(r.remainingBalance!),
              t,
              role: PrintTextRole.body,
              color: _green,
            ),
          ],
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
          _dashedDivider(),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ],

        // ── Exchange rate (KHR bill → informational USD equivalent, from
        // the live rate saved in Settings — see
        // ReceiptViewModel.khrToUsdDisplay) ──
        if (r.khrToUsdDisplay != null) ...[
          _dashedDivider(),
          pw.SizedBox(height: ReceiptSpacing.dividerGap),
          _clipped(
            labels.exchangeRate,
            pw.TextStyle(
              fontSize: t.metadataLabel,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _greyDark,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            r.khrToUsdDisplay!.rateLine,
            pw.TextStyle(
              fontSize: t.summaryValue,
              fontWeight: _weightFor(PrintTextRole.body),
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            r.khrToUsdDisplay!.totalLine,
            pw.TextStyle(
              fontSize: t.summaryValue,
              fontWeight: _weightFor(PrintTextRole.body),
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
          pw.Divider(color: PdfColors.black, thickness: 0.75, height: 1),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ],

        // ── Exchange rate ──
        if (r.showExchangeRate) ...[
          _dashedDivider(),
          pw.SizedBox(height: ReceiptSpacing.dividerGap),
          _clipped(
            labels.exchangeRate,
            pw.TextStyle(
              fontSize: t.metadataLabel,
              fontWeight: _weightFor(PrintTextRole.body),
              color: _greyDark,
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            labels.exchangeRateValueFormat(
              ReceiptViewModel.khrGroup(r.exchangeRateKhr!),
            ),
            pw.TextStyle(
              fontSize: t.summaryValue,
              fontWeight: _weightFor(PrintTextRole.body),
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            '${labels.totalRiel}:  ${ReceiptViewModel.khrGroup(r.khrTotal)} ៛',
            pw.TextStyle(
              fontSize: t.summaryValue,
              fontWeight: _weightFor(PrintTextRole.body),
            ),
            textAlign: pw.TextAlign.center,
          ),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
          pw.Divider(color: PdfColors.black, thickness: 0.75, height: 1),
          pw.SizedBox(height: ReceiptSpacing.sectionGap),
        ],

        // ── Footer ──
        pw.SizedBox(height: ReceiptSpacing.footerGap),
        _clipped(
          r.footer,
          pw.TextStyle(
            fontSize: t.footer,
            fontWeight: _weightFor(PrintTextRole.footer),
          ),
          textAlign: pw.TextAlign.center,
        ),
        if (r.website != null && r.website!.isNotEmpty) ...[
          pw.SizedBox(height: ReceiptSpacing.smallGap),
          _clipped(
            r.website!,
            pw.TextStyle(
              fontSize: t.footerSmall,
              fontWeight: _weightFor(PrintTextRole.footer),
              color: _grey,
            ),
            textAlign: pw.TextAlign.center,
          ),
        ],
        pw.SizedBox(height: 2),
        _clipped(
          labels.poweredBy,
          pw.TextStyle(
            fontSize: t.footerSmall,
            fontWeight: _weightFor(PrintTextRole.footer),
            color: _grey,
          ),
          textAlign: pw.TextAlign.center,
        ),
      ],
    );
  }

  /// PDF counterpart of receipt_paper_view.dart's `_billTableBanner` —
  /// bordered "TABLE T05 / DINE IN" block for a pre-payment bill.
  pw.Widget _billTableBanner(
    ReceiptViewModel r,
    ReceiptLabels labels,
    ReceiptTypography t,
  ) {
    return pw.Container(
      width: double.infinity,
      padding: const pw.EdgeInsets.symmetric(vertical: 6),
      decoration: pw.BoxDecoration(
        border: pw.Border.all(color: PdfColors.black),
        borderRadius: pw.BorderRadius.circular(4),
      ),
      child: pw.Column(
        children: [
          _clipped(
            r.tableNumber!.toUpperCase(),
            pw.TextStyle(
              fontSize: t.businessInfo,
              fontWeight: _weightFor(PrintTextRole.body),
            ),
            textAlign: pw.TextAlign.center,
          ),
          if (r.isDineIn) ...[
            pw.SizedBox(height: 2),
            _clipped(
              (r.orderModeLabel ?? labels.dineIn).toUpperCase(),
              pw.TextStyle(
                fontSize: t.metadataLabel,
                fontWeight: _weightFor(PrintTextRole.body),
                color: _greyDark,
              ),
              textAlign: pw.TextAlign.center,
            ),
          ],
        ],
      ),
    );
  }

  pw.Widget _metadataRow(
    String label,
    String value,
    ReceiptTypography t, {
    PrintTextRole role = PrintTextRole.body,
  }) {
    return pw.Padding(
      padding: const pw.EdgeInsets.symmetric(vertical: 1),
      child: _safeRow(
        _clipped(
          label,
          pw.TextStyle(
            fontSize: t.metadataLabel,
            fontWeight: _weightFor(role),
            color: _grey,
          ),
        ),
        _clipped(
          value,
          pw.TextStyle(fontSize: t.metadataValue, fontWeight: _weightFor(role)),
        ),
      ),
    );
  }

  pw.Widget _summaryRow(
    String label,
    String value,
    ReceiptTypography t, {
    PrintTextRole role = PrintTextRole.body,
    PdfColor? color,
  }) {
    return _safeRow(
      _clipped(
        label,
        pw.TextStyle(fontSize: t.summaryLabel, fontWeight: _weightFor(role)),
      ),
      _clipped(
        value,
        pw.TextStyle(
          fontSize: t.summaryValue,
          fontWeight: _weightFor(role),
          color: color,
        ),
      ),
    );
  }

  pw.Widget _totalRow(String label, String value, ReceiptTypography t) {
    return _safeRow(
      _clipped(
        label,
        pw.TextStyle(
          fontSize: t.totalLabel,
          fontWeight: _weightFor(PrintTextRole.summaryLabelValue),
        ),
      ),
      _clipped(
        value,
        pw.TextStyle(
          fontSize: t.totalValue,
          fontWeight: _weightFor(PrintTextRole.summaryLabelValue),
        ),
      ),
    );
  }

  /// PDF counterpart of `ReceiptContent._buildTicketGroups` (on-screen
  /// widget) — one block per [ReceiptTicketGroup]: a black-fill ticket-
  /// number tag, its lines, then its own Subtotal/Discount/Total, dashed
  /// divider between tickets. See [ReceiptViewModel.ticketGroups]/
  /// [ReceiptViewModel.tableGroups]. Pure black ink throughout (a
  /// black-background tag with white text, never a grey fill) so the
  /// hierarchy survives an actual black-and-white thermal print.
  List<pw.Widget> _ticketGroupsPdf(
    List<ReceiptTicketGroup> groups,
    ReceiptLabels labels,
    ReceiptViewModel r,
    ReceiptTypography t,
  ) {
    final widgets = <pw.Widget>[];
    for (var i = 0; i < groups.length; i++) {
      final group = groups[i];
      widgets.add(
        pw.Container(
          color: PdfColors.black,
          padding: const pw.EdgeInsets.symmetric(horizontal: 3, vertical: 1),
          child: _clipped(
            group.ticketNumber ?? '${labels.ticket} ${i + 1}',
            pw.TextStyle(
              fontSize: t.itemName,
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
            ),
          ),
        ),
      );
      widgets.add(pw.SizedBox(height: ReceiptSpacing.smallGap));
      for (final line in group.lines) {
        widgets.add(_itemRow(line, r, t));
        if (line != group.lines.last) {
          widgets.add(pw.SizedBox(height: ReceiptSpacing.rowGap));
        }
      }
      widgets.add(pw.SizedBox(height: ReceiptSpacing.smallGap));
      widgets.add(
        _summaryRow(
          labels.subtotal,
          r.fmt(group.subtotal),
          t,
          role: PrintTextRole.summaryLabelValue,
        ),
      );
      if (group.discountAmount > 0) {
        widgets.add(pw.SizedBox(height: ReceiptSpacing.smallGap));
        widgets.add(
          _summaryRow(
            labels.discount,
            '-${r.fmt(group.discountAmount)}',
            t,
            role: PrintTextRole.body,
          ),
        );
      }
      widgets.add(pw.SizedBox(height: ReceiptSpacing.smallGap));
      widgets.add(
        _summaryRow(
          labels.total,
          r.fmt(group.total),
          t,
          role: PrintTextRole.summaryLabelValue,
        ),
      );
      if (i < groups.length - 1) {
        widgets.add(pw.SizedBox(height: ReceiptSpacing.sectionGap));
        widgets.add(_dashedDivider());
        widgets.add(pw.SizedBox(height: ReceiptSpacing.sectionGap));
      }
    }
    return widgets;
  }

  pw.Widget _itemRow(
    ReceiptLineViewModel line,
    ReceiptViewModel r,
    ReceiptTypography t,
  ) {
    return pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Expanded(
              child: _clipped(
                line.name,
                pw.TextStyle(
                  fontSize: t.itemName,
                  fontWeight: _weightFor(PrintTextRole.itemName),
                ),
              ),
            ),
            pw.SizedBox(
              width: 28,
              child: _clipped(
                line.qty.toStringAsFixed(0),
                pw.TextStyle(
                  fontSize: t.itemQty,
                  fontWeight: _weightFor(PrintTextRole.itemName),
                ),
                textAlign: pw.TextAlign.right,
              ),
            ),
            pw.SizedBox(
              width: 50,
              child: _clipped(
                r.fmt(line.lineTotal),
                pw.TextStyle(
                  fontSize: t.itemPrice,
                  fontWeight: _weightFor(PrintTextRole.itemName),
                ),
                textAlign: pw.TextAlign.right,
              ),
            ),
          ],
        ),
        if (line.modifierSummary != null && line.modifierSummary!.isNotEmpty)
          pw.Padding(
            padding: const pw.EdgeInsets.only(top: 1),
            child: _clipped(
              line.modifierSummary!,
              pw.TextStyle(fontSize: t.itemNote, color: _grey),
            ),
          ),
        if (line.note != null && line.note!.isNotEmpty)
          pw.Padding(
            padding: const pw.EdgeInsets.only(top: 1),
            child: _clipped(
              line.note!,
              pw.TextStyle(fontSize: t.itemNote, color: _grey),
            ),
          ),
      ],
    );
  }
}

/// A left widget that fills all remaining row width, and a right widget
/// pinned to its natural width — so the row's total width can never exceed
/// the page's content width.
pw.Widget _safeRow(pw.Widget left, pw.Widget right) {
  return pw.Row(
    crossAxisAlignment: pw.CrossAxisAlignment.start,
    children: [
      pw.Expanded(child: left),
      right,
    ],
  );
}

/// A [pw.Text] with `overflow: clip` instead of the default
/// `TextOverflow.visible`. `package:pdf` only wraps on whitespace; Khmer
/// script is traditionally written without spaces between words, so an
/// unbroken long Khmer name has no internal wrap point — without an
/// explicit clip it would render past the receipt's content width.
pw.Widget _clipped(String text, pw.TextStyle style, {pw.TextAlign? textAlign}) {
  return pw.Text(
    text,
    style: style,
    textAlign: textAlign,
    overflow: pw.TextOverflow.clip,
  );
}

/// Mirrors the on-screen preview's dashed divider (`receipt_paper_view
/// .dart`'s `_dashed`).
pw.Widget _dashedDivider() => pw.Divider(
  color: PdfColors.black,
  thickness: 0.75,
  height: 1,
  borderStyle: pw.BorderStyle.dashed,
);

/// `YYYY-MM-DD`, used by the credit payment receipt's due-date row on both
/// the PDF and ESC-POS/bitmap paths — plain digits, so it never needs
/// localization or Khmer rendering of its own.
String _formatDate(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-'
    '${date.month.toString().padLeft(2, '0')}-'
    '${date.day.toString().padLeft(2, '0')}';

/// Labels for [PrintService.printCreditPaymentReceipt], resolved once via
/// [fromL10n] at the point a [BuildContext]/[AppLocalizations] is
/// available, then threaded as plain strings into the context-free PDF
/// builder and (for the fast native-text case) the ESC-POS builder — same
/// pattern `ReceiptLabels` already established for the main itemized
/// receipt, which had the identical "hardcoded English regardless of app
/// language" bug before that class existed.
class _CreditPaymentLabels {
  const _CreditPaymentLabels({
    required this.title,
    required this.creditSale,
    required this.customer,
    required this.cashier,
    required this.previousBalance,
    required this.payment,
    required this.remaining,
    required this.dueDate,
    required this.method,
  });

  factory _CreditPaymentLabels.fromL10n(AppLocalizations l10n) =>
      _CreditPaymentLabels(
        title: l10n.creditPaymentReceiptTitle,
        creditSale: l10n.creditPaymentReceiptCreditSaleLabel,
        customer: l10n.receiptCustomer,
        cashier: l10n.receiptCashier,
        previousBalance: l10n.creditPaymentReceiptPreviousBalanceLabel,
        payment: l10n.creditPaymentReceiptPaymentLabel,
        remaining: l10n.creditRepaymentRemainingLabel,
        dueDate: l10n.paymentScreenCreditDueLabel,
        method: l10n.receiptPaymentMethod,
      );

  final String title;
  final String creditSale;
  final String customer;
  final String cashier;
  final String previousBalance;
  final String payment;
  final String remaining;
  final String dueDate;
  final String method;
}

final printServiceProvider = Provider<PrintService>((ref) {
  return PrintService(ref.read(apiServiceProvider), ref);
});
