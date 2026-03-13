import 'package:flutter/material.dart';

/// Small status bar that sits below the app bar.  It is intended to replicate
/// the lightweight header used in the Angular POS example, with quick links and
/// a menu toggle.  Currently the buttons are non-functional but the bar can be
/// reused across screens.
class PosStatusBar extends StatelessWidget {
  final String shiftStatus;
  final String staffName;
  final bool online;
  final VoidCallback? onMenuToggle;

  const PosStatusBar({
    super.key,
    this.shiftStatus = 'CLOSED',
    this.staffName = '',
    this.online = true,
    this.onMenuToggle,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.8),
        border: const Border(
          bottom: BorderSide(color: Colors.black12),
        ),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          IconButton(
            icon: const Icon(Icons.menu),
            tooltip: 'Toggle menu',
            onPressed: onMenuToggle,
          ),
          Row(
            children: [
              Text('Shift: $shiftStatus'),
              const SizedBox(width: 16),
              Text(staffName),
              const SizedBox(width: 16),
              Icon(
                online ? Icons.cloud : Icons.cloud_off,
                size: 18,
                color: online ? Colors.green : Colors.red,
              ),
            ],
          ),
          Row(
            children: [
              _actionButton('Cash', Icons.attach_money),
              const SizedBox(width: 8),
              _actionButton('Trans', Icons.bar_chart),
              const SizedBox(width: 8),
              _actionButton('Bills', Icons.description),
            ],
          ),
        ],
      ),
    );
  }

  Widget _actionButton(String label, IconData icon) {
    return TextButton.icon(
      onPressed: () {},
      icon: Icon(icon, size: 16),
      label: Text(label, style: const TextStyle(fontSize: 12)),
    );
  }
}
