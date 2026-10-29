import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pos_core_commons/pos_core_commons.dart';

import '../../core/auth/auth_service.dart';
import '../../core/auth/session_provider.dart';
import '../../core/widgets/data_view.dart';
import '../employees/employee_form_screen.dart' show apiErrorText;
import 'access_api.dart';
import 'permission_tree.dart';

/// Where a permission of the catalogue sits: its menu, its title in the tree, and - for an action - the screen it belongs to.
class CatalogEntry {
  const CatalogEntry({
    required this.name,
    required this.groupId,
    required this.groupTitle,
    required this.title,
    this.description,
    this.screen,
    this.legacy = false,
  });

  final String name;
  final String groupId;
  final String groupTitle;
  final String title;
  final String? description;

  /// The screen an action belongs to (null for a screen, an "other" or a legacy permission).
  final String? screen;

  /// A legacy row nothing checks any more ([PermissionTree.hidden]): never offered in the editors.
  final bool legacy;

  String get kind => legacy ? 'Legacy' : (screen != null ? 'Action' : (groupId == 'other' ? 'Other' : 'Screen'));
}

/// The catalogue placed on the tree, in the tree's order: each menu's screens followed by their actions, then "Other permissions", then the
/// legacy rows. A permission the server lists that the tree does not know lands in "Other".
List<CatalogEntry> buildCatalog(final List<PermissionInfo> catalogue) {
  final Map<String, PermissionInfo> byName = {for (final p in catalogue) PermissionNames.normalize(p.name): p};
  final List<CatalogEntry> out = [];
  final Set<String> placed = {};
  for (final PermissionGroupNode g in PermissionTree.groups) {
    for (final PermissionNode c in g.children) {
      if (byName.containsKey(c.permission)) {
        out.add(CatalogEntry(name: c.permission, groupId: g.id, groupTitle: g.title, title: c.title, description: byName[c.permission]!.description));
        placed.add(c.permission);
      }
      for (final PermissionNode a in c.actions) {
        if (!byName.containsKey(a.permission)) continue;
        out.add(CatalogEntry(
          name: a.permission,
          groupId: g.id,
          groupTitle: g.title,
          title: a.title,
          description: byName[a.permission]!.description,
          screen: c.title,
        ));
        placed.add(a.permission);
      }
    }
  }
  final rest = byName.keys.where((n) => !placed.contains(n)).toList()..sort();
  for (final String n in rest.where((n) => !PermissionTree.isHidden(n))) {
    out.add(CatalogEntry(name: n, groupId: 'other', groupTitle: 'Other permissions', title: n, description: byName[n]!.description));
  }
  for (final String n in rest.where(PermissionTree.isHidden)) {
    out.add(CatalogEntry(name: n, groupId: 'legacy', groupTitle: 'Legacy (no longer checked)', title: n, description: byName[n]!.description, legacy: true));
  }
  return out;
}

/// The Permission Catalog (ROLES_CATALOG_VIEW), ported from the POS's flat list as a desktop page: every permission grouped by the menu it
/// serves, one table per menu - what it is called in the editors, whether it opens a screen or is an action on one, the server's description,
/// and which roles hold it (with ROLES_VIEW). Searchable by name, title or description, filterable by menu; the legacy rows nothing checks any
/// more are listed only on request.
class PermissionCatalogScreen extends ConsumerStatefulWidget {
  const PermissionCatalogScreen({super.key});

  @override
  ConsumerState<PermissionCatalogScreen> createState() => _PermissionCatalogScreenState();
}

