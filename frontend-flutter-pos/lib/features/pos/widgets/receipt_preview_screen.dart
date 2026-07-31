import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/config/currency_utils.dart';
import '../models/cart_models.dart';

/// Minimalist thermal receipt preview inspired by Apple / MUJI design.
/// Black text on white, generous spacing, monospaced font, clean alignment.
/// Optimised for 58 mm and 80 mm thermal receipt printers.
class ReceiptPreviewScreen extends ConsumerWidget {
  final double total;
  final double subtotal;
  final List<SplitRowReceipt> splits;
  final String? invoiceNumber;
  final String cashierName;
  final List<CartItem>? saleItems;
  final String? qrCodeBase64;
  final String? businessName;
  final String? businessAddress;
  final String? businessPhone;
  final String? currency;
  final String? footer;
  final String? saleDate;
  final String? saleTime;

  const ReceiptPreviewScreen({
    super.key,
    required this.total,
    this.subtotal = 0,
    required this.splits,
    this.invoiceNumber,
    this.cashierName = '',
    this.saleItems,
    this.qrCodeBase64,
    this.businessName,
    this.businessAddress,
    this.businessPhone,
    this.currency,
    this.footer,
    this.saleDate,
    this.saleTime,
  });

  String _fmt(double v) => formatAmount(v, currency);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final items = saleItems ?? [];
    final computedSubtotal = subtotal > 0
        ? subtotal
        : items.fold(0.0, (s, i) => s + i.lineTotal);
    final totalPaid = splits.fold(0.0, (sum, s) => sum + s.amount);
    final change = totalPaid > total ? totalPaid - total : 0.0;
    final now = DateTime.now();
    // Use actual sale date/time when provided
    final dispDate = saleDate ??
        '${now.day.toString().padLeft(2, '0')}/${now.month.toString().padLeft(2, '0')}/${now.year}';
    final dispTime = saleTime ??
        '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}';
    final displayInvoice = invoiceNumber ?? 'N/A';
    final sym = currencySymbol(currency);
    // Estimate exchange rate: if currency is KHR, show rate; otherwise skip.
    final bool showExchange = currency?.toUpperCase() == 'KHR';
    // Total in KHR (backend total is already in KHR when currency=KHR)
    final khrTotal = showExchange ? total : 0.0;

