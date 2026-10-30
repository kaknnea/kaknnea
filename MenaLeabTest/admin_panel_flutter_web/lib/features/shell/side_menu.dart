import 'package:flutter/material.dart';

import 'nav_registry.dart';

/// The permanent left-side menu of the web shell, built from [NavRegistry] (already filtered for the user).
///
/// * [compact] false (a desktop window): a 272 px menu with the section headers, top-level entries and collapsible groups; the group of the
///   page on screen opens by itself.
/// * [compact] true (a narrow window): an icon rail - one icon per top-level item, a group opens a pop-up list of its entries. It stays on
///   screen either way: the back office never hides its menu behind a hamburger.
class SideMenu extends StatelessWidget {
  const SideMenu({super.key, required this.sections, required this.current, required this.onSelect, this.compact = false});

  final List<NavSection> sections;
  final String? current;
  final ValueChanged<String> onSelect;
  final bool compact;

  static const double width = 272;
  static const double compactWidth = 76;

  @override
  Widget build(final BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.surfaceContainerLow,
      child: SizedBox(
        width: compact ? compactWidth : width,
        child: ListView(
          key: const ValueKey('side-menu'),
          padding: const EdgeInsets.symmetric(vertical: 8),
          children: [
            for (final NavSection s in sections) ...[
              if (compact)
                const Divider(indent: 16, endIndent: 16)
              else
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 16, 20, 4),
                  child: Text(
                    s.label.toUpperCase(),
                    key: ValueKey('side-menu-section-${s.id}'),
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.8, color: scheme.onSurfaceVariant),
                  ),
                ),
              for (final NavItem i in s.items)
                switch (i) {
                  NavEntry() => compact ? _railEntry(context, i) : _entry(context, i, indent: false),
                  NavGroup() => compact ? _railGroup(context, i) : _group(context, i),
                },
            ],
          ],
        ),
      ),
    );
  }

  /// Behind the selected entry, whose icon and text are the theme's primary colour.
  static Color _selectedFill(final BuildContext context) => Theme.of(context).colorScheme.primary.withValues(alpha: 0.12);

  Widget _entry(final BuildContext context, final NavEntry e, {required bool indent}) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
        child: ListTile(
          key: ValueKey('nav-${e.route}'),
          dense: true,
          selected: e.route == current,
          selectedTileColor: _selectedFill(context),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          contentPadding: EdgeInsets.only(left: indent ? 40 : 12, right: 12),
          leading: Icon(e.icon, size: 20),
          title: Text(e.label),
          onTap: () => onSelect(e.route),
        ),
      );

  Widget _group(final BuildContext context, final NavGroup g) => Theme(
        // no divider lines above and below an open group
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          key: ValueKey('nav-group-${g.id}'),
          initiallyExpanded: g.routes.contains(current),
          dense: true,
          tilePadding: const EdgeInsets.symmetric(horizontal: 20),
          leading: Icon(g.icon, size: 20),
          title: Text(g.label),
          childrenPadding: EdgeInsets.zero,
          children: [for (final NavEntry e in g.entries) _entry(context, e, indent: true)],
        ),
      );

  Widget _railEntry(final BuildContext context, final NavEntry e) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child: IconButton(
          key: ValueKey('nav-${e.route}'),
          tooltip: e.label,
          isSelected: e.route == current,
          style: IconButton.styleFrom(
            backgroundColor: e.route == current ? _selectedFill(context) : null,
          ),
          icon: Icon(e.icon),
          onPressed: () => onSelect(e.route),
        ),
      );

  Widget _railGroup(final BuildContext context, final NavGroup g) {
    final bool active = g.routes.contains(current);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: PopupMenuButton<String>(
        key: ValueKey('nav-group-${g.id}'),
        tooltip: g.label,
        position: PopupMenuPosition.over,
        offset: const Offset(compactWidth - 8, 0),
        onSelected: onSelect,
        itemBuilder: (_) => [
          PopupMenuItem<String>(enabled: false, child: Text(g.label, style: const TextStyle(fontWeight: FontWeight.w600))),
          for (final NavEntry e in g.entries)
            PopupMenuItem<String>(
              value: e.route,
              child: ListTile(dense: true, leading: Icon(e.icon, size: 20), title: Text(e.label), selected: e.route == current),
            ),
        ],
        child: Center(
          child: Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: active ? _selectedFill(context) : null,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Icon(g.icon, color: active ? Theme.of(context).colorScheme.primary : null),
          ),
        ),
      ),
    );
  }
}
