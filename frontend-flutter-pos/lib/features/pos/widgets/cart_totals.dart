import 'package:flutter/material.dart';
import 'package:frontend_flutter_pos/features/pos/providers/cart_provider.dart';
// import '../models/cart_models.dart';
import '../screens/payment_screen.dart';

/// CartTotals widget displays cart totals and actions.
class CartTotals extends StatelessWidget {
  const CartTotals({required this.cart, required this.notifier, final Key? key})
      : super(key: key);

  final CartState cart;
  final dynamic notifier;

  @override
  Widget build(final BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Colors.white.withOpacity(0.0), Colors.white],
        ),
        border: Border(top: BorderSide(color: Colors.grey.shade400)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Text('Subtotal', style: TextStyle(color: Colors.grey.shade700)),
          Text(
            '\$${cart.total.toStringAsFixed(2)}',
            textAlign: TextAlign.right,
            style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 16),
          ),
          const SizedBox(height: 2),
          Text('Tax (8%)', style: TextStyle(color: Colors.grey.shade700)),
          Text(
            '\$${(cart.total * 0.08).toStringAsFixed(2)}',
            textAlign: TextAlign.right,
            style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 16),
          ),
          if (cart.discount > 0)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: <Widget>[
                Text('Discount (Promo50)',
                    style: TextStyle(
                      color: Colors.blue.shade700,
                      decoration: TextDecoration.underline,
                    )),
                Text(
                  '-\$${cart.discount.toStringAsFixed(2)}',
                  style: TextStyle(color: Colors.blue.shade700),
                ),
              ],
            ),
          const Divider(),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Text('Total',
                  style: TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 18,
                      color: Colors.black)),
              Text(
                '\$${cart.finalTotal.toStringAsFixed(2)}',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 22,
                  color: Colors.blue.shade700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: ElevatedButton.icon(
                  icon: Icon(Icons.pause, color: Colors.grey.shade700),
                  label: const Text('Hold'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.grey.shade100,
                    foregroundColor: Colors.grey.shade700,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  onPressed: cart.items.isNotEmpty ? () {} : null,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton.icon(
                  icon: Icon(Icons.cancel, color: Colors.grey.shade700),
                  label: const Text('Clear'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.grey.shade100,
                    foregroundColor: Colors.grey.shade700,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  onPressed:
                      cart.items.isNotEmpty ? () => notifier.clear() : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              icon: const Icon(Icons.attach_money, color: Colors.white),
              label: const Text('Checkout', style: TextStyle(fontSize: 18)),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.blue.shade700,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                padding: const EdgeInsets.symmetric(vertical: 20),
                textStyle: const TextStyle(fontWeight: FontWeight.bold),
              ),
              onPressed: cart.finalTotal > 0
                  ? () {
                      Navigator.of(context).push(MaterialPageRoute(
                          builder: (_) => PaymentScreen(
                                total: cart.finalTotal,
                              )));
                    }
                  : null,
            ),
          ),
        ],
      ),
    );
  }
}
