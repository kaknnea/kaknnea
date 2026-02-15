import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/config/app_config.dart';
import '../providers/table_provider.dart';
import '../models/table_models.dart';

class TableSelectionDialog extends ConsumerStatefulWidget {
  const TableSelectionDialog({super.key});

  @override
  ConsumerState<TableSelectionDialog> createState() =>
      _TableSelectionDialogState();
}

class _TableSelectionDialogState extends ConsumerState<TableSelectionDialog> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';
  String _statusFilter = 'ALL'; // ALL, AVAILABLE, OCCUPIED

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(final BuildContext context) {
    final tablesAsync = ref.watch(activeTablesProvider);

    return Dialog(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
      ),
      child: Container(
        width: 700,
        height: 600,
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            // Header
            Row(
              children: <Widget>[
                const Text(
                  'Select Table',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF0f172a),
                  ),
                ),
                const Spacer(),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                  padding: EdgeInsets.zero,
                ),
              ],
            ),
            const SizedBox(height: 16),

            // Search and filter row
            Row(
              children: <Widget>[
                // Search field
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    decoration: InputDecoration(
                      hintText: 'Search tables...',
                      prefixIcon: const Icon(Icons.search),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: Color(0xFFe2e8f0)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: Color(0xFFe2e8f0)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(
                          color: AppConfig.primaryColor,
                          width: 2,
                        ),
                      ),
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 12,
                      ),
                    ),
                    onChanged: (final String value) {
                      setState(() {
                        _searchQuery = value.toLowerCase();
                      });
                    },
                  ),
                ),
                const SizedBox(width: 12),
                // Status filter
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    border: Border.all(color: const Color(0xFFe2e8f0)),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: DropdownButton<String>(
                    value: _statusFilter,
                    underline: const SizedBox(),
                    items: const <DropdownMenuItem<String>>[
                      DropdownMenuItem(value: 'ALL', child: Text('All Tables')),
                      DropdownMenuItem(
                        value: 'AVAILABLE',
                        child: Text('Available'),
                      ),
                      DropdownMenuItem(
                        value: 'OCCUPIED',
                        child: Text('Occupied'),
                      ),
                    ],
                    onChanged: (final String? value) {
                      setState(() {
                        _statusFilter = value!;
                      });
                    },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // Table grid
            Expanded(
              child: tablesAsync.when(
                data: (final List<RestaurantTable> tables) {
                  final filteredTables =
                      tables.where((final RestaurantTable table) {
                    final matchesSearch = table.displayText
                            .toLowerCase()
                            .contains(_searchQuery) ||
                        (table.section ?? '')
                            .toLowerCase()
                            .contains(_searchQuery);
                    final matchesStatus =
                        _statusFilter == 'ALL' || table.status == _statusFilter;
                    return matchesSearch && matchesStatus && table.isActive;
                  }).toList();

                  if (filteredTables.isEmpty) {
                    return const Center(
                      child: Text(
                        'No tables found',
                        style: TextStyle(
                          color: Color(0xFF64748b),
                          fontSize: 16,
                        ),
                      ),
                    );
                  }

                  return GridView.builder(
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 4,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: 1.2,
                    ),
                    itemCount: filteredTables.length,
                    itemBuilder: (final BuildContext context, final int index) {
                      final table = filteredTables[index];
                      return _buildTableTile(table);
                    },
                  );
                },
                loading: () => const Center(
                  child: CircularProgressIndicator(),
                ),
                error: (final Object error, final StackTrace stack) => Center(
                  child: Text(
                    'Error loading tables: $error',
                    style: const TextStyle(color: AppConfig.errorColor),
                  ),
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Action buttons
            Row(
              children: <Widget>[
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Cancel'),
                ),
                const Spacer(),
                ElevatedButton(
                  onPressed: () {
                    // Clear table selection
                    ref.read(selectedTableProvider.notifier).clearSelection();
                    Navigator.of(context).pop();
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.grey[100],
                    foregroundColor: Colors.grey[700],
                  ),
                  child: const Text('Clear Selection'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTableTile(final RestaurantTable table) {
    final isSelected = ref.watch(selectedTableProvider)?.id == table.id;

    return InkWell(
      onTap: () {
        ref.read(selectedTableProvider.notifier).selectTable(table);
        Navigator.of(context).pop();
      },
      borderRadius: BorderRadius.circular(12),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: isSelected
              ? AppConfig.primaryColor.withAlpha((0.1 * 255).round())
              : Colors.white,
          border: Border.all(
            color:
                isSelected ? AppConfig.primaryColor : const Color(0xFFe2e8f0),
            width: isSelected ? 2 : 1,
          ),
          borderRadius: BorderRadius.circular(12),
          boxShadow: isSelected
              ? <BoxShadow>[
                  BoxShadow(
                    color:
                        AppConfig.primaryColor.withAlpha((0.2 * 255).round()),
                    blurRadius: 8,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            // Table icon with status color
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: table.statusColor.withAlpha((0.1 * 255).round()),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.table_restaurant,
                color: table.statusColor,
                size: 24,
              ),
            ),
            const SizedBox(height: 8),
            // Table number
            Text(
              table.displayText,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: isSelected
                    ? AppConfig.primaryColor
                    : const Color(0xFF0f172a),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 4),
            // Capacity and status
            Text(
              '${table.capacity} seats',
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF64748b),
              ),
            ),
            const SizedBox(height: 2),
            // Status badge
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: table.statusColor.withAlpha((0.1 * 255).round()),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                table.status.toLowerCase(),
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w500,
                  color: table.statusColor,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
