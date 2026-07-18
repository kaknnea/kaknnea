import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/table_selection_provider.dart';
import '../providers/table_provider.dart';
import '../models/table_models.dart';

/// Loyverse-inspired dialog for selecting a table.
class TableSelector extends ConsumerWidget {
  const TableSelector({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(tableProvider);
    ref.listen<AsyncValue<TablePage>>(tableProvider, (prev, next) {});
    if (state is AsyncLoading) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        ref.read(tableProvider.notifier).search();
      });
    }

    return AlertDialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(PosTheme.radiusLarge),
      ),
      titlePadding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
      contentPadding: const EdgeInsets.fromLTRB(24, 8, 24, 8),
      title: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: PosTheme.primaryGreenLight,
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
            child: const Icon(Icons.table_restaurant,
                color: PosTheme.primaryGreen, size: 20),
          ),
          const SizedBox(width: 12),
          const Text(
            'Select Table',
            style: TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: 18,
              color: PosTheme.textPrimary,
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: 320,
        child: state.when(
          data: (page) {
            if (page.content.isEmpty) {
              return Container(
                padding: const EdgeInsets.all(32),
                decoration: BoxDecoration(
                  color: PosTheme.backgroundPage,
                  borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
                ),
                child: Column(
                  children: [
                    Icon(Icons.table_restaurant_outlined,
                        size: 48, color: PosTheme.textHint),
                    const SizedBox(height: 12),
                    const Text(
                      'No tables available',
                      style: TextStyle(
                        color: PosTheme.textSecondary,
                        fontSize: 15,
                      ),
                    ),
                  ],
                ),
              );
            }
            return SizedBox(
              width: double.maxFinite,
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: page.content.length,
                itemBuilder: (context, index) {
                  final table = page.content[index];
                  final isAvailable = table.status == 'AVAILABLE';
                  return Card(
                    elevation: 0,
                    margin: const EdgeInsets.only(bottom: 8),
                    shape: RoundedRectangleBorder(
                      borderRadius:
                          BorderRadius.circular(PosTheme.radiusMedium),
                      side: BorderSide(
                        color: isAvailable
                            ? PosTheme.borderColor
                            : PosTheme.errorRed.withOpacity(0.3),
                      ),
                    ),
                    child: ListTile(
                      leading: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: isAvailable
                              ? PosTheme.primaryGreenLight
                              : PosTheme.backgroundPage,
                          borderRadius:
                              BorderRadius.circular(PosTheme.radiusSmall),
                        ),
                        child: Icon(
                          isAvailable
                              ? Icons.table_restaurant
                              : Icons.block,
                          color: isAvailable
                              ? PosTheme.primaryGreen
                              : PosTheme.textHint,
                          size: 20,
                        ),
                      ),
                      title: Text(table.displayText,
                          style: const TextStyle(
                              fontWeight: FontWeight.w600, fontSize: 14)),
                      subtitle: Text('Status: ${table.status}',
                          style: TextStyle(
                              fontSize: 12,
                              color: isAvailable
                                  ? PosTheme.textSecondary
                                  : PosTheme.errorRed)),
                      trailing: isAvailable
                          ? const Icon(Icons.chevron_right,
                                size: 20, color: PosTheme.textHint)
                          : null,
                      shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(PosTheme.radiusMedium),
                      ),
                      onTap: isAvailable
                          ? () {
                              ref
                                  .read(tableSelectionProvider.notifier)
                                  .state = table;
                              Navigator.of(context).pop();
                            }
                          : null,
                    ),
                  );
                },
              ),
            );
          },
          loading: () => const SizedBox(
              height: 120,
              child: Center(child: CircularProgressIndicator())),
          error: (e, st) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.error_outline,
                    size: 40, color: PosTheme.errorRed),
                const SizedBox(height: 8),
                Text('Error: $e',
                    style: const TextStyle(color: PosTheme.errorRed)),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          style: TextButton.styleFrom(
            foregroundColor: PosTheme.textSecondary,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
            ),
          ),
          child: const Text('Cancel'),
        ),
      ],
    );
  }
}
