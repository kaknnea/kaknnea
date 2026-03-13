import 'package:flutter/material.dart';

/// Dialog for viewing and managing held tickets.
class HeldTicketsDialog extends StatelessWidget {
  const HeldTicketsDialog({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Held Tickets'),
      content: const Text('No held tickets available.'),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Close'),
        ),
      ],
    );
  }
}
