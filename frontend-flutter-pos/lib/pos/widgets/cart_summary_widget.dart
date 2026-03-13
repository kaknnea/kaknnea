
import 'package:flutter/material.dart';
import '../models/cart_model.dart';

class CartSummaryWidget extends StatelessWidget {
  final Cart cart;
  final VoidCallback onClearCart;
  final VoidCallback onCheckout;

  const CartSummaryWidget({
    Key? key,
    required this.cart,
    required this.onClearCart,
    required this.onCheckout,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 2,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
      ),
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.summarize, color: Theme.of(context).primaryColor),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Order Summary',
                    style: Theme.of(context).textTheme.titleLarge,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
            const Divider(height: 24),
            _buildSummaryRow(context, 'Subtotal', cart.totalAmount),
            _buildSummaryRow(context, 'Tax (0%)', 0.0),
            const Divider(height: 24),
            _buildTotalRow(context, 'Total', cart.totalAmount),
            const SizedBox(height: 24),
            _buildCheckoutButton(context),
            const SizedBox(height: 8),
            _buildClearCartButton(context),
          ],
        ),
      ),
    );
  }

  Widget _buildSummaryRow(BuildContext context, String label, double amount) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4.0),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(child: Text(label, style: Theme.of(context).textTheme.titleMedium)),
          Flexible(
            child: Text(
              '\$${amount.toStringAsFixed(2)}',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTotalRow(BuildContext context, String label, double amount) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8.0),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(child: Text(label, style: Theme.of(context).textTheme.headlineLarge)),
          Flexible(
            child: Text(
              '\$${amount.toStringAsFixed(2)}',
              style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Theme.of(context).primaryColor,
                  ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCheckoutButton(BuildContext context) {
    return ElevatedButton.icon(
      icon: const Icon(Icons.payment),
      label: const Text('Proceed to Payment'),
      onPressed: onCheckout,
      style: ElevatedButton.styleFrom(
        minimumSize: const Size(double.infinity, 50),
        shape: const StadiumBorder(),
      ),
    );
  }

  Widget _buildClearCartButton(BuildContext context) {
    return OutlinedButton.icon(
      icon: const Icon(Icons.delete_sweep),
      label: const Text('Clear Cart'),
      onPressed: onClearCart,
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(double.infinity, 50),
        shape: const StadiumBorder(),
        side: BorderSide(color: Colors.red.withOpacity(0.7)),
        foregroundColor: Colors.red.withOpacity(0.7),
      ),
    );
  }
}
