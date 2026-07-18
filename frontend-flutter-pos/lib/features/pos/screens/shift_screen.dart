import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../models/cash_event_model.dart';
import '../providers/cash_event_provider.dart';
import '../providers/shift_provider.dart';

class ShiftScreen extends ConsumerStatefulWidget {
  const ShiftScreen({super.key});

  @override
  ConsumerState<ShiftScreen> createState() => _ShiftScreenState();
}

class _ShiftScreenState extends ConsumerState<ShiftScreen> {
  int? _loadedShiftId;

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(shiftProvider.notifier).loadCurrentShift());
  }

  @override
  Widget build(BuildContext context) {
    final shiftState = ref.watch(shiftProvider);
    final currentShift = shiftState.currentShift;
    if (currentShift != null && _loadedShiftId != currentShift.id) {
      _loadedShiftId = currentShift.id;
      Future.microtask(
        () => ref.read(cashEventProvider.notifier).loadByShift(currentShift.id),
      );
    } else if (currentShift == null) {
      _loadedShiftId = null;
    }
    final cashState = ref.watch(cashEventProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Shift Management')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (currentShift == null)
            _ShiftSummaryCard(
              title: 'No open shift',
              subtitle: 'Open a shift before taking sales.',
              child: ElevatedButton.icon(
                onPressed: () => _showOpenShiftDialog(context),
                icon: const Icon(Icons.lock_open),
                label: const Text('Open Shift'),
              ),
            )
          else ...[
            _ShiftSummaryCard(
              title: 'Shift #${currentShift.id}',
              subtitle: 'Opened ${currentShift.startTime}',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Opening cash: \$${currentShift.openingFloat.toStringAsFixed(2)}',
                  ),
                  const SizedBox(height: 8),
                  if (currentShift.expectedCash != null)
                    Text(
                      'Expected cash: \$${currentShift.expectedCash!.toStringAsFixed(2)}',
                    ),
                  if (currentShift.variance != null)
                    Text(
                      'Variance: \$${currentShift.variance!.toStringAsFixed(2)}',
                    ),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton.icon(
                        onPressed: () => _showCashEventDialog(
                          context,
                          currentShift.id,
                          CashEventType.cashIn,
                        ),
                        icon: const Icon(Icons.add_circle_outline),
                        label: const Text('Cash In'),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => _showCashEventDialog(
                          context,
                          currentShift.id,
                          CashEventType.cashOut,
                        ),
                        icon: const Icon(Icons.remove_circle_outline),
                        label: const Text('Cash Out'),
                      ),
                      ElevatedButton.icon(
                        onPressed: () => _showCloseShiftDialog(context),
                        icon: const Icon(Icons.task_alt),
                        label: const Text('Close Shift'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Cash Events',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            if (cashState.loading)
              const Center(child: CircularProgressIndicator())
            else if (cashState.events.isEmpty)
              const Text('No cash events yet')
            else
              ...cashState.events.map(
                (event) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: CircleAvatar(
                    backgroundColor: PosTheme.primaryGreenLight,
                    child: Icon(
                      event.type == CashEventType.cashOut
                          ? Icons.arrow_upward
                          : Icons.arrow_downward,
                      color: PosTheme.primaryGreen,
                    ),
                  ),
                  title: Text(event.type.label),
                  subtitle: Text(event.reason),
                  trailing: Text('\$${event.amount.toStringAsFixed(2)}'),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Future<void> _showOpenShiftDialog(BuildContext context) async {
    final controller = TextEditingController(text: '0');
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Open Shift'),
        content: TextField(
          controller: controller,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(
            labelText: 'Opening cash',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await ref.read(shiftProvider.notifier).openShift(
                      openingFloat: double.tryParse(controller.text) ?? 0,
                    );
                if (mounted) Navigator.of(context).pop();
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Failed to open shift: $e')),
                );
              }
            },
            child: const Text('Open'),
          ),
        ],
      ),
    );
  }

  Future<void> _showCloseShiftDialog(BuildContext context) async {
    final shiftNotifier = ref.read(shiftProvider.notifier);
    Map<String, dynamic> precheck = const {};
    try {
      precheck = await shiftNotifier.getClosePrecheck();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load close precheck: $e')),
        );
      }
    }
    final controller = TextEditingController(
      text: '${ref.read(shiftProvider).currentShift?.openingFloat ?? 0}',
    );
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Close Shift'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if ((precheck['blockers'] as List<dynamic>? ?? const []).isNotEmpty)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                color: Colors.amber.shade50,
                child: Text(
                  'Blockers: ${(precheck['blockers'] as List<dynamic>).join(', ')}',
                ),
              ),
            TextField(
              controller: controller,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: const InputDecoration(
                labelText: 'Closing cash',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await shiftNotifier.closeShift(
                  closingCash: double.tryParse(controller.text) ?? 0,
                );
                if (mounted) Navigator.of(context).pop();
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Failed to close shift: $e')),
                );
              }
            },
            child: const Text('Close Shift'),
          ),
        ],
      ),
    );
  }

  Future<void> _showCashEventDialog(
    BuildContext context,
    int shiftId,
    CashEventType type,
  ) async {
    final amountCtl = TextEditingController();
    final reasonCtl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(type.label),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: amountCtl,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: const InputDecoration(
                labelText: 'Amount',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: reasonCtl,
              decoration: const InputDecoration(
                labelText: 'Reason',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await ref.read(cashEventProvider.notifier).createForShift(
                      shiftId: shiftId,
                      type: type,
                      amount: double.tryParse(amountCtl.text) ?? 0,
                      reason: reasonCtl.text.trim(),
                    );
                if (mounted) Navigator.of(context).pop();
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Failed to save cash event: $e')),
                );
              }
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }
}

class _ShiftSummaryCard extends StatelessWidget {
  const _ShiftSummaryCard({
    required this.title,
    required this.subtitle,
    required this.child,
  });

  final String title;
  final String subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          Text(subtitle, style: const TextStyle(color: PosTheme.textSecondary)),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }
}
