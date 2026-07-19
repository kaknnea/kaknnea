/// Printing service for generating and printing receipts.
///
/// Uses the `pdf` and `printing` packages to render receipt content
/// as a PDF document and send it to a thermal printer.
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../../../core/services/api_service.dart';

/// Print service capable of rendering and printing receipts.
///
/// The receipt data comes from `GET /api/pos/sales/{id}/receipt` which returns
/// a [ReceiptDtos.ReceiptResponse](backend) with these field names:
///   saleNumber, storeName, cashierName, customerName, createdAt,
///   lines[].nameEn, lines[].qty, lines[].lineTotal,
///   subtotal, discountAmount, taxAmount, deliveryCharge, otherCharge, total,
///   footer, logoUrl
class PrintService {
  PrintService(this._api);

  final ApiService _api;

  /// Print a receipt for the given [saleId].
  /// Returns true if the print job was submitted successfully.
  Future<bool> printReceipt(int saleId) async {
    try {
      final pdfBytes = await _generateReceiptPdf(saleId);
      await Printing.layoutPdf(
        onLayout: (_) => pdfBytes,
        name: 'receipt_$saleId',
      );
      return true;
    } catch (e) {
      debugPrint('Print failed: $e');
      return false;
    }
  }

  /// Generate a PDF receipt for a completed sale.
  /// Field names match the backend ReceiptDtos.ReceiptResponse.
  Future<Uint8List> _generateReceiptPdf(int saleId) async {
    // Fetch receipt data from the API
    final receiptJson =
        await _api.get<Map<String, dynamic>>('/api/pos/sales/$saleId/receipt');

    final currency = receiptJson['currency'] as String? ?? 'USD';
    final sym = currency == 'KHR' ? '៛' : r'$';

    String fmt(num? value) {
      if (value == null) return '${sym}0.00';
      return '$sym${value.toStringAsFixed(2)}';
    }

    final doc = pw.Document();

    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.roll80,
        build: (context) {
          return pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.stretch,
            children: [
              // ── Header ──
              if (receiptJson['logoUrl'] != null &&
                  (receiptJson['logoUrl'] as String).isNotEmpty)
                pw.Image(
                  pw.MemoryImage(Uint8List.fromList(
                      (receiptJson['logoUrl'] as String).codeUnits)),
                  height: 40,
                  alignment: pw.Alignment.center,
                ),
              pw.Text(
                receiptJson['businessName'] as String? ??
                    receiptJson['storeName'] as String? ??
                    'Kaknnea POS',
                textAlign: pw.TextAlign.center,
                style: pw.TextStyle(
                  fontSize: 18,
                  fontWeight: pw.FontWeight.bold,
                ),
              ),
              if (receiptJson['address'] != null &&
                  (receiptJson['address'] as String).isNotEmpty)
                pw.Text(
                  receiptJson['address'] as String,
                  textAlign: pw.TextAlign.center,
                  style: const pw.TextStyle(fontSize: 10),
                ),
              if (receiptJson['phone'] != null &&
                  (receiptJson['phone'] as String).isNotEmpty)
                pw.Text(
                  'Tel: ${receiptJson['phone']}',
                  textAlign: pw.TextAlign.center,
                  style: const pw.TextStyle(fontSize: 10),
                ),
              pw.SizedBox(height: 4),
              pw.Text(
                'SALE RECEIPT',
                textAlign: pw.TextAlign.center,
                style: const pw.TextStyle(fontSize: 14, letterSpacing: 2),
              ),
              pw.Divider(),
              // ── Sale info ──
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text('#${receiptJson['saleNumber'] ?? saleId}',
                      style: const pw.TextStyle(fontSize: 11)),
                  pw.Text(
                    '${receiptJson['createdAt'] ?? ''}'.length >= 10
                        ? '${receiptJson['createdAt']}'.substring(0, 10)
                        : '${receiptJson['createdAt'] ?? ''}',
                    style: const pw.TextStyle(fontSize: 11),
                  ),
                ],
              ),
              pw.SizedBox(height: 4),
              if (receiptJson['cashierName'] != null)
                pw.Text('Cashier: ${receiptJson['cashierName']}',
                    style: const pw.TextStyle(fontSize: 11)),
              if (receiptJson['customerName'] != null)
                pw.Text('Customer: ${receiptJson['customerName']}',
                    style: const pw.TextStyle(fontSize: 11)),
              pw.Divider(),
              // ── Items header ──
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text('Item',
                      style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                  pw.Text('Qty',
                      style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                  pw.Text('Total',
                      style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
                ],
              ),
              pw.Divider(thickness: 0.5),
              // ── Line items ──
              ...((receiptJson['lines'] as List<dynamic>?) ?? [])
                  .map<pw.Widget>((line) {
                final m = line as Map<String, dynamic>;
                final name = (m['nameEn'] as String?) ?? '';
                final qty = (m['qty'] as num?) ?? 0;
                final lineTotal = (m['lineTotal'] as num?) ?? 0;
                return pw.Column(
                  crossAxisAlignment: pw.CrossAxisAlignment.stretch,
                  children: [
                    pw.Text(name, style: const pw.TextStyle(fontSize: 11)),
                    pw.Row(
                      mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                      children: [
                        pw.Text(
                            '  ${qty.toStringAsFixed(0)} × ${fmt(m['unitPrice'] as num?)}',
                            style: const pw.TextStyle(fontSize: 10)),
                        pw.Text(fmt(lineTotal),
                            style: const pw.TextStyle(fontSize: 11)),
                      ],
                    ),
                  ],
                );
              }).toList(),
              pw.Divider(),
              // ── Totals ──
              _totalsRow('Subtotal', receiptJson['subtotal'] as num? ?? 0, sym),
              if ((receiptJson['deliveryCharge'] as num? ?? 0) > 0)
                _totalsRow('Delivery',
                    receiptJson['deliveryCharge'] as num? ?? 0, sym),
              if ((receiptJson['otherCharge'] as num? ?? 0) > 0)
                _totalsRow('Other Charge',
                    receiptJson['otherCharge'] as num? ?? 0, sym),
              if ((receiptJson['discountAmount'] as num? ?? 0) > 0)
                _totalsRow('Discount',
                    -(receiptJson['discountAmount'] as num? ?? 0), sym),
              _totalsRow('Tax', receiptJson['taxAmount'] as num? ?? 0, sym),
              pw.Divider(),
              pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text('TOTAL',
                      style: pw.TextStyle(
                          fontWeight: pw.FontWeight.bold, fontSize: 14)),
                  pw.Text(
                    fmt(receiptJson['total'] as num?),
                    style: pw.TextStyle(
                        fontWeight: pw.FontWeight.bold, fontSize: 14),
                  ),
                ],
              ),
              if ((receiptJson['paidAmount'] as num? ?? 0) > 0)
                _totalsRow('Paid', receiptJson['paidAmount'] as num? ?? 0, sym),
              if ((receiptJson['changeAmount'] as num? ?? 0) > 0)
                _totalsRow(
                    'Change', receiptJson['changeAmount'] as num? ?? 0, sym),
              pw.Divider(),
              // ── Footer ──
              pw.Text(
                receiptJson['footer'] as String? ??
                    'Thank you for your purchase!',
                textAlign: pw.TextAlign.center,
                style:
                    pw.TextStyle(fontSize: 11, fontStyle: pw.FontStyle.italic),
              ),
              // ── QR (KHQR) if present ──
              if (receiptJson['qrImageData'] != null &&
                  (receiptJson['qrImageData'] as String).isNotEmpty)
                pw.Padding(
                  padding: const pw.EdgeInsets.only(top: 8),
                  child: pw.Image(
                    pw.MemoryImage(Uint8List.fromList(
                        (receiptJson['qrImageData'] as String).codeUnits)),
                    height: 60,
                    alignment: pw.Alignment.center,
                  ),
                ),
            ],
          );
        },
      ),
    );

    return doc.save();
  }

  pw.Widget _totalsRow(String label, num amount, String sym) {
    return pw.Padding(
      padding: const pw.EdgeInsets.symmetric(vertical: 1),
      child: pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        children: [
          pw.Text(label, style: const pw.TextStyle(fontSize: 11)),
          pw.Text('$sym${amount.toStringAsFixed(2)}',
              style: const pw.TextStyle(fontSize: 11)),
        ],
      ),
    );
  }
}

final printServiceProvider = Provider<PrintService>((ref) {
  return PrintService(ref.read(apiServiceProvider));
});
