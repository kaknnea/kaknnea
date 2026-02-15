import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../providers/cart_provider.dart';

class PaymentModal extends ConsumerStatefulWidget {
  const PaymentModal({super.key});

  @override
  ConsumerState<PaymentModal> createState() => _PaymentModalState();
}

class _PaymentModalState extends ConsumerState<PaymentModal> {
  final Map<PaymentMethod, TextEditingController> _paymentControllers = {};
  final Map<PaymentMethod, double> _paymentAmounts = {};

  @override
  void initState() {
    super.initState();
    // Initialize controllers for each payment method
    for (final method in PaymentMethod.values) {
      _paymentControllers[method] = TextEditingController(text: '0.00');
      _paymentAmounts[method] = 0.0;
    }
  }

  @override
  void dispose() {
    for (final controller in _paymentControllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  double get totalAmount =>
      ref.watch(cartTotalProvider((taxRate: 0.1, discount: 0)));
  double get totalPaid =>
      _paymentAmounts.values.fold(0, (sum, amount) => sum + amount);
  double get change => totalPaid - totalAmount;

  void _updatePaymentAmount(PaymentMethod method, String value) {
    final amount = double.tryParse(value) ?? 0.0;
    setState(() {
      _paymentAmounts[method] = amount;
    });
  }

  void _quickPay(PaymentMethod method) {
    final remaining = totalAmount - totalPaid + (_paymentAmounts[method] ?? 0);
    if (remaining > 0) {
      setState(() {
        _paymentAmounts[method] = remaining;
        _paymentControllers[method]!.text = remaining.toStringAsFixed(2);
      });
    }
  }

  Future<void> _processPayment() async {
    if (totalPaid < totalAmount) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Payment amount is less than total'),
          backgroundColor: AppConfig.errorColor,
        ),
      );
      return;
    }

    try {
      // Create payment lines
      final paymentLines = _paymentAmounts.entries
          .where((entry) => entry.value > 0)
          .map((entry) => PaymentLine(
                method: entry.key,
                amount: entry.value,
              ))
          .toList();

      // Here you would call the payment service
      // For now, just show success and clear cart
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Payment processed successfully!'),
          backgroundColor: AppConfig.successColor,
        ),
      );

      // Clear cart
      await ref.read(cartItemsProvider.notifier).clearCart();

      // Close modal
      Navigator.of(context).pop();
    } catch (error) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Payment failed: $error'),
          backgroundColor: AppConfig.errorColor,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
      padding: const EdgeInsets.all(AppConfig.defaultPadding),
      child: Column(
        children: [
          // Header
          Row(
            children: [
              const Text(
                'Payment',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              IconButton(
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.of(context).pop(),
              ),
            ],
          ),

          const Divider(),

          // Total amount
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppConfig.primaryColor.withOpacity(0.1),
              borderRadius:
                  BorderRadius.circular(AppConfig.defaultBorderRadius),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Total Amount:',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '\$${totalAmount.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: AppConfig.primaryColor,
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Payment methods
          Expanded(
            child: ListView(
              children: PaymentMethod.values
                  .map((method) => _buildPaymentMethod(method))
                  .toList(),
            ),
          ),

          const Divider(),

          // Summary
          Container(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Total Paid:'),
                    Text('\$${totalPaid.toStringAsFixed(2)}'),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Change:',
                      style: TextStyle(
                        color: change >= 0
                            ? AppConfig.successColor
                            : AppConfig.errorColor,
                      ),
                    ),
                    Text(
                      '\$${change.toStringAsFixed(2)}',
                      style: TextStyle(
                        color: change >= 0
                            ? AppConfig.successColor
                            : AppConfig.errorColor,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Process payment button
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton(
              onPressed: totalPaid >= totalAmount ? _processPayment : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: totalPaid >= totalAmount
                    ? AppConfig.successColor
                    : Colors.grey,
              ),
              child: const Text('Process Payment'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPaymentMethod(PaymentMethod method) {
    final controller = _paymentControllers[method]!;
    final amount = _paymentAmounts[method] ?? 0.0;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  _getMethodName(method),
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 16,
                  ),
                ),
                const Spacer(),
                TextButton(
                  onPressed: () => _quickPay(method),
                  child: const Text('Quick Pay'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            TextField(
              controller: controller,
              decoration: const InputDecoration(
                labelText: 'Amount',
                prefixText: '\$',
                border: OutlineInputBorder(),
              ),
              keyboardType: TextInputType.numberWithOptions(decimal: true),
              onChanged: (value) => _updatePaymentAmount(method, value),
            ),
            if (amount > 0)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  'Amount: \$${amount.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  String _getMethodName(PaymentMethod method) {
    switch (method) {
      case PaymentMethod.CASH:
        return 'Cash';
      case PaymentMethod.KHQR:
        return 'KHQR';
      case PaymentMethod.CARD:
        return 'Card';
      case PaymentMethod.BANK_TRANSFER:
        return 'Bank Transfer';
    }
  }
}
