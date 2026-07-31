import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/config/pos_theme.dart';
import '../../../core/config/currency_utils.dart';
import '../services/sale_service.dart';
import '../services/print_service.dart';
import '../providers/cart_provider.dart';
import '../providers/held_ticket_provider.dart';
import '../providers/waiting_ticket_provider.dart' as waiting;
import '../models/cart_models.dart';
import '../models/receipt_models.dart';
import '../widgets/receipt_preview_screen.dart';

// ═══════════════════════════════════════════════════════════════════
// Enums
// ═══════════════════════════════════════════════════════════════════
enum PaymentState { idle, splitting, completed, failed }

enum PaymentMethod {
  cash,
  card,
  aba,
  khqr,
  bankTransfer,
  wing,
  acleda,
  check,
  other
}

extension PaymentMethodX on PaymentMethod {
  String get label {
    switch (this) {
      case PaymentMethod.cash:
        return 'Cash';
      case PaymentMethod.card:
        return 'Card';
      case PaymentMethod.aba:
        return 'ABA Pay';
      case PaymentMethod.khqr:
        return 'KHQR';
      case PaymentMethod.bankTransfer:
        return 'Bank Transfer';
      case PaymentMethod.wing:
        return 'Wing';
      case PaymentMethod.acleda:
        return 'ACLEDA';
      case PaymentMethod.check:
        return 'Check';
      case PaymentMethod.other:
        return 'Other';
    }
  }

  String get code {
    switch (this) {
      case PaymentMethod.cash:
        return 'CASH';
      case PaymentMethod.card:
        return 'CARD';
      case PaymentMethod.aba:
        return 'ABA';
      case PaymentMethod.khqr:
        return 'KHQR';
      case PaymentMethod.bankTransfer:
        return 'BANK_TRANSFER';
      case PaymentMethod.wing:
        return 'WING';
      case PaymentMethod.acleda:
        return 'ACLEDA';
      case PaymentMethod.check:
        return 'CHECK';
      case PaymentMethod.other:
        return 'OTHER';
    }
  }

  IconData get icon {
    switch (this) {
      case PaymentMethod.cash:
        return Icons.money;
      case PaymentMethod.card:
        return Icons.credit_card;
      case PaymentMethod.aba:
        return Icons.phone_android;
      case PaymentMethod.khqr:
        return Icons.qr_code;
      case PaymentMethod.bankTransfer:
        return Icons.account_balance;
      case PaymentMethod.wing:
        return Icons.phone_iphone;
      case PaymentMethod.acleda:
        return Icons.account_balance;
      case PaymentMethod.check:
        return Icons.receipt;
      case PaymentMethod.other:
        return Icons.payment;
    }
  }

  Color get color {
    switch (this) {
      case PaymentMethod.cash:
        return const Color(0xFF4CAF50);
      case PaymentMethod.card:
        return const Color(0xFF2196F3);
      case PaymentMethod.aba:
        return const Color(0xFFE91E63);
      case PaymentMethod.khqr:
        return const Color(0xFF9C27B0);
      case PaymentMethod.bankTransfer:
        return const Color(0xFF607D8B);
      case PaymentMethod.wing:
        return const Color(0xFFFF5722);
      case PaymentMethod.acleda:
        return const Color(0xFF795548);
      case PaymentMethod.check:
        return const Color(0xFFFF9800);
      case PaymentMethod.other:
        return const Color(0xFF9E9E9E);
    }
  }

  static PaymentMethod fromCode(String code) {
    switch (code.toUpperCase()) {
      case 'CASH':
        return PaymentMethod.cash;
      case 'CARD':
        return PaymentMethod.card;
      case 'ABA':
        return PaymentMethod.aba;
      case 'KHQR':
        return PaymentMethod.khqr;
      case 'BANK_TRANSFER':
        return PaymentMethod.bankTransfer;
      case 'WING':
        return PaymentMethod.wing;
      case 'ACLEDA':
        return PaymentMethod.acleda;
      case 'CHECK':
        return PaymentMethod.check;
      default:
        return PaymentMethod.other;
    }
  }
}

enum SplitStatus { pending, authorizing, authorized, failed }

/// A single split row in the payment workflow.
class SplitRow {
  int id;
  PaymentMethod method;
  double amount;
  SplitStatus status;

