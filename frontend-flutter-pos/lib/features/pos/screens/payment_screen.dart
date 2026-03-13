import 'package:flutter/material.dart';

/// Simple two-step payment flow.  First screen collects paid amount, second
/// reviews summary.  This placeholder can be elaborated later with real
/// payment methods.
class PaymentScreen extends StatefulWidget {
  final double total;

  const PaymentScreen({super.key, required this.total});

  @override
  State<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends State<PaymentScreen> {
  int _step = 0;
  double _paid = 0;
  final TextEditingController _paidCtl = TextEditingController();

  @override
  void dispose() {
    _paidCtl.dispose();
    super.dispose();
  }

  void _next() {
    if (_step == 0) {
      final val = double.tryParse(_paidCtl.text) ?? 0;
      setState(() {
        _paid = val;
        _step = 1;
      });
    } else {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Payment'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            if (_step == 0) {
              Navigator.of(context).pop();
            } else {
              setState(() {
                _step = 0;
              });
            }
          },
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: _step == 0 ? _buildEntry() : _buildReview(),
      ),
    );
  }

  Widget _buildEntry() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Total due: \$${widget.total.toStringAsFixed(2)}'),
        const SizedBox(height: 8),
        TextField(
          controller: _paidCtl,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(labelText: 'Amount paid'),
        ),
        const SizedBox(height: 16),
        ElevatedButton(onPressed: _next, child: const Text('Next: Review')),
      ],
    );
  }

  Widget _buildReview() {
    final change = (_paid - widget.total).clamp(0, double.infinity);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Total: \$${widget.total.toStringAsFixed(2)}'),
        Text('Paid: \$${_paid.toStringAsFixed(2)}'),
        Text('Change: \$${change.toStringAsFixed(2)}'),
        const Spacer(),
        ElevatedButton(onPressed: _next, child: const Text('Finish')),
      ],
    );
  }
}
