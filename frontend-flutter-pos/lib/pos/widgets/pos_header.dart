import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/providers/language_provider.dart';
import '../../features/pos/models/cart_models.dart';

/// A function signature for setting the order mode.
typedef SetOrderMode = void Function(OrderMode mode);

/// The header widget for the POS screen.
class PosHeader extends ConsumerWidget {
  /// Creates a new [PosHeader] widget.
  const PosHeader({
    required this.orderMode,
    required this.currentTime,
    required this.currentDateTime,
    required this.onToggleCustomerModal,
    required this.onTapTable,
    required this.onSetOrderMode,
    super.key,
  });

  /// The current order mode.
  final OrderMode orderMode;
  /// The current time as a formatted string.
  final String currentTime;
  /// The current date and time.
  final DateTime currentDateTime;
  /// A callback to toggle the customer modal.
  final VoidCallback onToggleCustomerModal;
  /// A callback when the table is tapped.
  final VoidCallback onTapTable;
  /// A callback to set the order mode.
  final SetOrderMode onSetOrderMode;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    final AppLanguage appLanguage = ref.watch(appLanguageProvider);
    void toggleLanguage() {
      ref
          .read(appLanguageProvider.notifier)
          .setLanguage(appLanguage.isKhmer ? AppLanguage.en : AppLanguage.km);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.green.shade700,
        boxShadow: <BoxShadow>[
          BoxShadow(
            color: Colors.black.withAlpha(30),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: <Widget>[
          // Menu button
          Builder(
            builder: (final BuildContext drawerContext) => IconButton(
              icon: const Icon(Icons.menu, color: Colors.white),
              onPressed: () {
                Scaffold.of(drawerContext).openDrawer();
              },
            ),
          ),
          const SizedBox(width: 8),
          // Language switcher
          Container(
            margin: const EdgeInsets.only(right: 12),
            child: ElevatedButton.icon(
              onPressed: toggleLanguage,
              icon: const Icon(Icons.language, color: Colors.white),
              label: Text(
                appLanguage.isKhmer ? 'ខ្មែរ' : 'EN',
                style: const TextStyle(
                    fontWeight: FontWeight.bold, color: Colors.white),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.blue,
                foregroundColor: Colors.white,
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8)),
              ),
            ),
          ),
          // Mode buttons
          _ModeButtons(mode: orderMode, onSetMode: onSetOrderMode),
          const Spacer(),
          // Date/time
          const Text('🕒', style: TextStyle(fontSize: 22, color: Colors.white)),
          const SizedBox(width: 8),
          Text(
            DateFormat('EEE, MMM d, y').format(currentDateTime),
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.white.withAlpha(60),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              currentTime,
              style: const TextStyle(
                color: Colors.green,
                fontSize: 14,
                fontWeight: FontWeight.bold,
                fontFamily: 'monospace',
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ModeButtons extends StatelessWidget {
  const _ModeButtons({required this.mode, required this.onSetMode});
  final OrderMode mode;
  final SetOrderMode onSetMode;

  @override
  Widget build(final BuildContext context) => Wrap(
        spacing: 8,
        children: <Widget>[
          _smallModeButton(
            mode: OrderMode.dineIn,
            icon: '🍽️',
            label: 'Dine In',
            color: Colors.green,
          ),
          _smallModeButton(
            mode: OrderMode.takeaway,
            icon: '📦',
            label: 'Takeaway',
            color: Colors.orange,
          ),
          _smallModeButton(
            mode: OrderMode.delivery,
            icon: '🚗',
            label: 'Delivery',
            color: Colors.blue,
          ),
        ],
      );

  Widget _smallModeButton({
    required final OrderMode mode,
    required final String icon,
    required final String label,
    required final Color color,
  }) {
    final bool isSelected = this.mode == mode;
    return Semantics(
      button: true,
      label: label,
      selected: isSelected,
      child: Tooltip(
        message: label,
        child: GestureDetector(
          onTap: () => onSetMode(mode),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            constraints: const BoxConstraints(minWidth: 88),
            decoration: BoxDecoration(
              color: isSelected ? color : Colors.white,
              border: Border.all(
                color: isSelected ? color : color.withAlpha(64),
                width: isSelected ? 0 : 2,
              ),
              borderRadius: BorderRadius.circular(14),
              boxShadow: isSelected
                  ? <BoxShadow>[
                      BoxShadow(
                        color: color.withAlpha(46),
                        blurRadius: 8,
                        offset: const Offset(0, 4),
                      ),
                    ]
                  : null,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(icon, style: const TextStyle(fontSize: 16)),
                const SizedBox(width: 8),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: isSelected ? Colors.white : color,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
