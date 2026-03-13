
import 'package:flutter/material.dart';
import '../models/cart_model.dart';

class OrderDetailsWidget extends StatelessWidget {
  final Cart cart;

  const OrderDetailsWidget({Key? key, required this.cart}) : super(key: key);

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
                Icon(Icons.receipt_long, color: Theme.of(context).primaryColor),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Order Details',
                    style: Theme.of(context).textTheme.titleLarge,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
            const Divider(height: 24),
            _buildInfoRow(
              context,
              icon: Icons.person,
              label: 'Customer',
              value: cart.customerNameEn,
            ),
            if (cart.storeName != null)
              _buildInfoRow(
                context,
                icon: Icons.store,
                label: 'Store',
                value: cart.storeName!,
              ),
            _buildInfoRow(
              context,
              icon: Icons.info_outline,
              label: 'Status',
              valueWidget: Chip(
                label: Text(cart.status),
                backgroundColor: _getStatusColor(cart.status),
                labelStyle: const TextStyle(color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoRow(BuildContext context, {required IconData icon, required String label, String? value, Widget? valueWidget}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Icon(icon, color: Colors.grey[600], size: 20),
          const SizedBox(width: 16),
          Expanded(flex: 2, child: Text(label, style: Theme.of(context).textTheme.titleMedium)),
          if (value != null)
            Expanded(
              flex: 3,
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              ),
            ),
          if (valueWidget != null) Expanded(flex: 3, child: Align(alignment: Alignment.centerRight, child: valueWidget)),
        ],
      ),
    );
  }

  Color _getStatusColor(String status) {
    switch (status.toUpperCase()) {
      case 'COMPLETED':
        return Colors.green;
      case 'PENDING':
        return Colors.orange;
      case 'CANCELLED':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }
}
