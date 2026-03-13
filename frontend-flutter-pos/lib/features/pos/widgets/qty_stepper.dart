import 'package:flutter/material.dart';

/// Simple quantity stepper with +/- buttons.  Used by the POS cart panel.
class QtyStepper extends StatelessWidget {
  final int quantity;
  final VoidCallback onIncrement;
  final VoidCallback onDecrement;

  const QtyStepper({
    super.key,
    required this.quantity,
    required this.onIncrement,
    required this.onDecrement,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: const Icon(Icons.remove),
          onPressed: quantity > 1 ? onDecrement : null,
          tooltip: 'Decrease quantity',
        ),
        Text(
          '$quantity',
          style: Theme.of(context).textTheme.bodyLarge,
        ),
        IconButton(
          icon: const Icon(Icons.add),
          onPressed: onIncrement,
          tooltip: 'Increase quantity',
        ),
      ],
    );
  }
}
