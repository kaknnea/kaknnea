import 'package:flutter/material.dart';

import '../../../core/config/pos_theme.dart';

/// Loyverse-inspired status bar showing shift info, staff name, online status,
/// and quick action buttons (Cash, Transactions, Bills).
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
        color: PosTheme.backgroundCard,
        border: const Border(
          bottom: BorderSide(color: PosTheme.dividerColor),
        ),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              IconButton(
                icon: const Icon(Icons.menu, color: PosTheme.textSecondary),
                tooltip: 'Toggle menu',
                onPressed: onMenuToggle,
                visualDensity: VisualDensity.compact,
              ),
              const SizedBox(width: 8),
              _statusChip(
                Icons.sync,
                'Shift: $shiftStatus',
                shiftStatus == 'OPEN'
                    ? PosTheme.primaryGreen
                    : PosTheme.textSecondary,
              ),
              const SizedBox(width: 16),
              Text(
                staffName,
                style: const TextStyle(
                  fontSize: 13,
                  color: PosTheme.textSecondary,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(width: 16),
              Icon(
                online ? Icons.cloud_done : Icons.cloud_off,
                size: 18,
                color: online ? PosTheme.primaryGreen : PosTheme.errorRed,
              ),
              const SizedBox(width: 4),
              Text(
                online ? 'Online' : 'Offline',
                style: TextStyle(
                  fontSize: 11,
                  color: online ? PosTheme.primaryGreen : PosTheme.errorRed,
                ),
              ),
            ],
          ),
          Row(
            children: [
              _actionButton(Icons.attach_money, 'Cash'),
              const SizedBox(width: 4),
              _actionButton(Icons.bar_chart, 'Trans'),
              const SizedBox(width: 4),
              _actionButton(Icons.description, 'Bills'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _statusChip(IconData icon, String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(PosTheme.radiusPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  Widget _actionButton(IconData icon, String label) {
    return TextButton.icon(
      onPressed: () {},
      icon: Icon(icon, size: 16, color: PosTheme.textSecondary),
      label: Text(
        label,
        style: const TextStyle(fontSize: 12, color: PosTheme.textSecondary),
      ),
      style: TextButton.styleFrom(
        padding: const EdgeInsets.symmetric(horizontal: 8),
        minimumSize: Size.zero,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      ),
    );
  }
}