    return Scaffold(
      backgroundColor: const Color(0xFFF8F8F6),
      appBar: AppBar(
        title: const Text('Receipt Preview'),
        backgroundColor: Colors.white,
        foregroundColor: Colors.black87,
        elevation: 0.5,
        actions: [
          IconButton(
            icon: const Icon(Icons.content_copy, size: 20),
            tooltip: 'Copy receipt text',
            onPressed: () => _printReceipt(context),
          ),
          IconButton(
            icon: const Icon(Icons.print, size: 22),
            tooltip: 'Print',
            onPressed: () => _printReceipt(context),
          ),
          IconButton(
            icon: const Icon(Icons.close, size: 22),
            onPressed: () => Navigator.of(context).pop(),
          ),
        ],
      ),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 16),
          child: _ReceiptPaper(
            width: 300,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // ═══════════════════════════════════════════
                //  HEADER
                // ═══════════════════════════════════════════
                const _Spacer(20),
                const Center(
                    child:
                        _Text('KAKNNEA', 22, bold: true, letterSpacing: 4.0)),
                const _Spacer(6),
                if (businessAddress != null && businessAddress!.isNotEmpty)
                  Center(child: _Text(businessAddress!, 8, color: _grey)),
                if (businessPhone != null && businessPhone!.isNotEmpty)
                  Center(child: _Text('Tel: $businessPhone', 8, color: _grey)),
                const _Spacer(6),
                _dashed,
                const _Spacer(10),

                // ═══════════════════════════════════════════
                //  INFO
                // ═══════════════════════════════════════════
                _info('Receipt No.', displayInvoice),
                _info('Date', dispDate),
                _info('Time', dispTime),
                if (cashierName.isNotEmpty) _info('Cashier', cashierName),
                const _Spacer(10),
                _dashed,
                const _Spacer(10),

                // ═══════════════════════════════════════════
                //  ITEMS HEADER
                // ═══════════════════════════════════════════
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    const _Text('Description', 8, bold: true, color: _greyDark),
                    const Spacer(),
                    _Text('Qty', 8,
                        bold: true,
                        color: _greyDark,
                        width: 32,
                        align: TextAlign.right),
                    _Text('Total', 8,
                        bold: true,
                        color: _greyDark,
                        width: 60,
                        align: TextAlign.right),
                  ],
                ),
                const _Spacer(4),
                _solid,
                const _Spacer(8),

                // ═══════════════════════════════════════════
                //  ITEMS
                // ═══════════════════════════════════════════
                if (items.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Center(child: _Text('No items', 9, color: _grey)),
                  )
                else
                  ...List.generate(items.length, (i) {
                    final item = items[i];
                    final isLast = i == items.length - 1;
                    return Column(
                      children: [
                        _buildRow(item),
                        if (!isLast) const _Spacer(6),
                      ],
                    );
                  }),

                const _Spacer(10),
                _dashed,
                const _Spacer(10),

                // ═══════════════════════════════════════════
                //  TOTALS
                // ═══════════════════════════════════════════
                _total('Subtotal', _fmt(computedSubtotal)),
                const _Spacer(3),
                _total('TOTAL', _fmt(total), bold: true, large: true),
                const _Spacer(14),
                _dashed,
                const _Spacer(10),

                // ═══════════════════════════════════════════
                //  PAYMENT
                // ═══════════════════════════════════════════
                _total('Paid', _fmt(totalPaid), bold: true),
                const _Spacer(3),
                if (change > 0) _total('Change', _fmt(change), color: _green),
                if (change > 0) const _Spacer(10),
                if (change > 0) _dashed,
                if (change > 0) const _Spacer(10),

                // ═══════════════════════════════════════════
                //  EXCHANGE RATE
                // ═══════════════════════════════════════════
                if (showExchange) ...[
                  Center(
                      child: _Text('─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─', 8, color: _grey)),
                  const _Spacer(8),
                  Center(
                      child: _Text('Exchange Rate', 8,
                          bold: true, color: _greyDark)),
                  const _Spacer(4),
                  Center(child: _Text('1 USD = 4,100 KHR', 9, bold: true)),
                  const _Spacer(4),
                  Center(
                      child: _Text('Total:  ${_fmt(khrTotal)}', 9, bold: true)),
                  const _Spacer(10),
                  _solid,
                  const _Spacer(10),
                ],

                // ═══════════════════════════════════════════
                //  QR CODE
                // ═══════════════════════════════════════════
                if (qrCodeBase64 != null && qrCodeBase64!.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Center(
                      child: Image.memory(
                        base64Decode(qrCodeBase64!),
                        width: 72,
                        height: 72,
                        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                      ),
                    ),
                  ),

                // ═══════════════════════════════════════════
                //  FOOTER
                // ═══════════════════════════════════════════
                const _Spacer(12),
                Center(child: _Text('Thank you ❤️', 12, bold: true)),
                const _Spacer(4),
                Center(child: _Text('www.kaknnea.com', 8, color: _grey)),
                const _Spacer(2),
                Center(child: _Text('Powered by KAKNNEA', 7, color: _grey)),
                const _Spacer(20),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ── Build helpers ────────────────────────────────

  Widget _buildRow(CartItem item) {
    final qty = item.qty;
    final name = item.product.nameEn.isNotEmpty
        ? item.product.nameEn
        : item.product.nameKm;
    final note = item.note;
    final modifierSummary = item.modifierSummaryText;
    final modifierDelta = item.modifierPriceDelta;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _Text(name, 9)),
            _Text('$qty', 9, width: 32, align: TextAlign.right),
            _Text(_fmt(item.lineTotal), 9,
                width: 60, align: TextAlign.right, bold: true),
          ],
        ),
        if (modifierDelta != 0)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(
                'Base: ${_fmt(item.product.price)} + Modifiers: ${_fmt(modifierDelta)}',
                7,
                color: _grey),
          ),
        if (modifierSummary.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(modifierSummary, 7, color: _grey),
          ),
        if (note != null && note.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: _Text(note, 7, color: _grey),
          ),
      ],
    );
  }

  Widget _info(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        _Text(label, 8, color: _grey),
        _Text(value, 8, bold: true),
      ]),
    );
  }

  Widget _total(String label, String value,
      {bool bold = false, bool large = false, Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        _Text(label, bold ? 10 : 9, bold: bold),
        _Text(value, large ? 16 : 10, bold: bold, color: color),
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
                width: 4, height: 1, child: Container(color: Colors.grey[300])),
          ),
        ),
      );

  Widget get _solid => Container(height: 1, color: Colors.grey[300]);

  // ── Print action ─────────────────────────────────
  // Uses PrintService to render a proper PDF receipt via the printing package.
  // Falls back to plain-text clipboard copy.

  void _printReceipt(BuildContext context) {
    HapticFeedback.mediumImpact();

    // Build the plain-text version (always copy to clipboard as fallback)
    final now = DateTime.now();
    final inv = invoiceNumber ?? 'N/A';
    final buf = StringBuffer()
      ..writeln()
      ..writeln('       KAKNNEA')
      ..writeln();
    if (businessAddress != null) buf.writeln('  $businessAddress');
    if (businessPhone != null) buf.writeln('  Tel: $businessPhone');
    buf.writeln();
    buf.writeln('  Receipt No.  $inv');
    buf.writeln(
        '  Date         ${now.day.toString().padLeft(2, '0')}/${now.month.toString().padLeft(2, '0')}/${now.year}');
    buf.writeln(
        '  Time         ${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}');
    if (cashierName.isNotEmpty) buf.writeln('  Cashier      $cashierName');
    buf.writeln();
    buf.writeln('  Description           Qty   Total');
    buf.writeln('  ───────────────────────────────');
    final items = saleItems ?? [];
    final sub = subtotal > 0
        ? subtotal
        : items.fold(0.0, (s, i) => s + i.lineTotal);
    final paid = splits.fold(0.0, (sum, s) => sum + s.amount);
    final chg = paid > total ? paid - total : 0.0;
    for (final item in items) {
      final qty = item.qty;
      final name = item.product.nameEn.isNotEmpty
          ? item.product.nameEn
          : item.product.nameKm;
      buf.writeln(
          '  ${name.padRight(20)} $qty${_fmt(item.lineTotal).padLeft(8)}');
      if (item.modifierSummaryText.isNotEmpty) {
        buf.writeln('    ${item.modifierSummaryText}');
      }
    }
    buf.writeln();
    buf.writeln('  Subtotal${_fmt(sub).padLeft(24)}');
    buf.writeln('  TOTAL${_fmt(total).padLeft(28)}');
    buf.writeln();
    buf.writeln('  Paid${_fmt(paid).padLeft(28)}');
    if (chg > 0) buf.writeln('  Change${_fmt(chg).padLeft(26)}');
    buf.writeln();
    buf.writeln('       Thank you ❤️');
    buf.writeln('     www.kaknnea.com');
    buf.writeln('   Powered by KAKNNEA');
    Clipboard.setData(ClipboardData(text: buf.toString()));

    // Use Printing.layoutPdf directly to render and print a PDF receipt.
    // This works without needing ref/PrintService since we have all data locally.
    _printPdf(context, buf.toString());
  }

  /// Render and print a PDF receipt using the `printing` package directly.
  void _printPdf(BuildContext context, String text) async {
    try {
      // Use the printing package's built-in PDF printing
      await Printing.layoutPdf(
        onLayout: (format) async {
          final doc = pw.Document();
          doc.addPage(
            pw.Page(
              pageFormat: PdfPageFormat.roll80,
              build: (ctx) => pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                children: text
                    .split('\n')
                    .map((line) => pw.Text(
                          line,
                          style: const pw.TextStyle(
                            fontSize: 10,
                          ),
                        ))
                    .toList(),
              ),
            ),
          );
          return doc.save();
        },
        name: 'receipt_${invoiceNumber ?? "preview"}',
      );
    } catch (e) {
      debugPrint('PDF print failed: $e');
      // Fallback: already copied to clipboard, show message
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Receipt text copied to clipboard.'),
          ),
        );
      }
    }
  }
}

// ── Reusable styled text widget ───────────────────

const _grey = Color(0xFF999999);
const _greyDark = Color(0xFF666666);
const _green = Color(0xFF4CAF50);

class _Text extends StatelessWidget {
  final String data;
  final double size;
  final bool bold;
  final Color? color;
  final double? width;
  final TextAlign align;
  final double letterSpacing;
  const _Text(this.data, this.size,
      {this.bold = false,
      this.color,
      this.width,
      this.align = TextAlign.left,
      this.letterSpacing = 0.0});

  @override
  Widget build(BuildContext context) {
    final widget = Text(
      data,
      textAlign: align,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(
        fontFamily: 'monospace',
        fontSize: size,
        fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
        color: color ?? Colors.black,
        letterSpacing: letterSpacing,
        height: 1.3,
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
/// thermal receipt paper.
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
              offset: const Offset(0, 4)),
        ],
      ),
      child: child,
    );
  }
}

class SplitRowReceipt {
  final String methodLabel;
  final double amount;
  SplitRowReceipt({required this.methodLabel, required this.amount});
}
