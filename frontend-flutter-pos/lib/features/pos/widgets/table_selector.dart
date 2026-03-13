import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/table_selection_provider.dart';
import '../providers/table_provider.dart';
import '../models/table_models.dart';

/// Dialog showing a list of tables and allowing the user to pick one.
class TableSelector extends ConsumerWidget {
  const TableSelector({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(tableProvider);
    // trigger initial load if necessary
    ref.listen<AsyncValue<TablePage>>(tableProvider, (prev, next) {});
    if (state is AsyncLoading) {
      // ensure search called once
      WidgetsBinding.instance.addPostFrameCallback((_) {
        ref.read(tableProvider.notifier).search();
      });
    }

    return AlertDialog(
      title: const Text('Select Table'),
      content: state.when(
        data: (page) {
          if (page.content.isEmpty) {
            return const Text('No tables available.');
          }
          return SizedBox(
            width: double.maxFinite,
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: page.content.length,
              itemBuilder: (context, index) {
                final table = page.content[index];
                return ListTile(
                  title: Text(table.displayText),
                  subtitle: Text('Status: ${table.status}'),
                  onTap: () {
                    ref.read(tableSelectionProvider.notifier).state = table;
                    Navigator.of(context).pop();
                  },
                );
              },
            ),
          );
        },
        loading: () => const SizedBox(
            height: 100, child: Center(child: CircularProgressIndicator())),
        error: (e, st) => Text('Error: $e'),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
      ],
    );
  }
}