  SplitRow({
    required this.id,
    this.method = PaymentMethod.cash,
    this.amount = 0,
    this.status = SplitStatus.pending,
  });
}

// ═══════════════════════════════════════════════════════════════════
// Screen
// ═══════════════════════════════════════════════════════════════════
class PaymentScreen extends ConsumerStatefulWidget {
  final double total;
  final List<Map<String, dynamic>>? saleLines;
  final int? customerId;
  final int? tableId;
  final int waitingNumber;

  /// Backend id of the held ticket this cart was resumed from, if any —
  /// once payment succeeds, that ticket is released (see
  /// `_submitSaleToBackend`) so it doesn't linger as a phantom
  /// in-progress entry that can never be resumed again.
  final int? heldTicketId;

  const PaymentScreen({
    super.key,
    required this.total,
    this.saleLines,
    this.customerId,
    this.tableId,
    required this.waitingNumber,
    this.heldTicketId,
  });

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  PaymentState _paymentState = PaymentState.idle;

  List<SplitRow> _splits = [];
  int _splitCount = 1;
  int _processingIndex = -1;

  final _emailCtl = TextEditingController();

  // Holds the completed sale response from backend
  SaleResponse? _completedSale;
  ReceiptResponse? _completedReceipt;
  List<CartItem> _savedSaleItems = [];
  bool _isSubmitting = false;
  String _currency = 'USD';

  // Stable idempotency key for this checkout. Generated once so that a retry
  // after a timeout/network error reuses the same key; the backend dedupes on
  // `clientRef` (SaleService.findByClientRef) and returns the existing sale
  // instead of creating a duplicate.
  final String _clientRef = const Uuid().v4();

  /// Get the order mode string from the current cart state.
  String _getOrderModeFromCart() {
    try {
      final mode = ref.read(cartProvider).orderMode;
      switch (mode) {
        case OrderMode.dineIn:
          return 'DINE_IN';
        case OrderMode.takeaway:
          return 'TAKEAWAY';
        case OrderMode.delivery:
          return 'DELIVERY';
      }
    } catch (_) {}
    return 'DINE_IN';
  }

  /// Load discount presets from backend settings.
  List<double> _quickCashAmounts() {
    // Default quick-cash amounts matching Loyverse style
    return [1, 5, 10, 20, 50, 100];
  }

  double get _totalPaid => _splits
      .where((s) => s.status == SplitStatus.authorized)
      .fold(0.0, (sum, s) => sum + s.amount);

  bool get _allPaid =>
      _splits.isNotEmpty &&
      _splits.every((s) => s.status == SplitStatus.authorized);

  @override
  void initState() {
    super.initState();
    _resetSplits();
    // Read currency from settings
    try {
      final cur = readCurrency(ref);
      if (cur.isNotEmpty) _currency = cur;
    } catch (_) {}
  }

  @override
  void dispose() {
    _emailCtl.dispose();
    super.dispose();
  }

  // ── Split arithmetic ──

  void _resetSplits() {
    _splitCount = 1;
    _splits = [SplitRow(id: 0)];
    _rebalance();
    _paymentState = PaymentState.idle;
    _processingIndex = -1;
    setState(() {});
  }

  /// Distribute [widget.total] across all rows equally.
  /// Last row absorbs the cent remainder.
  void _rebalance() {
    if (_splits.isEmpty) return;
    final total = widget.total;
    final count = _splits.length;
    final floorCents = (total * 100 / count).floor();
    final remainder = (total * 100).round() - floorCents * count;
    for (int i = 0; i < count; i++) {
      final cents = (i < count - 1) ? floorCents : floorCents + remainder;
      _splits[i].amount = cents / 100.0;
    }
  }

  void _increaseSplits() {
    if (_splitCount >= 6) return;
    _splitCount++;
    _splits.add(SplitRow(id: _splits.length));
    _rebalance();
    setState(() {});
  }

  void _decreaseSplits() {
    if (_splitCount <= 1) return;
    _splitCount--;
    _splits.removeLast();
    _rebalance();
    setState(() {});
  }

  void _updateSplitMethod(int index, PaymentMethod method) {
    setState(() => _splits[index].method = method);
  }

  void _updateSplitAmount(int index, double amount) {
    setState(() {
      _splits[index].amount = amount.clamp(0, widget.total);
    });
  }

