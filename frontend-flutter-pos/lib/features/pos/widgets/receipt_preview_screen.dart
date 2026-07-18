import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/cart_provider.dart';

/// Thermal-receipt-styled print preview for completed sales.
class ReceiptPreviewScreen extends ConsumerWidget {
  final double total;
  final List<SplitRowReceipt> splits;
  final String? invoiceNumber;
  final String cashierName;

  const ReceiptPreviewScreen({
    super.key,
    required this.total,
    required this.splits,
    this.invoiceNumber,
    this.cashierName = '',
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    final totalPaid = splits.fold(0.0, (sum, s) => sum + s.amount);
    final change = totalPaid > total ? totalPaid - total : 0.0;
    final now = DateTime.now();

    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F0),
      appBar: AppBar(
        title: const Text('Print Preview'),
        backgroundColor: PosTheme.backgroundCard,
        foregroundColor: PosTheme.textPrimary,
        elevation: 0.5,
        actions: [
          IconButton(
            icon: const Icon(Icons.content_copy, size: 20),
            tooltip: 'Print copy',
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
          padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
          child: Container(
            width: 300,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(4),
              boxShadow: [
                BoxShadow(color: Colors.black.withOpacity(0.08), blurRadius: 12, offset: const Offset(0, 4)),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // ═══ HEADER ═══
                const Center(child: Text('KAKNNEA POS',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, letterSpacing: 2.5, color: PosTheme.textPrimary))),
                const SizedBox(height: 2),
                Center(child: Text('Phnom Penh, Cambodia', style: TextStyle(fontSize: 9, color: Colors.grey[500]))),
                Center(child: Text('Tel: 012 345 678', style: TextStyle(fontSize: 9, color: Colors.grey[500]))),
                Center(child: Text('VAT: KH-000-000-000', style: TextStyle(fontSize: 9, color: Colors.grey[500]))),
                const SizedBox(height: 10), _dashedDivider(), const SizedBox(height: 8),

                // ═══ INFO ═══
                _infoRow('Receipt #', invoiceNumber != null ? invoiceNumber!.padLeft(6, '0') : 'N/A'),
                _infoRow('Date', '${now.day.toString().padLeft(2, '0')}/${now.month.toString().padLeft(2, '0')}/${now.year}'),
                _infoRow('Time', '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}'),
                if (cashierName.isNotEmpty) _infoRow('Cashier', cashierName),
                const SizedBox(height: 8), _dashedDivider(), const SizedBox(height: 8),

                // ═══ ITEMS HEADER ═══
                Row(children: [
                  _cell('Qty', 28, bold: true),
                  _cell('Item', null, bold: true),
                  _cell('Price', 52, align: TextAlign.right, bold: true),
                  _cell('Total', 58, align: TextAlign.right, bold: true),
                ]),
                const SizedBox(height: 2), _solidDivider(), const SizedBox(height: 4),

                // ═══ ITEMS ═══
                if (cart.items.isEmpty)
                  Padding(padding: const EdgeInsets.symmetric(vertical: 12),
                      child: Center(child: Text('No items', style: TextStyle(fontSize: 10, color: Colors.grey[400]))))
                else
                  ...cart.items.map((item) => _buildItemLine(item)),

                const SizedBox(height: 8), _dashedDivider(), const SizedBox(height: 8),

                // ═══ TOTALS ═══
                _totalLine('Subtotal', '\$${cart.total.toStringAsFixed(2)}'),
                if (cart.discountAmount > 0) _totalLine('Discount', '-\$${cart.discountAmount.toStringAsFixed(2)}', valueColor: PosTheme.errorRed),
                const SizedBox(height: 2),
                _totalLine('TOTAL', '\$${total.toStringAsFixed(2)}', bold: true, large: true),
                const SizedBox(height: 8), _dashedDivider(), const SizedBox(height: 8),

                // ═══ PAYMENT ═══
                Text('PAYMENT', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w700, color: Colors.grey[600])),
                const SizedBox(height: 4),
                ...splits.map((s) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 1),
                  child: _totalLine(s.methodLabel, '\$${s.amount.toStringAsFixed(2)}', valueColor: _methodColor(s.methodLabel)),
                )),
                const SizedBox(height: 2),
                _totalLine('Total Paid', '\$${totalPaid.toStringAsFixed(2)}', bold: true),
                if (change > 0) _totalLine('Change', '\$${change.toStringAsFixed(2)}', valueColor: const Color(0xFF4CAF50)),

                const SizedBox(height: 12), _solidDivider(), const SizedBox(height: 12),

                // ═══ BARCODE ═══
                Center(child: Text('*${invoiceNumber?.padLeft(6, '0') ?? '000000'}*',
                    style: TextStyle(fontSize: 22, letterSpacing: 4, fontFamily: 'monospace', color: Colors.grey[800]))),
                Center(child: Text(invoiceNumber != null ? '#${invoiceNumber!.padLeft(6, '0')}' : '#000000',
                    style: TextStyle(fontSize: 9, color: Colors.grey[500]))),
                const SizedBox(height: 12),

                // ═══ FOOTER ═══
                Center(child: Text('Thank you for your purchase!',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.grey[800]))),
                Center(child: Text('Goods sold are not returnable', style: TextStyle(fontSize: 8, color: Colors.grey[400]))),
                Center(child: Text('Exchange within 7 days with receipt', style: TextStyle(fontSize: 8, color: Colors.grey[400]))),
                const SizedBox(height: 16),

                // ═══ ACTIONS ═══
                SizedBox(height: 42,
                  child: ElevatedButton.icon(
                    icon: const Icon(Icons.print, size: 17),
                    label: const Text('Print Receipt', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                    onPressed: () => _printReceipt(context),
                    style: ElevatedButton.styleFrom(backgroundColor: PosTheme.textPrimary, foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)), elevation: 0),
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(height: 38,
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.content_copy, size: 16),
                    label: const Text('Print Copy', style: TextStyle(fontSize: 13)),
                    onPressed: () => _printReceipt(context),
                    style: OutlinedButton.styleFrom(foregroundColor: PosTheme.textSecondary, side: BorderSide(color: Colors.grey[300]!), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6))),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _printReceipt(BuildContext context) {
    HapticFeedback.mediumImpact();
    final lines = <String>[
      'KAKNNEA POS',
      if (invoiceNumber != null) 'Receipt #${invoiceNumber!.padLeft(6, '0')}',
      'Cashier: ${cashierName.isEmpty ? 'N/A' : cashierName}',
      'Total: \$${total.toStringAsFixed(2)}',
      '',
      ...splits.map((s) => '${s.methodLabel}: \$${s.amount.toStringAsFixed(2)}'),
    ];
    Clipboard.setData(ClipboardData(text: lines.join('\n')));
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Receipt copied. Use platform print/share from there.'),
      ),
    );
  }

  Widget _buildItemLine(covariant dynamic item) {
    final qty = item.qty as int;
    final name = (item.product.nameEn as String).isNotEmpty ? item.product.nameEn as String : item.product.nameKm as String;
    final price = (item.product.price as num).toDouble();
    final lineTotal = price * qty;
    final note = item.note as String?;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _cell('$qty', 28),
          Expanded(child: Text(name, style: const TextStyle(fontSize: 10), maxLines: 2, overflow: TextOverflow.ellipsis)),
          _cell('\$${price.toStringAsFixed(2)}', 52, align: TextAlign.right),
          _cell('\$${lineTotal.toStringAsFixed(2)}', 58, align: TextAlign.right, fontWeight: FontWeight.w700),
        ]),
        if (note != null && note.isNotEmpty)
          Padding(padding: const EdgeInsets.only(left: 28, top: 1),
              child: Text('  Note: $note', style: TextStyle(fontSize: 8, color: Colors.grey[500], fontStyle: FontStyle.italic))),
      ]),
    );
  }

  Widget _cell(String text, double? width, {TextAlign align = TextAlign.left, bool bold = false, FontWeight fontWeight = FontWeight.w500}) {
    return SizedBox(width: width, child: Text(text, textAlign: align,
        style: TextStyle(fontSize: 9, fontWeight: bold ? FontWeight.w700 : fontWeight, color: PosTheme.textPrimary)));
  }

  Widget _infoRow(String label, String value) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 1),
    child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
      Text('$label:', style: TextStyle(fontSize: 9, color: Colors.grey[500])),
      Text(value, style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w600, color: PosTheme.textPrimary)),
    ]),
  );

  Widget _totalLine(String label, String value, {Color? valueColor, bool bold = false, bool large = false}) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 1),
    child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
      Text(label, style: TextStyle(fontSize: large ? 12 : 10, fontWeight: bold ? FontWeight.w800 : FontWeight.w600, color: PosTheme.textPrimary)),
      Text(value, style: TextStyle(fontSize: large ? 12 : 10, fontWeight: FontWeight.w800, color: valueColor ?? PosTheme.textPrimary)),
    ]),
  );

  Widget _solidDivider() => Container(height: 1, color: PosTheme.dividerColor);

  Widget _dashedDivider() => LayoutBuilder(builder: (ctx, constraints) {
    const dashW = 5.0; const gap = 3.0;
    final count = (constraints.constrainWidth() / (dashW + gap)).floor();
    return Wrap(runSpacing: 0, children: List.generate(count, (i) => Container(width: dashW, height: 1, color: PosTheme.dividerColor, margin: EdgeInsets.only(right: gap))));
  });

  Color _methodColor(String label) {
    switch (label) {
      case 'Cash': return const Color(0xFF4CAF50);
      case 'Card': return const Color(0xFF2196F3);
      case 'ABA Pay': return const Color(0xFFE91E63);
      case 'KHQR': return const Color(0xFF9C27B0);
      case 'Bank Transfer': return const Color(0xFF607D8B);
      case 'Wing': return const Color(0xFFFF5722);
      case 'ACLEDA': return const Color(0xFF795548);
      case 'Check': return const Color(0xFFFF9800);
      default: return PosTheme.textPrimary;
    }
  }
}

class SplitRowReceipt {
  final String methodLabel;
  final double amount;
  SplitRowReceipt({required this.methodLabel, required this.amount});
}
