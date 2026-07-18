import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/receipt_provider.dart';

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
  Widget build(BuildContext context) {
    final state = ref.watch(receiptProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Receipts'),
        actions: [
          IconButton(
            onPressed: () =>
                ref.read(receiptProvider.notifier).loadActiveShiftSales(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: state.loading && state.sales.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : LayoutBuilder(
              builder: (context, constraints) {
                final listPane = ListView.builder(
                  itemCount: state.sales.length,
                  itemBuilder: (context, index) {
                    final sale = state.sales[index];
                    return ListTile(
                      title: Text(sale.invoiceNumber ?? 'Sale #${sale.id}'),
                      subtitle: Text(
                        '${sale.customerName ?? 'Walk-in'} • ${sale.status}',
                      ),
                      trailing: Text(
                        '\$${sale.grandTotal.toStringAsFixed(2)}',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      onTap: () =>
                          ref.read(receiptProvider.notifier).loadReceipt(sale.id),
                    );
                  },
                );

                final detailPane = state.selectedReceipt == null
                    ? const Center(child: Text('Select a receipt'))
                    : Padding(
                        padding: const EdgeInsets.all(16),
                        child: SingleChildScrollView(
                          child: Text(
                            const JsonEncoder.withIndent('  ')
                                .convert(state.selectedReceipt),
                            style: const TextStyle(fontFamily: 'monospace'),
                          ),
                        ),
                      );

                if (constraints.maxWidth < 900) {
                  return Column(
                    children: [
                      if (state.error != null)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                          child: Text(
                            state.error!,
                            style: const TextStyle(color: Colors.red),
                          ),
                        ),
                      Expanded(child: listPane),
                      Container(height: 1, color: PosTheme.dividerColor),
                      Expanded(child: detailPane),
                    ],
                  );
                }

                return Row(
                  children: [
                    Expanded(child: listPane),
                    Container(width: 1, color: PosTheme.dividerColor),
                    Expanded(child: detailPane),
                  ],
                );
              },
            ),
    );
  }
}