  // ── State machine transitions ──

  void _enterSplitMode() {
    _paymentState = PaymentState.splitting;
    _processingIndex = -1;
    _rebalance();
    setState(() {});
  }

  /// Process a single split row (individual Charge button).
  Future<void> _chargeSplit(int index) async {
    if (_processingIndex >= 0) return;
    setState(() {
      _processingIndex = index;
      _splits[index].status = SplitStatus.authorizing;
    });
    await Future.delayed(const Duration(milliseconds: 500));
    if (!mounted) return;
    setState(() {
      _splits[index].status = SplitStatus.authorized;
      _processingIndex = -1;
    });
  }

  void _payFullAmount() {
    _splits = [SplitRow(id: 0)];
    _splits[0].amount = widget.total;
    _splits[0].status = SplitStatus.authorized;
    _submitSaleToBackend();
  }

  /// Pay with a quick-cash amount (Loyverse-style preset).
  void _payQuickCash(double cashAmount) {
    final amount = cashAmount > widget.total ? widget.total : cashAmount;
    _splits = [SplitRow(id: 0)];
    _splits[0].amount = amount;
    _splits[0].method = PaymentMethod.cash;
    _splits[0].status = SplitStatus.authorized;
    _submitSaleToBackend();
  }

  /// Submit the sale and all payments to the backend API.
  Future<void> _submitSaleToBackend() async {
    if (_isSubmitting) return;
    setState(() => _isSubmitting = true);

    try {
      // Keep a snapshot because the cart is cleared after payment succeeds.
      final CartState cartSnapshot = ref.read(cartProvider);
      final List<CartItem> saleItems = List<CartItem>.from(cartSnapshot.items);
      final OrderMode saleOrderMode = cartSnapshot.orderMode;

      final saleService = ref.read(saleServiceProvider);
      final printService = ref.read(printServiceProvider);

      // Build sale request from splits
      final payments = _splits
          .where((s) => s.status == SplitStatus.authorized)
          .map((s) => {'method': s.method.code, 'amount': s.amount})
          .toList();

      final request = <String, dynamic>{
        'lines': widget.saleLines ?? [],
        'clientRef': _clientRef,
        if (widget.customerId != null) 'customerId': widget.customerId,
        if (widget.tableId != null) 'tableId': widget.tableId,
        'orderMode': _getOrderModeFromCart(),
        if (payments.isNotEmpty) 'payments': payments,
      };

      // Create sale
      final saleResponse = await saleService.createSale(request);
      final saleId = saleResponse.id;

      // Save cart items before clearing (for receipt preview).
      _savedSaleItems = saleItems;

      SaleResponse? payResponse;

      // Process payments if any.
      if (payments.isNotEmpty) {
        payResponse = await saleService.paySale(saleId, payments);
      } else {
        payResponse = saleResponse;
      }

      if (!mounted) return;

      // This cart came from a held ticket and just became a real sale —
      // release the original ticket so it doesn't linger as a phantom
      // in-progress entry that can never be resumed again.
      if (widget.heldTicketId != null) {
        unawaited(
          ref
              .read(heldTicketProvider.notifier)
              .releaseTicketById(widget.heldTicketId!),
        );
      }

      // Add the paid order to the local waiting-number list.
      // The backend currently does not store waiting numbers.
      try {
        await ref.read(waiting.waitingNumberServiceProvider).saveWaitingTicket(
              waitingNumber: widget.waitingNumber,
              items: saleItems,
              orderMode: saleOrderMode,
              status: WaitingTicketStatus.paid,
              total: widget.total,
              orderId: saleId,
            );

        // Refresh the dialog opened by clicking "Ticket".
        ref.invalidate(waitingTicketsProvider);
      } catch (e) {
        // Payment already succeeded, so a local queue-storage failure must not
        // change the sale to a failed payment.
        debugPrint('Waiting ticket save failed (non-fatal): $e');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                  'Payment succeeded, but waiting ticket was not saved: $e'),
              backgroundColor: PosTheme.warningAmber,
            ),
          );
        }
      }

      // Clear the sold cart but keep its waiting number reserved.
      // It is released only when the customer presses "Collected".
      await ref.read(cartProvider.notifier).clear(
            releaseWaitingNumber: false,
          );

      // Update UI to completed state
      if (mounted) {
        setState(() {
          _completedSale = payResponse;
          _paymentState = PaymentState.completed;
          _isSubmitting = false;
        });
      }

      // Fetch receipt data (non-blocking — UI already shows success)
      unawaited(() async {
        try {
          if (mounted) {
            final raw = await saleService.getReceipt(saleId);
            if (mounted) {
              setState(() => _completedReceipt = ReceiptResponse.fromJson(raw));
            }
          }
        } catch (e) {
          debugPrint('Receipt fetch failed (non-fatal): $e');
        }
      }());

      // Auto-print if enabled in settings (fire-and-forget, won't block UX)
      unawaited(printService.printReceipt(saleId));
    } catch (e) {
      debugPrint('Sale submission failed: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Sale failed: $e'),
            backgroundColor: PosTheme.errorRed,
            action: SnackBarAction(
              label: 'Retry',
              textColor: Colors.white,
              onPressed: _submitSaleToBackend,
            ),
          ),
        );
        setState(() {
          _paymentState = PaymentState.failed;
          _isSubmitting = false;
        });
      }
    }
  }

  void _done() {
    // The cart was already cleared after the sale was submitted successfully.
    Navigator.of(context).popUntil((r) => r.isFirst);
  }

  void _newSale() {
    // Return to the POS. The completed sale's waiting number remains active.
    Navigator.of(context).popUntil((r) => r.isFirst);
  }

  /// Show dialog to edit a split's amount.
  Future<void> _showAmountEditor(int index) async {
    final split = _splits[index];
    final ctl = TextEditingController(text: split.amount.toStringAsFixed(2));
    final result = await showDialog<double>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Split ${index + 1} Amount'),
        content: TextField(
          controller: ctl,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          inputFormatters: [
            FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}'))
          ],
          decoration: const InputDecoration(
            prefixText: '\$ ',
            border: OutlineInputBorder(),
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () {
              final amt = double.tryParse(ctl.text) ?? 0;
              Navigator.pop(ctx, amt);
            },
            child: const Text('Apply'),
          ),
        ],
      ),
    );
    if (result != null && mounted) {
      _updateSplitAmount(index, result.clamp(0, widget.total));
    }
    ctl.dispose();
  }

  // ═══════════════════════════════════════════════════════════════
  // BUILD
  // ═══════════════════════════════════════════════════════════════
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: PosTheme.backgroundPage,
      appBar: _buildAppBar(),
      body: _buildBody(),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    String title;
    switch (_paymentState) {
      case PaymentState.idle:
        title = 'Checkout';
        break;
      case PaymentState.splitting:
        title = 'Split Payment';
        break;
      case PaymentState.completed:
        title = 'Payment Complete';
        break;
      case PaymentState.failed:
        title = 'Payment Failed';
        break;
    }
    return AppBar(
      title: Text(title),
      leading: IconButton(
        icon: const Icon(Icons.arrow_back),
        onPressed: () {
          if (_paymentState == PaymentState.completed) {
            Navigator.of(context).popUntil((r) => r.isFirst);
          } else {
            Navigator.of(context).pop();
          }
        },
      ),
      backgroundColor: PosTheme.backgroundCard,
      foregroundColor: PosTheme.textPrimary,
      elevation: 0.5,
      actions: [
        if (_paymentState == PaymentState.splitting && _splits.length > 1)
          TextButton(onPressed: _resetSplits, child: const Text('Reset')),
      ],
    );
  }

  Widget _buildBody() {
    switch (_paymentState) {
      case PaymentState.idle:
      case PaymentState.splitting:
        return _buildTwoColumn();
      case PaymentState.completed:
        return _buildCompleted();
      case PaymentState.failed:
        return _buildFailed();
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // 2-COLUMN: Left = Cart Items , Right = Payment / Splits
  // ═══════════════════════════════════════════════════════════════
  Widget _buildTwoColumn() {
    final cart = ref.watch(cartProvider);
    final isIdle = _paymentState == PaymentState.idle;

    return Row(
      children: [
        // ─── LEFT: Cart items ───
        Expanded(
          flex: 5,
          child: Container(
            color: Colors.white,
            child: Column(
              children: [
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                  decoration: const BoxDecoration(
                      border: Border(
                          bottom: BorderSide(color: PosTheme.dividerColor))),
                  child: Row(children: [
                    const Icon(Icons.shopping_cart,
                        size: 18, color: PosTheme.textSecondary),
                    const SizedBox(width: 8),
                    Text('Cart (${cart.items.length})',
                        style: const TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w700)),
                  ]),
                ),
                Expanded(
                  child: cart.items.isEmpty
                      ? const Center(
                          child: Text('Cart is empty',
                              style: TextStyle(color: PosTheme.textHint)))
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 8),
                          itemCount: cart.items.length,
                          itemBuilder: (ctx, i) => _cartItemRow(cart.items[i]),
                        ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                  decoration: const BoxDecoration(
                      border: Border(
                          top: BorderSide(color: PosTheme.dividerColor))),
                  child: Column(children: [
                    _calcRow('Subtotal', formatAmount(cart.total, _currency)),
                    if (cart.discountAmount > 0)
                      _calcRow('Discount',
                          '-${formatAmount(cart.discountAmount, _currency)}',
                          valueColor: PosTheme.errorRed),
                    const Divider(height: 16),
                    _calcRow('Total', formatAmount(widget.total, _currency),
                        bold: true, large: true),
                  ]),
                ),
              ],
            ),
          ),
        ),
        const VerticalDivider(width: 1, color: PosTheme.dividerColor),
        // ─── RIGHT: Payment panel ───
        Expanded(
          flex: 5,
          child: isIdle ? _rightIdle() : _rightSplitPanel(),
        ),
      ],
    );
  }

  Widget _cartItemRow(CartItem item) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [
          Container(
            width: 26,
            height: 26,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: PosTheme.primaryGreen.withOpacity(0.1),
                borderRadius: BorderRadius.circular(6)),
            child: Text('${item.qty}',
                style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                    color: PosTheme.primaryGreen)),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.product.nameEn.isNotEmpty
                      ? item.product.nameEn
                      : item.product.nameKm,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style:
                      const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                ),
                if (item.modifierSummaryText.isNotEmpty)
                  Text(
                    item.modifierSummaryText,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 11,
                        color: PosTheme.textHint,
                        fontStyle: FontStyle.italic),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(formatAmount(item.lineTotal, _currency),
              style:
                  const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
        ]),
      );

  Widget _calcRow(String label, String value,
          {Color? valueColor, bool bold = false, bool large = false}) =>
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child:
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(label,
              style: TextStyle(
                  fontSize: large ? 15 : 13,
                  fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
                  color: PosTheme.textSecondary)),
          Text(value,
              style: TextStyle(
                  fontSize: large ? 20 : 14,
                  fontWeight: FontWeight.w800,
                  color: valueColor ?? PosTheme.textPrimary)),
        ]),
      );

  // ═══════════════════════════════════════════════════════════════
  // RIGHT PANEL: IDLE
  // ═══════════════════════════════════════════════════════════════
  Widget _rightIdle() => Container(
        color: PosTheme.backgroundPage,
        child: Column(children: [
          const Spacer(flex: 1),
          // ── Large total ──
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28),
            child: Column(children: [
              Text(formatAmount(widget.total, _currency),
                  style: const TextStyle(
                      fontSize: 48,
                      fontWeight: FontWeight.w800,
                      color: PosTheme.textPrimary)),
              const SizedBox(height: 6),
              const Text('Total Due',
                  style:
                      TextStyle(fontSize: 14, color: PosTheme.textSecondary)),
            ]),
          ),
          const Spacer(flex: 1),
          // ── Quick-cash amounts (Loyverse-style) ──
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Quick Cash',
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: PosTheme.textSecondary)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _quickCashAmounts().map((amount) {
                    final isExact = amount == widget.total;
                    return SizedBox(
                      width: 82,
                      height: 44,
                      child: ElevatedButton(
                        onPressed: () => _payQuickCash(amount.toDouble()),
                        style: ElevatedButton.styleFrom(
                          backgroundColor:
                              isExact ? PosTheme.primaryGreen : Colors.white,
                          foregroundColor:
                              isExact ? Colors.white : PosTheme.textPrimary,
                          side: BorderSide(
                              color: isExact
                                  ? PosTheme.primaryGreen
                                  : PosTheme.borderColor),
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(PosTheme.radiusSmall),
                          ),
                          padding: EdgeInsets.zero,
                          elevation: 0,
                        ),
                        child: Text(
                          isExact ? 'Exact' : '\$$amount',
                          style: const TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          // ── Action buttons ──
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28),
            child: SizedBox(
              width: double.infinity,
              height: 56,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.call_split, size: 22),
                label: const Text('Split Payment',
                    style:
                        TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                onPressed: _enterSplitMode,
                style: ElevatedButton.styleFrom(
                    backgroundColor: PosTheme.primaryGreen,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(PosTheme.radiusMedium))),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28),
            child: SizedBox(
              width: double.infinity,
              height: 56,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.payment, size: 22),
                label: const Text('Pay Full Amount',
                    style:
                        TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                onPressed: _payFullAmount,
                style: ElevatedButton.styleFrom(
                    backgroundColor: PosTheme.accentBlue,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(PosTheme.radiusMedium))),
              ),
            ),
          ),
          const Spacer(flex: 2),
        ]),
      );

  // ═══════════════════════════════════════════════════════════════
  // RIGHT PANEL: SPLITTING
  // ═══════════════════════════════════════════════════════════════
  Widget _rightSplitPanel() {
    final remaining = widget.total - _totalPaid;
    return Container(
      
      color: PosTheme.backgroundPage,
      child: Column(children: [
        // Header: total + counter
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          color: Colors.white,
          child: Row(children: [
            Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                  Text('Total: ${formatAmount(widget.total, _currency)}',
                      style: const TextStyle(
                          fontWeight: FontWeight.w700, fontSize: 18)),
                  Text(
                      remaining > 0
                          ? 'Remaining: ${formatAmount(remaining, _currency)}'
                          : 'All paid',
                      style: TextStyle(
                          fontSize: 13,
                          fontWeight:
                              remaining > 0 ? FontWeight.w500 : FontWeight.w700,
                          color: remaining > 0
                              ? PosTheme.warningAmber
                              : PosTheme.primaryGreen)),
                ])),
            // +/- counter
            Container(
              decoration: BoxDecoration(
                  border: Border.all(color: PosTheme.borderColor),
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                IconButton(
                    icon: const Icon(Icons.remove, size: 18),
                    onPressed: _splits.length > 1 ? _decreaseSplits : null),
                SizedBox(
                    width: 36,
                    child: Text('${_splits.length}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 15))),
                IconButton(
                    icon: const Icon(Icons.add, size: 18),
                    onPressed: _splits.length < 6 ? _increaseSplits : null),
              ]),
            ),
          ]),
        ),
        const Divider(height: 1),
        // Split rows
        Expanded(
            child: ListView.builder(
          padding: const EdgeInsets.all(12),
          itemCount: _splits.length,
          itemBuilder: (ctx, i) => _splitRow(i),
        )),
        // Bottom bar
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          color: Colors.white,
          child: SafeArea(
              child: SizedBox(
            width: double.infinity,
            height: 50,
            child: _allPaid
                ? ElevatedButton.icon(
                    icon: const Icon(Icons.check_circle, size: 22),
                    label: const Text('Done',
                        style: TextStyle(
                            fontSize: 17, fontWeight: FontWeight.w700)),
                    onPressed: _submitSaleToBackend,
                    style: ElevatedButton.styleFrom(
                        backgroundColor: PosTheme.primaryGreen,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(PosTheme.radiusMedium))),
                  )
                : Row(children: [
                    Expanded(
                        child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                          const Text('Remaining',
                              style: TextStyle(
                                  fontSize: 11, color: PosTheme.textSecondary)),
                          Text(formatAmount(remaining, _currency),
                              style: const TextStyle(
                                  fontSize: 18, fontWeight: FontWeight.w800)),
                        ])),
                    Text('of ${formatAmount(widget.total, _currency)}',
                        style: const TextStyle(
                            fontSize: 13, color: PosTheme.textSecondary)),
                  ]),
          )),
        ),
      ]),
    );
  }

  Widget _splitRow(int index) {
    final sp = _splits[index];
    final processing = index == _processingIndex;
    final paid = sp.status == SplitStatus.authorized;
    final canCharge = !paid && _processingIndex < 0;
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(
            color: paid
                ? PosTheme.primaryGreen
                : (processing ? sp.method.color : PosTheme.borderColor),
            width: paid || processing ? 1.5 : 1),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
                color: paid
                    ? PosTheme.primaryGreen
                    : sp.method.color.withOpacity(0.1),
                shape: BoxShape.circle),
            alignment: Alignment.center,
            child: paid
                ? const Icon(Icons.check, size: 18, color: Colors.white)
                : Text('${index + 1}',
                    style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                        color: sp.method.color)),
          ),
          const SizedBox(width: 10),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                paid
                    ? Row(children: [
                        Icon(sp.method.icon,
                            size: 14, color: PosTheme.primaryGreen),
                        const SizedBox(width: 4),
                        Text(sp.method.label,
                            style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: PosTheme.primaryGreen)),
                        const Spacer(),
                        const Icon(Icons.check_circle,
                            size: 13, color: PosTheme.primaryGreen),
                        const SizedBox(width: 3),
                        const Text('Paid',
                            style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: PosTheme.primaryGreen)),
                      ])
                    : SizedBox(
                        height: 30,
                        child: DropdownButtonHideUnderline(
                            child: DropdownButton<PaymentMethod>(
                          value: sp.method,
                          isExpanded: true,
                          items: PaymentMethod.values
                              .map((m) => DropdownMenuItem(
                                    value: m,
                                    child: Row(children: [
                                      Icon(m.icon, size: 14, color: m.color),
                                      const SizedBox(width: 5),
                                      Text(m.label,
                                          style: const TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600))
                                    ]),
                                  ))
                              .toList(),
                          onChanged: (v) {
                            if (v != null) _updateSplitMethod(index, v);
                          },
                        ))),
                const SizedBox(height: 3),
                GestureDetector(
                  onTap: paid ? null : () => _showAmountEditor(index),
                  child: Text(formatAmount(sp.amount, _currency),
                      style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: paid
                              ? PosTheme.primaryGreen
                              : PosTheme.textPrimary)),
                ),
              ])),
          if (!paid)
            SizedBox(
                height: 34,
                child: ElevatedButton(
                  onPressed: canCharge ? () => _chargeSplit(index) : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: canCharge
                        ? sp.method.color
                        : sp.method.color.withOpacity(0.3),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(6)),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    elevation: 0,
                  ),
                  child: processing
                      ? const SizedBox(
                          width: 15,
                          height: 15,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : const Text('Charge',
                          style: TextStyle(
                              fontSize: 12, fontWeight: FontWeight.w700)),
                )),
        ]),
      ),
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STATE: COMPLETED
  // ═══════════════════════════════════════════════════════════════
  Widget _buildCompleted() {
    final sale = _completedSale;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        children: [
          const SizedBox(height: 24),
          Icon(
            _isSubmitting ? Icons.hourglass_top : Icons.check_circle,
            size: 72,
            color:
                _isSubmitting ? PosTheme.warningAmber : PosTheme.primaryGreen,
          ),
          const SizedBox(height: 16),
          Text(
            _isSubmitting ? 'Submitting…' : 'Payment Complete',
            style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700),
          ),
          if (sale?.invoiceNumber != null) ...[
            const SizedBox(height: 4),
            Text(
              'Invoice #${sale!.invoiceNumber}',
              style: const TextStyle(
                  fontSize: 16,
                  color: PosTheme.textSecondary,
                  fontWeight: FontWeight.w500),
            ),
          ],
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 18,
              vertical: 8,
            ),
            decoration: BoxDecoration(
              color: PosTheme.primaryGreen.withOpacity(0.1),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: PosTheme.primaryGreen.withOpacity(0.3),
              ),
            ),
            child: Text(
              'Waiting Number  #${widget.waitingNumber.toString().padLeft(3, '0')}',
              style: const TextStyle(
                color: PosTheme.primaryGreen,
                fontSize: 18,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 24),

          // Receipt card — single receipt with multiple payment types
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
              side: const BorderSide(color: PosTheme.borderColor),
            ),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Receipt header
                  const Center(
                    child: Text('KAKNNEA POS',
                        style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 16,
                            letterSpacing: 2)),
                  ),
                  const SizedBox(height: 4),
                  Center(
                    child: Text(
                      '${DateTime.now().toString().substring(0, 19)}',
                      style: const TextStyle(
                          fontSize: 11, color: PosTheme.textHint),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Divider(color: PosTheme.dividerColor),
                  const SizedBox(height: 8),

                  // Total
                  _receiptRow('Total', formatAmount(widget.total, _currency),
                      bold: true, large: true),
                  const SizedBox(height: 12),
                  const Divider(color: PosTheme.dividerColor),
                  const SizedBox(height: 8),

                  // Payment breakdown
                  const Text('Payments',
                      style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: PosTheme.textSecondary)),
                  const SizedBox(height: 8),
                  ..._splits
                      .where((s) => s.status == SplitStatus.authorized)
                      .map((s) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: _receiptRow(s.method.label,
                                formatAmount(s.amount, _currency),
                                valueColor: s.method.color),
                          )),
                  const SizedBox(height: 8),
                  const Divider(color: PosTheme.dividerColor),
                  const SizedBox(height: 8),
                  _receiptRow('Paid', formatAmount(_totalPaid, _currency),
                      bold: true),
                  _receiptRow(
                      'Change',
                      formatAmount(
                          widget.total - _totalPaid < 0
                              ? (_totalPaid - widget.total)
                              : 0,
                          _currency),
                      valueColor: PosTheme.primaryGreen),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),

          // Action buttons row
          if (!_isSubmitting) ...[
            // Print receipt button
            SizedBox(
              height: 48,
              width: double.infinity,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.print, size: 20),
                label:
                    const Text('Print Receipt', style: TextStyle(fontSize: 16)),
                onPressed: () {
                  final r = _completedReceipt;
                  String? saleDate;
                  String? saleTime;
                  if (r?.createdAt != null) {
                    try {
                      final dt = DateTime.parse(r!.createdAt!);
                      saleDate =
                          '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';
                      saleTime =
                          '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}:${dt.second.toString().padLeft(2, '0')}';
                    } catch (_) {}
                  }
                  Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => ReceiptPreviewScreen(
                      total: widget.total,
                      subtotal: widget.total,
                      splits: _splits
                          .where((s) => s.status == SplitStatus.authorized)
                          .map((s) => SplitRowReceipt(
                              methodLabel: s.method.label, amount: s.amount))
                          .toList(),
                      invoiceNumber: _completedSale?.invoiceNumber,
                      cashierName: _completedSale?.cashierName ?? '',
                      saleItems: _savedSaleItems,
                      businessName: r?.businessName,
                      businessAddress: r?.address,
                      businessPhone: r?.phone,
                      currency: r?.currency,
                      footer: r?.footer,
                      saleDate: saleDate,
                      saleTime: saleTime,
                    ),
                  ));
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: PosTheme.textPrimary,
                  side: const BorderSide(color: PosTheme.borderColor),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),

            // Email receipt
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                side: const BorderSide(color: PosTheme.borderColor),
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.email_outlined,
                            size: 20, color: PosTheme.textSecondary),
                        SizedBox(width: 8),
                        Text('Email Receipt',
                            style: TextStyle(
                                fontWeight: FontWeight.w600, fontSize: 15)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _emailCtl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(
                        hintText: 'customer@example.com',
                        suffixIcon: Icon(Icons.send, size: 20),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // New Sale button
            SizedBox(
              height: 52,
              width: double.infinity,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.add_circle_outline, size: 22),
                label: const Text('New Sale',
                    style:
                        TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                onPressed: _newSale,
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.primaryGreen,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  ),
                ),
              ),
            ),
          ] else
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 32),
              child: CircularProgressIndicator(color: PosTheme.primaryGreen),
            ),
        ],
      ),
    );
  }

  Widget _receiptRow(String label, String value,
      {Color? valueColor, bool bold = false, bool large = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label,
            style: TextStyle(
                fontSize: large ? 16 : 14,
                fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
                color: PosTheme.textSecondary)),
        Text(value,
            style: TextStyle(
                fontSize: large ? 20 : 15,
                fontWeight: FontWeight.w800,
                color: valueColor ?? PosTheme.textPrimary)),
      ],
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STATE: FAILED
  // ═══════════════════════════════════════════════════════════════
  Widget _buildFailed() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.error_outline, size: 72, color: PosTheme.errorRed),
          const SizedBox(height: 16),
          const Text('Payment Failed',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
          const SizedBox(height: 32),
          ElevatedButton(
              onPressed: _resetSplits, child: const Text('Try Again')),
        ],
      ),
    );
  }
}
