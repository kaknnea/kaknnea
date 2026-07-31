import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/pos_theme.dart';
import '../../../core/config/currency_utils.dart';
import '../models/receipt_models.dart';
import '../providers/receipt_provider.dart';
import '../services/sale_service.dart';

class ReceiptsScreen extends ConsumerStatefulWidget {
  final int? initialSaleId;
  final int? initialCustomerId;
  final String? initialCustomerName;
  const ReceiptsScreen({
    super.key,
    this.initialSaleId,
    this.initialCustomerId,
    this.initialCustomerName,
  });
  @override
  ConsumerState<ReceiptsScreen> createState() => _ReceiptsScreenState();
}

class _ReceiptsScreenState extends ConsumerState<ReceiptsScreen> {
  final TextEditingController _searchCtl = TextEditingController();
  bool _showAllSales = false;
  static const List<String?> _statusFilters = [
    null,
    'PAID',
    'PENDING',
    'REFUNDED'
  ];
  final ScrollController _listScrollCtl = ScrollController();

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(receiptProvider.notifier).loadActiveShiftSales();
      if (widget.initialSaleId != null) {
        ref.read(receiptProvider.notifier).loadReceipt(widget.initialSaleId!);
      }
    });
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    _listScrollCtl.dispose();
    super.dispose();
  }

  // ─────────────────────────────────────────────
  // BUILD
  // ─────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(receiptProvider);
    final displaySales = state.filteredSales;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Receipts'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _refresh,
          ),
        ],
      ),
      body: Column(
        children: [
          _buildSearchAndToggle(state),
          _buildStatusFilterChips(state),
          _buildErrorAndCount(state, displaySales),
          Expanded(child: _buildReceiptListOrDetail(state, displaySales)),
        ],
      ),
    );
  }

  void _refresh() {
    if (_showAllSales) {
      ref
          .read(receiptProvider.notifier)
          .loadAllSales(status: ref.read(receiptProvider).statusFilter);
    } else {
      ref.read(receiptProvider.notifier).loadActiveShiftSales();
    }
  }

  // ─────────────────────────────────────────────
  // SEARCH + TOGGLE
  // ─────────────────────────────────────────────

  Widget _buildSearchAndToggle(ReceiptState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: 'Search by invoice, customer...',
                prefixIcon: const Icon(Icons.search, size: 20),
                filled: true,
                fillColor: PosTheme.backgroundPage,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                  borderSide: BorderSide.none,
                ),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
              ),
              style: const TextStyle(fontSize: 14),
              onChanged: (v) =>
                  ref.read(receiptProvider.notifier).setSearchQuery(v),
            ),
          ),
          const SizedBox(width: 12),
          SegmentedButton<bool>(
            segments: const [
              ButtonSegment(value: false, label: Text('Shift')),
              ButtonSegment(value: true, label: Text('All')),
            ],
            selected: {_showAllSales},
            onSelectionChanged: (v) {
              setState(() => _showAllSales = v.first);
              if (v.first) {
                ref
                    .read(receiptProvider.notifier)
                    .loadAllSales(status: state.statusFilter);
              } else {
                ref.read(receiptProvider.notifier).loadActiveShiftSales();
              }
            },
            style: ButtonStyle(
              visualDensity: VisualDensity.compact,
              textStyle: WidgetStateProperty.all(const TextStyle(fontSize: 12)),
            ),
          ),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // STATUS FILTER CHIPS
  // ─────────────────────────────────────────────

  Widget _buildStatusFilterChips(ReceiptState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: _statusFilters.map((status) {
            final selected = state.statusFilter == status;
            return Padding(
              padding: const EdgeInsets.only(right: 6),
              child: FilterChip(
                label: Text(
                  status ?? 'All',
                  style: TextStyle(
                      fontSize: 12, color: selected ? Colors.white : null),
                ),
                selected: selected,
                onSelected: (_) =>
                    ref.read(receiptProvider.notifier).setStatusFilter(status),
                selectedColor: PosTheme.primaryGreen,
                checkmarkColor: Colors.white,
                visualDensity: VisualDensity.compact,
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  // ─────────────────────────────────────────────
  // ERROR + COUNT
  // ─────────────────────────────────────────────

  Widget _buildErrorAndCount(
      ReceiptState state, List<SaleResponse> displaySales) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (state.error != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
            child: Text(state.error!,
                style: const TextStyle(color: Colors.red, fontSize: 12)),
          ),
        if (!state.loading)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Text(
              '${displaySales.length} receipt${displaySales.length == 1 ? '' : 's'}',
              style: TextStyle(fontSize: 12, color: PosTheme.textSecondary),
            ),
          ),
      ],
    );
  }

  // ─────────────────────────────────────────────
  // RECEIPT LIST + DETAIL SPLIT VIEW
  // ─────────────────────────────────────────────

  Widget _buildReceiptListOrDetail(
      ReceiptState state, List<SaleResponse> displaySales) {
    if (state.loading && state.sales.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final listPane = RefreshIndicator(
          onRefresh: () async {
            if (_showAllSales) {
              await ref
                  .read(receiptProvider.notifier)
                  .loadAllSales(status: state.statusFilter);
            } else {
              await ref.read(receiptProvider.notifier).loadActiveShiftSales();
            }
          },
          child: displaySales.isEmpty
              ? ListView(children: [_buildEmptyState()])
              : ListView.builder(
                  physics: const AlwaysScrollableScrollPhysics(),
                  controller: _listScrollCtl,
                  itemCount: displaySales.length,
                  itemBuilder: (_, i) => _buildSaleCard(displaySales[i]),
                ),
        );
        final detailPane = state.selectedReceipt == null
            ? _buildSelectHint()
            : _buildReceiptView(state.selectedReceipt!);
        if (constraints.maxWidth < 900) {
          return Column(
            children: [
              Expanded(flex: 4, child: listPane),
              Container(height: 1, color: PosTheme.dividerColor),
              Expanded(flex: 5, child: detailPane),
            ],
          );
        }
        return Row(
          children: [
            Expanded(flex: 4, child: listPane),
            Container(width: 1, color: PosTheme.dividerColor),
            Expanded(flex: 5, child: detailPane),
          ],
        );
      },
    );
  }

  // ─────────────────────────────────────────────
  // EMPTY STATE
  // ─────────────────────────────────────────────

  Widget _buildEmptyState() {
    return SizedBox(
      height: 240,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.receipt_long_outlined,
                size: 56, color: Colors.grey[300]),
            const SizedBox(height: 16),
            Text('No receipts yet',
                style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: Colors.grey[500])),
            const SizedBox(height: 6),
            Text('Complete a sale to see it here',
                style: TextStyle(fontSize: 13, color: Colors.grey[400])),
          ],
        ),
      ),
    );
  }

  Widget _buildSelectHint() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.touch_app, size: 40, color: Colors.grey[300]),
          const SizedBox(height: 12),
          Text('Tap a receipt to view details',
              style: TextStyle(color: Colors.grey[500], fontSize: 14)),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // SALE LIST CARD
  // ─────────────────────────────────────────────

  Widget _buildSaleCard(SaleResponse sale) {
    final isPaid = sale.status == 'PAID' || sale.status == 'COMPLETED';
    final fmt = (double v) => formatAmount(v, sale.currency);
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      elevation: 0.5,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(color: PosTheme.dividerColor.withOpacity(0.8)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: () => ref.read(receiptProvider.notifier).loadReceipt(sale.id),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            children: [
              // Left: status icon + info
              Expanded(
                child: Row(
                  children: [
                    Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: isPaid
                            ? Colors.green.withOpacity(0.1)
                            : Colors.orange.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        isPaid
                            ? Icons.check_circle_rounded
                            : Icons.access_time_rounded,
                        size: 18,
                        color: isPaid ? Colors.green : Colors.orange,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          sale.invoiceNumber ?? 'Sale #${sale.id}',
                          style: const TextStyle(
                              fontSize: 14, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            Text(
                              sale.customerName ?? 'Walk-in',
                              style: TextStyle(
                                  fontSize: 12, color: PosTheme.textSecondary),
                            ),
                            if (sale.createdAt != null) ...[
                              const SizedBox(width: 8),
                              Text(
                                _formatDate(sale.createdAt!),
                                style: TextStyle(
                                    fontSize: 11, color: PosTheme.textHint),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              // Right: total
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    fmt(sale.grandTotal),
                    style: const TextStyle(
                        fontWeight: FontWeight.w700, fontSize: 15),
                  ),
                  const SizedBox(height: 2),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                    decoration: BoxDecoration(
                      color: isPaid
                          ? Colors.green.withOpacity(0.1)
                          : Colors.orange.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      sale.status,
                      style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: isPaid ? Colors.green : Colors.orange),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, size: 18, color: Colors.grey[400]),
            ],
          ),
        ),
      ),
    );
  }

  String _formatDate(String iso) {
    try {
      final dt = DateTime.parse(iso);
      final now = DateTime.now();
      final diff = now.difference(dt);
      if (diff.inMinutes < 1) return 'just now';
      if (diff.inHours < 1) return '${diff.inMinutes}m ago';
      if (diff.inHours < 24) return '${diff.inHours}h ago';
      if (diff.inDays < 7) return '${diff.inDays}d ago';
      return '${dt.month}/${dt.day}';
    } catch (_) {
      return iso;
    }
  }

  // ─────────────────────────────────────────────
  // RECEIPT DETAIL VIEW
  // ─────────────────────────────────────────────

  Widget _buildReceiptView(ReceiptResponse receipt) {
    String _fmt(double v) => formatAmount(v, receipt.currency);
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: Container(
          constraints: const BoxConstraints(maxWidth: 380),
          padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(2),
            boxShadow: [
              BoxShadow(
                  color: Colors.black.withOpacity(0.06),
                  blurRadius: 20,
                  offset: const Offset(0, 4)),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ═══ HEADER ═══
              Center(
                  child: Text('KAKNNEA',
                      style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 3.0))),
              const SizedBox(height: 4),
              if (receipt.businessName != null)
                Center(
                    child: Text(receipt.businessName!,
                        style:
                            TextStyle(fontSize: 9, color: Colors.grey[500]))),
              if (receipt.address != null)
                Center(
                    child: Text(receipt.address!,
                        style:
                            TextStyle(fontSize: 9, color: Colors.grey[500]))),
              if (receipt.phone != null)
                Center(
                    child: Text('Tel: ${receipt.phone!}',
                        style:
                            TextStyle(fontSize: 9, color: Colors.grey[500]))),
              const SizedBox(height: 14),
              _miniDivider,
              const SizedBox(height: 14),

              // ═══ INFO ═══
              _infoLine(
                  'Receipt No.', receipt.saleNumber ?? '#${receipt.saleId}'),
              if (receipt.createdAt != null)
                _infoLine('Date', receipt.createdAt!),
              if (receipt.cashierName != null)
                _infoLine('Cashier', receipt.cashierName!),
              if (receipt.customerName != null)
                _infoLine('Customer', receipt.customerName!),
              if (receipt.orderMode != null)
                _infoLine('Mode', receipt.orderMode!),
              const SizedBox(height: 14),
              _miniDivider,
              const SizedBox(height: 14),

              // ═══ ITEMS ═══
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('Description',
                      style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: Colors.grey[700])),
                  const Spacer(),
                  SizedBox(
                      width: 30,
                      child: Text('Qty',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              color: Colors.grey[700]))),
                  SizedBox(
                      width: 58,
                      child: Text('Total',
                          textAlign: TextAlign.right,
                          style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              color: Colors.grey[700]))),
                ],
              ),
              const SizedBox(height: 4),
              _miniDivider,
              const SizedBox(height: 8),
              if (receipt.lines.isNotEmpty)
                ...receipt.lines
                    .map((l) => _buildLineItem(l, receipt.currency)),
              const SizedBox(height: 14),
              _miniDivider,
              const SizedBox(height: 14),

              // ═══ TOTALS ═══
              _buildTotals(receipt, receipt.currency),
              const SizedBox(height: 14),
              _miniDivider,
              const SizedBox(height: 14),

              // ═══ PAYMENTS ═══
              if (receipt.payments.isNotEmpty) ...[
                ...receipt.payments.map((p) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(p.method ?? 'Payment',
                                style: const TextStyle(fontSize: 12)),
                            Text(_fmt(p.amount),
                                style: const TextStyle(
                                    fontSize: 12, fontWeight: FontWeight.w600)),
                          ]),
                    )),
                const SizedBox(height: 14),
                _miniDivider,
                const SizedBox(height: 14),
              ],

              // ═══ STATUS ═══
              if (receipt.status != null)
                Center(
                  child: Text(
                    receipt.status!,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1.5,
                      color: (receipt.status == 'PAID' ||
                              receipt.status == 'COMPLETED')
                          ? Colors.green
                          : Colors.orange,
                    ),
                  ),
                ),
              const SizedBox(height: 14),

              // ═══ THREE-DOT MENU + ACTIONS ═══
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (receipt.status == 'PAID' || receipt.status == 'COMPLETED')
                    TextButton.icon(
                      onPressed: () => _showRefundDialog(context, receipt),
                      icon: const Icon(Icons.replay, size: 16),
                      label:
                          const Text('Refund', style: TextStyle(fontSize: 13)),
                      style: TextButton.styleFrom(
                          foregroundColor: Colors.redAccent),
                    ),
                  PopupMenuButton<String>(
                    icon: const Icon(Icons.more_horiz, color: Colors.grey),
                    onSelected: (value) {
                      if (value == 'print') {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                              content:
                                  Text('Print receipt - connect a printer')),
                        );
                      } else if (value == 'email') {
                        _showEmailDialog(context, receipt);
                      }
                    },
                    itemBuilder: (_) => [
                      const PopupMenuItem(
                          value: 'print',
                          child: ListTile(
                              leading: Icon(Icons.print, size: 20),
                              title: Text('Print Receipt'),
                              dense: true,
                              contentPadding: EdgeInsets.zero)),
                      const PopupMenuItem(
                          value: 'email',
                          child: ListTile(
                              leading: Icon(Icons.email, size: 20),
                              title: Text('Send by Email'),
                              dense: true,
                              contentPadding: EdgeInsets.zero)),
                    ],
                  ),
                ],
              ),

              // ═══ FOOTER ═══
              const SizedBox(height: 16),
              if (receipt.footer != null)
                Center(
                    child: Text(receipt.footer!,
                        style:
                            TextStyle(fontSize: 10, color: Colors.grey[500])))
              else ...[
                Center(
                    child: const Text('Thank you ❤️',
                        style: TextStyle(
                            fontSize: 11, fontWeight: FontWeight.w700))),
                const SizedBox(height: 4),
                Center(
                    child: Text('www.kaknnea.com',
                        style:
                            TextStyle(fontSize: 8, color: Colors.grey[500]))),
                const SizedBox(height: 2),
                Center(
                    child: Text('Powered by KAKNNEA',
                        style:
                            TextStyle(fontSize: 7, color: Colors.grey[500]))),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget get _miniDivider => Container(height: 1, color: Colors.grey[200]);

  IconData _paymentIcon(String? method) {
    switch (method?.toUpperCase()) {
      case 'CASH':
        return Icons.money;
      case 'CARD':
      case 'CREDIT_CARD':
      case 'VISA':
      case 'MASTERCARD':
        return Icons.credit_card;
      case 'QR':
      case 'QR_CODE':
        return Icons.qr_code;
      case 'MOBILE':
      case 'WALLET':
        return Icons.phone_android;
      default:
        return Icons.payment;
    }
  }

  void _showEmailDialog(BuildContext context, ReceiptResponse receipt) {
    final emailCtl = TextEditingController(text: receipt.customerPhone ?? '');
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Email Receipt'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Enter the customer\'s email address:'),
            const SizedBox(height: 12),
            TextField(
              controller: emailCtl,
              decoration: const InputDecoration(
                hintText: 'customer@example.com',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              keyboardType: TextInputType.emailAddress,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Receipt sent to ${emailCtl.text}'),
                  backgroundColor: Colors.green,
                ),
              );
            },
            child: const Text('Send'),
          ),
        ],
      ),
    );
  }

  void _showRefundDialog(BuildContext context, ReceiptResponse receipt) {
    final remaining = receipt.total - receipt.refundedAmount;
    final reasonCtl = TextEditingController();
    final managerEmailCtl = TextEditingController();
    final managerPasswordCtl = TextEditingController();
    bool submitting = false;
    String? error;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          Future<void> submit() async {
            setDialogState(() {
              submitting = true;
              error = null;
            });
            try {
              await ref.read(saleServiceProvider).refundSale(
                    receipt.saleId,
                    amount: remaining,
                    method: 'CASH',
                    reason: reasonCtl.text.trim(),
                    managerEmail: managerEmailCtl.text.trim(),
                    managerPassword: managerPasswordCtl.text,
                  );
              if (!ctx.mounted) return;
              Navigator.pop(ctx);
              await ref
                  .read(receiptProvider.notifier)
                  .loadReceipt(receipt.saleId);
              _refresh();
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Refund submitted'),
                    backgroundColor: Colors.green,
                  ),
                );
              }
            } catch (e) {
              setDialogState(() {
                submitting = false;
                error = e.toString();
              });
            }
          }

          return AlertDialog(
            title: const Text('Refund'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Issue a refund for ${receipt.saleNumber ?? 'receipt #${receipt.saleId}'}?\n\n'
                    'Total: \$${receipt.total.toStringAsFixed(2)}'
                    '${receipt.refundedAmount > 0 ? '\nAlready refunded: \$${receipt.refundedAmount.toStringAsFixed(2)}' : ''}'
                    '\nRefund amount: \$${remaining.toStringAsFixed(2)}',
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: reasonCtl,
                    enabled: !submitting,
                    decoration: const InputDecoration(
                        labelText: 'Reason (optional)', isDense: true),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: managerEmailCtl,
                    enabled: !submitting,
                    decoration: const InputDecoration(
                        labelText: 'Manager email', isDense: true),
                    keyboardType: TextInputType.emailAddress,
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: managerPasswordCtl,
                    enabled: !submitting,
                    decoration: const InputDecoration(
                        labelText: 'Manager password', isDense: true),
                    obscureText: true,
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 8),
                    Text(error!,
                        style:
                            const TextStyle(color: Colors.red, fontSize: 12)),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: submitting ? null : () => Navigator.pop(ctx),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: submitting || remaining <= 0 ? null : submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: PosTheme.errorRed,
                  foregroundColor: Colors.white,
                ),
                child: submitting
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white),
                      )
                    : const Text('Confirm Refund'),
              ),
            ],
          );
        },
      ),
    );
  }

  // ─────────────────────────────────────────────
  // INFO LINE
  // ─────────────────────────────────────────────

  Widget _infoLine(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(fontSize: 12, color: Colors.grey[600])),
          Text(value,
              style:
                  const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // LINE ITEM
  // ─────────────────────────────────────────────

  Widget _buildLineItem(ReceiptLine line, String? currency) {
    final fmt = (double v) => formatAmount(v, currency);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Qty badge
          Container(
            width: 26,
            height: 26,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: PosTheme.backgroundPage,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: PosTheme.dividerColor),
            ),
            child: Text(
              line.qty.toStringAsFixed(0),
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  line.nameEn ?? line.nameKm ?? 'Item',
                  style: const TextStyle(
                      fontSize: 13, fontWeight: FontWeight.w500),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 1),
                Text(
                  line.modifierAmount != 0
                      ? 'Base: ${fmt(line.basePrice)}/${line.unitSymbol ?? 'ea'}'
                          ' + Modifiers: ${fmt(line.modifierAmount)}/${line.unitSymbol ?? 'ea'}'
                      : fmt(line.unitPrice) +
                          (line.unitSymbol != null
                              ? ' /${line.unitSymbol}'
                              : ''),
                  style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                ),
                if (line.modifierSummary != null &&
                    line.modifierSummary!.isNotEmpty) ...[
                  const SizedBox(height: 1),
                  Text(
                    line.modifierSummary!,
                    style: TextStyle(
                        fontSize: 10.5,
                        color: Colors.grey[500],
                        fontStyle: FontStyle.italic),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(
            fmt(line.lineTotal),
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }

  // ─────────────────────────────────────────────
  // TOTALS
  // ─────────────────────────────────────────────

  Widget _buildTotals(ReceiptResponse r, String? currency) {
    final fmt = (double v) => formatAmount(v, currency);
    return Column(
      children: [
        _totalRow('Subtotal', fmt(r.subtotal)),
        if (r.discountAmount > 0)
          _totalRow('Discount', '-${fmt(r.discountAmount)}'),
        if (r.taxAmount > 0) _totalRow('Tax', fmt(r.taxAmount)),
        if (r.deliveryCharge > 0) _totalRow('Delivery', fmt(r.deliveryCharge)),
        if (r.otherCharge > 0) _totalRow('Other', fmt(r.otherCharge)),
        const Divider(height: 16),
        _totalRow('Total', fmt(r.total), bold: true, large: true),
        if (r.paidAmount > 0 && r.paidAmount != r.total)
          _totalRow('Paid', fmt(r.paidAmount)),
        if (r.changeAmount > 0) _totalRow('Change', fmt(r.changeAmount)),
      ],
    );
  }

  Widget _totalRow(String label, String value,
      {bool bold = false, bool large = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: large ? 15 : 13,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontSize: large ? 18 : 13,
              fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
