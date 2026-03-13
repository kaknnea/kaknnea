import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/config/app_config.dart';

import '../../features/pos/models/cash_event_model.dart';
import '../../features/pos/providers/cash_event_provider.dart';
import '../../features/pos/providers/shift_provider.dart';
import '../../features/pos/models/shift_model.dart';

class CashManagementScreen extends ConsumerStatefulWidget {
  const CashManagementScreen({super.key});

  @override
  ConsumerState<CashManagementScreen> createState() =>
      _CashManagementScreenState();
}

class _CashManagementScreenState extends ConsumerState<CashManagementScreen> {
  CashEventType? _filterType;

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      final shiftId = ref.read(shiftProvider).currentShift?.id;
      if (shiftId != null) {
        ref.read(cashEventProvider.notifier).loadByShift(shiftId);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final ShiftState shiftState = ref.watch(shiftProvider);
    final CashEventState eventState = ref.watch(cashEventProvider);
    final Shift? currentShift = shiftState.currentShift;
    final int? shiftId = currentShift?.id;

    final List<CashEvent> filteredEvents =
        eventState.events.where((final CashEvent event) {
      if (_filterType == null) {
        return true;
      }
      return event.type == _filterType;
    }).toList();
    final double cashInTotal = filteredEvents
        .where((final CashEvent event) => event.amount > 0)
        .fold<double>(
            0, (final double sum, final CashEvent event) => sum + event.amount);
    final double cashOutTotal = filteredEvents
        .where((final CashEvent event) => event.amount < 0)
        .fold<double>(
            0,
            (final double sum, final CashEvent event) =>
                sum + event.amount.abs());
    final double netTotal = filteredEvents.fold<double>(
      0,
      (final double sum, final CashEvent event) => sum + event.amount,
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Cash Management')),
      body: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Colors.teal.shade50.withAlpha(130), Colors.white],
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (eventState.loading) const LinearProgressIndicator(),
              if (eventState.loading) const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Row(
                        children: <Widget>[
                          const Text(
                            'Shift Overview',
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const Spacer(),
                          // open/close shift button
                          ElevatedButton(
                            onPressed: () {
                              if (shiftState.isShiftOpen) {
                                ref.read(shiftProvider.notifier).closeShift();
                              } else {
                                ref.read(shiftProvider.notifier).openShift();
                                Future.microtask(() {
                                  final id =
                                      ref.read(shiftProvider).currentShift?.id;
                                  if (id != null) {
                                    ref
                                        .read(cashEventProvider.notifier)
                                        .loadByShift(id);
                                  }
                                });
                              }
                            },
                            child: Text(shiftState.isShiftOpen
                                ? 'Close Shift'
                                : 'Open Shift'),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: (shiftState.isShiftOpen
                                      ? AppConfig.successColor
                                      : Colors.blueGrey)
                                  .withAlpha((0.14 * 255).round()),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              shiftState.isShiftOpen ? 'OPEN' : 'CLOSED',
                              style: TextStyle(
                                color: shiftState.isShiftOpen
                                    ? AppConfig.successColor
                                    : Colors.blueGrey.shade700,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'Shift ID: ${shiftId?.toString() ?? 'No active shift'}',
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: <Widget>[
                          _MetricChip(
                            label: 'Cash In',
                            value: '\$${cashInTotal.toStringAsFixed(2)}',
                            color: AppConfig.successColor,
                          ),
                          _MetricChip(
                            label: 'Cash Out',
                            value: '\$${cashOutTotal.toStringAsFixed(2)}',
                            color: AppConfig.errorColor,
                          ),
                          _MetricChip(
                            label: 'Net',
                            value:
                                '${netTotal >= 0 ? '+' : '-'}\$${netTotal.abs().toStringAsFixed(2)}',
                            color: netTotal >= 0
                                ? AppConfig.successColor
                                : AppConfig.errorColor,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Expanded(
                    child: DropdownButtonFormField<CashEventType?>(
                      value: _filterType,
                      decoration: const InputDecoration(
                        labelText: 'Filter by event type',
                        border: OutlineInputBorder(),
                      ),
                      items: <DropdownMenuItem<CashEventType?>>[
                        const DropdownMenuItem<CashEventType?>(
                          value: null,
                          child: Text('All Events'),
                        ),
                        ...CashEventType.values.map(
                          (type) => DropdownMenuItem<CashEventType?>(
                            value: type,
                            child: Text(type.label),
                          ),
                        ),
                      ],
                      onChanged: (final CashEventType? value) {
                        setState(() {
                          _filterType = value;
                        });
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filledTonal(
                    onPressed: shiftId == null || eventState.loading
                        ? null
                        : () {
                            ref
                                .read(cashEventProvider.notifier)
                                .loadByShift(shiftId);
                          },
                    tooltip: 'Refresh',
                    icon: const Icon(Icons.refresh),
                  ),
                ],
              ),
              if (eventState.error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Colors.red.shade50,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: Colors.red.shade100),
                    ),
                    child: Text(
                      eventState.error!,
                      style: TextStyle(color: Colors.red.shade700),
                    ),
                  ),
                ),
              const SizedBox(height: 10),
              Expanded(
                child: filteredEvents.isEmpty
                    ? const Center(child: Text('No cash events yet.'))
                    : ListView.separated(
                        itemCount: filteredEvents.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (context, index) {
                          final event = filteredEvents[index];
                          final amountPositive = event.amount >= 0;
                          final amountColor = amountPositive
                              ? AppConfig.successColor
                              : AppConfig.errorColor;
                          return Container(
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: Colors.black12),
                            ),
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: _typeColor(event.type)
                                    .withAlpha((0.14 * 255).round()),
                                foregroundColor: _typeColor(event.type),
                                child: Icon(_typeIcon(event.type), size: 18),
                              ),
                              title: Text(
                                event.type.label,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              subtitle: Text(
                                '${event.reason} • ${_formatTimestamp(event.createdAt)}',
                              ),
                              trailing: Text(
                                '${amountPositive ? '+' : '-'}\$${event.amount.abs().toStringAsFixed(2)}',
                                style: TextStyle(
                                  color: amountColor,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

String _formatTimestamp(DateTime time) {
  final local = time.toLocal();
  final y = local.year.toString().padLeft(4, '0');
  final m = local.month.toString().padLeft(2, '0');
  final d = local.day.toString().padLeft(2, '0');
  final hh = local.hour.toString().padLeft(2, '0');
  final mm = local.minute.toString().padLeft(2, '0');
  return '$y-$m-$d $hh:$mm';
}

IconData _typeIcon(CashEventType type) {
  switch (type) {
    case CashEventType.openShift:
      return Icons.play_circle_outline;
    case CashEventType.closeShift:
      return Icons.stop_circle_outlined;
    case CashEventType.openDrawer:
      return Icons.inventory_2_outlined;
    case CashEventType.cashIn:
      return Icons.south_west;
    case CashEventType.cashOut:
      return Icons.north_east;
    case CashEventType.saleCash:
      return Icons.point_of_sale_outlined;
    case CashEventType.refundCash:
      return Icons.reply_all_outlined;
  }
}

Color _typeColor(CashEventType type) {
  switch (type) {
    case CashEventType.cashOut:
    case CashEventType.refundCash:
      return AppConfig.errorColor;
    case CashEventType.openShift:
    case CashEventType.cashIn:
    case CashEventType.saleCash:
      return AppConfig.successColor;
    case CashEventType.openDrawer:
    case CashEventType.closeShift:
      return AppConfig.primaryColor;
  }
}

class _MetricChip extends StatelessWidget {
  const _MetricChip({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: color.withAlpha((0.12 * 255).round()),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            label,
            style: TextStyle(
              color: Colors.blueGrey.shade800,
              fontSize: 12,
            ),
          ),
          Text(
            value,
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