class _PermissionCatalogScreenState extends ConsumerState<PermissionCatalogScreen> {
  final TextEditingController _search = TextEditingController();
  String? _group;
  bool _showLegacy = false;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(final BuildContext context) {
    final AsyncValue<List<PermissionInfo>> catalogue = ref.watch(permissionCatalogProvider);
    final AdminUser? me = ref.watch(currentUserProvider);
    final List<RoleModel>? roles = (me?.can('ROLES_VIEW') ?? false) ? ref.watch(rolesProvider).valueOrNull : null;
    final List<CatalogEntry> all = buildCatalog(catalogue.valueOrNull ?? const []);
    // the menus that have rows, in the catalogue's (the tree's) order
    final List<(String, String)> groups = <(String, String)>{
      for (final e in all)
        if (_showLegacy || !e.legacy) (e.groupId, e.groupTitle),
    }.toList();

    final filters = <Widget>[
      SizedBox(
        width: 360,
        child: TextField(
          key: const ValueKey('catalog-search'),
          controller: _search,
          onChanged: (_) => setState(() {}),
          decoration: const InputDecoration(
            isDense: true,
            border: OutlineInputBorder(),
            prefixIcon: Icon(Icons.search),
            hintText: 'Search by name, title or description...',
          ),
        ),
      ),
      SizedBox(
        width: 260,
        child: InputDecorator(
          decoration: const InputDecoration(
            isDense: true,
            border: OutlineInputBorder(),
            contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 4),
            prefixIcon: Icon(Icons.filter_list, size: 18),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              key: const ValueKey('catalog-group'),
              isDense: true,
              isExpanded: true,
              value: groups.any((g) => g.$1 == _group) ? _group : '',
              items: [
                const DropdownMenuItem(value: '', child: Text('Every menu')),
                for (final (String id, String title) in groups) DropdownMenuItem(value: id, child: Text(title)),
              ],
              onChanged: (v) => setState(() => _group = (v == null || v.isEmpty) ? null : v),
            ),
          ),
        ),
      ),
      FilterChip(
        key: const ValueKey('catalog-legacy'),
        label: const Text('Show legacy'),
        selected: _showLegacy,
        onSelected: (v) => setState(() => _showLegacy = v),
      ),
    ];
    final actions = [
      IconButton(key: const ValueKey('catalog-refresh'), tooltip: 'Refresh', onPressed: () => ref.invalidate(permissionCatalogProvider), icon: const Icon(Icons.refresh)),
    ];

    if (catalogue.isLoading) {
      return DataView(filters: filters, actions: actions, child: const Center(child: Padding(padding: EdgeInsets.all(48), child: CircularProgressIndicator())));
    }
    if (catalogue.hasError) {
      return DataView(
        filters: filters,
        actions: actions,
        child: DataViewMessage(icon: Icons.cloud_off_outlined, title: 'Could not load the catalogue', body: apiErrorText(catalogue.error!)),
      );
    }

    final String needle = _search.text.trim().toLowerCase();
    bool hit(final CatalogEntry e) =>
        needle.isEmpty ||
        e.name.toLowerCase().contains(needle) ||
        e.title.toLowerCase().contains(needle) ||
        (e.description ?? '').toLowerCase().contains(needle);
    final List<CatalogEntry> visible = [
      for (final e in all)
        if ((_showLegacy || !e.legacy) && (_group == null || e.groupId == _group) && hit(e)) e,
    ];
    final Map<String, List<String>> heldBy = {};
    for (final r in roles ?? const <RoleModel>[]) {
      for (final p in r.permissions) {
        (heldBy[PermissionNames.normalize(p)] ??= []).add(r.name);
      }
    }

    return DataView(
      filters: filters,
      actions: actions,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('${visible.length} of ${all.where((e) => _showLegacy || !e.legacy).length} permissions', key: const ValueKey('catalog-count')),
          const SizedBox(height: 12),
          if (visible.isEmpty) const DataViewMessage(icon: Icons.search_off, title: 'No permission matches'),
          for (final (String id, String title) in groups)
            if (visible.where((e) => e.groupId == id).toList() case final rows when rows.isNotEmpty) ...[
              _GroupTable(id: id, title: title, rows: rows, heldBy: roles == null ? null : heldBy),
              const SizedBox(height: 16),
            ],
        ],
      ),
    );
  }
}

class _GroupTable extends StatelessWidget {
  const _GroupTable({required this.id, required this.title, required this.rows, required this.heldBy});

  final String id;
  final String title;
  final List<CatalogEntry> rows;

  /// Permission -> the roles that hold it; null when the caller may not read roles.
  final Map<String, List<String>>? heldBy;

  @override
  Widget build(final BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final IconData icon = PermissionTree.groups.where((g) => g.id == id).map((g) => g.icon).firstOrNull ??
        (id == 'legacy' ? Icons.history_toggle_off : Icons.more_horiz);
    return Card(
      key: ValueKey('catalog-group-$id'),
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Row(children: [
              Icon(icon, size: 20, color: scheme.onSurfaceVariant),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(width: 8),
              Text('${rows.length}', style: TextStyle(color: scheme.onSurfaceVariant)),
            ]),
          ),
          LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: BoxConstraints(minWidth: constraints.maxWidth),
                child: DataTable(
                  dataRowMinHeight: 44,
                  dataRowMaxHeight: 72,
                  columns: [
                    const DataColumn(label: Text('Permission')),
                    const DataColumn(label: Text('Title')),
                    const DataColumn(label: Text('Kind')),
                    const DataColumn(label: Text('What it does')),
                    if (heldBy != null) const DataColumn(label: Text('Held by')),
                  ],
                  rows: [
                    for (final e in rows)
                      DataRow(
                        cells: [
                          DataCell(SelectableText(
                            e.name,
                            key: ValueKey('catalog-row-${e.name}'),
                            style: const TextStyle(fontFamily: 'monospace', fontSize: 13),
                          )),
                          DataCell(Text(e.title)),
                          DataCell(Tooltip(
                            message: switch (e.kind) {
                              'Screen' => 'Opens a screen (and its menu entry)',
                              'Action' => 'An action on ${e.screen}: useless without that screen',
                              'Legacy' => 'Nothing checks it any more; never offered in the editors',
                              _ => 'Not placed on a menu',
                            },
                            child: Text(e.screen == null ? e.kind : 'Action · ${e.screen}',
                                style: TextStyle(color: e.legacy ? scheme.error : null)),
                          )),
                          DataCell(ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 480),
                            child: Text((e.description ?? '').isEmpty ? '—' : e.description!, maxLines: 3, overflow: TextOverflow.ellipsis),
                          )),
                          if (heldBy != null)
                            DataCell(ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 320),
                              child: Text((heldBy![e.name] ?? const []).isEmpty ? 'No role' : heldBy![e.name]!.join(', '),
                                  maxLines: 2, overflow: TextOverflow.ellipsis),
                            )),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
