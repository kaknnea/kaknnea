import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/pos_theme.dart';
import '../providers/table_provider.dart';
import '../providers/table_selection_provider.dart';

class TableManagementScreen extends ConsumerStatefulWidget {
  const TableManagementScreen({super.key});

  @override
  ConsumerState<TableManagementScreen> createState() =>
      _TableManagementScreenState();
}

class _TableManagementScreenState
    extends ConsumerState<TableManagementScreen> {
  final TextEditingController _searchCtl = TextEditingController();

  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(tableProvider.notifier).search());
  }

  @override
  void dispose() {
    _searchCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(tableProvider);
    final selected = ref.watch(tableSelectionProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Tables')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _searchCtl,
              decoration: InputDecoration(
                hintText: 'Search tables',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  onPressed: () => ref.read(tableProvider.notifier).search(
                        query: _searchCtl.text.trim(),
                      ),
                  icon: const Icon(Icons.search),
                ),
              ),
              onSubmitted: (value) =>
                  ref.read(tableProvider.notifier).search(query: value.trim()),
            ),
          ),
          Expanded(
            child: state.when(
              data: (page) => ListView(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: [
                  Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: [
                      _StatChip('Total', '${page.totalElements}'),
                      _StatChip('Selected', selected?.tableNumber ?? 'None'),
                    ],
                  ),
                  const SizedBox(height: 16),
                  ...page.content.map(
                    (table) => Card(
                      child: ListTile(
                        leading: CircleAvatar(child: Text(table.tableNumber)),
                        title: Text(table.displayName),
                        subtitle: Text(
                          '${table.status} • ${table.capacity} seats'
                          '${table.section != null ? ' • ${table.section}' : ''}',
                        ),
                        trailing: selected?.id == table.id
                            ? const Icon(
                                Icons.check_circle,
                                color: PosTheme.primaryGreen,
                              )
                            : null,
                        onTap: () => ref
                            .read(tableSelectionProvider.notifier)
                            .select(table),
                      ),
                    ),
                  ),
                ],
              ),
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, _) => Center(child: Text('$error')),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatChip extends StatelessWidget {
  const _StatChip(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(PosTheme.radiusMedium),
        border: Border.all(color: PosTheme.borderColor),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('$label: ', style: const TextStyle(fontWeight: FontWeight.w600)),
          Text(value),
        ],
      ),
    );
  }
}
