import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../models/table_models.dart';
import '../providers/customer_provider.dart';
import '../providers/table_provider.dart';

typedef SetOrderMode = void Function(OrderMode mode);

class PosHeader extends ConsumerWidget {
  const PosHeader({
    required this.orderMode,
    required this.currentTime,
    required this.currentDateTime,
    required this.onToggleCustomerModal,
    required this.onTapTable,
    required this.onSetOrderMode,
    super.key,
  });

  final OrderMode orderMode;
  final String currentTime;
  final DateTime currentDateTime;
  final VoidCallback onToggleCustomerModal;
  final VoidCallback onTapTable;
  final SetOrderMode onSetOrderMode;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(16),
          bottomRight: Radius.circular(16),
        ),
        boxShadow: <BoxShadow>[
          BoxShadow(
              color: Colors.black.withAlpha(20),
              blurRadius: 8,
              offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: <Widget>[
          // Left: customer / table / mode (moved to left)
          Row(
            children: <Widget>[
              // Customer switch
              InkWell(
                onTap: onToggleCustomerModal,
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.blue.withAlpha(20),
                    border: Border.all(color: Colors.blue.withAlpha(32)),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: <Widget>[
                      const Text('👤', style: TextStyle(fontSize: 16)),
                      const SizedBox(width: 8),
                      Consumer(builder: (final BuildContext context,
                          final WidgetRef ref, final Widget? child) {
                        final selectedCustomer =
                            ref.watch(selectedCustomerProvider);
                        return Text(
                          selectedCustomer?.displayName ?? 'Walk-in Customer',
                          style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                              color: Colors.blue),
                        );
                      }),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                            color: Colors.blue.withAlpha(36),
                            borderRadius: BorderRadius.circular(8)),
                        child: const Text('Switch',
                            style: TextStyle(
                                fontSize: 10,
                                color: Colors.blue,
                                fontWeight: FontWeight.w500)),
                      ),
                    ],
                  ),
                ),
              ),

              if (orderMode == OrderMode.DINE_IN) ...<Widget>[
                const SizedBox(width: 12),
                InkWell(
                  onTap: onTapTable,
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                        color: Colors.green.withAlpha(18),
                        border: Border.all(color: Colors.green.withAlpha(32)),
                        borderRadius: BorderRadius.circular(12)),
                    child: Row(
                      children: <Widget>[
                        const Text('🪑', style: TextStyle(fontSize: 16)),
                        const SizedBox(width: 8),
                        Consumer(builder: (final BuildContext context,
                            final WidgetRef ref, final Widget? child) {
                          final RestaurantTable? sel =
                              ref.watch(selectedTableProvider);
                          final display = sel?.displayText ?? 'H1';
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(display,
                                  style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.bold,
                                      color: Colors.green)),
                              if (sel?.section != null)
                                Text(sel!.section!,
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF64748b))),
                            ],
                          );
                        }),
                        const SizedBox(width: 12),
                        Consumer(builder: (final BuildContext context,
                            final WidgetRef ref, final Widget? child) {
                          final selectedCustomer =
                              ref.watch(selectedCustomerProvider);
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Text(
                                  selectedCustomer?.displayName ??
                                      'Walk-in Customer',
                                  style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.bold,
                                      color: Colors.blue)),
                              if (selectedCustomer?.phone != null)
                                Text(selectedCustomer!.phone!,
                                    style: const TextStyle(
                                        fontSize: 11, color: Color(0xFF64748b)))
                              else if (selectedCustomer?.email != null)
                                Text(selectedCustomer!.email!,
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF64748b))),
                            ],
                          );
                        }),
                        const SizedBox(width: 8),
                        Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                                color: Colors.blue.withAlpha(36),
                                borderRadius: BorderRadius.circular(8)),
                            child: const Text('Switch',
                                style: TextStyle(
                                    fontSize: 10,
                                    color: Colors.blue,
                                    fontWeight: FontWeight.w500))),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
              ],
              const SizedBox(width: 8),
              _ModeButtons(mode: orderMode, onSetMode: onSetOrderMode),
            ],
          ),

          // Spacer: date/time pushed to the right
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: <Widget>[
                const Text('🕒', style: TextStyle(fontSize: 22)),
                const SizedBox(width: 8),
                Text(
                  DateFormat('EEE, MMM d, y').format(currentDateTime),
                  style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF0f172a)),
                ),
                const SizedBox(width: 8),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                      color: AppConfig.primaryColor,
                      borderRadius: BorderRadius.circular(8)),
                  child: Text(
                    currentTime,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        fontFamily: 'monospace'),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ModeButtons extends StatelessWidget {
  const _ModeButtons({required this.mode, required this.onSetMode, super.key});
  final OrderMode mode;
  final SetOrderMode onSetMode;

  @override
  Widget build(final BuildContext context) {
    return Wrap(
      spacing: 8,
      children: <Widget>[
        _smallModeButton(
            mode: OrderMode.DINE_IN,
            icon: '🍽️',
            label: 'Dine In',
            color: Colors.green),
        _smallModeButton(
            mode: OrderMode.TAKEAWAY,
            icon: '📦',
            label: 'Takeaway',
            color: Colors.orange),
        _smallModeButton(
            mode: OrderMode.DELIVERY,
            icon: '🚗',
            label: 'Delivery',
            color: Colors.blue),
      ],
    );
  }

  Widget _smallModeButton(
      {required final OrderMode mode,
      required final String icon,
      required final String label,
      required final Color color}) {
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
                  width: isSelected ? 0 : 2),
              borderRadius: BorderRadius.circular(14),
              boxShadow: isSelected
                  ? <BoxShadow>[
                      BoxShadow(
                          color: color.withAlpha(46),
                          blurRadius: 8,
                          offset: const Offset(0, 4))
                    ]
                  : null,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(icon, style: const TextStyle(fontSize: 16)),
                const SizedBox(width: 8),
                Text(label,
                    style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: isSelected ? Colors.white : color)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
