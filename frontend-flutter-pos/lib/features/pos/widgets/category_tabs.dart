import 'package:flutter/material.dart';

import '../models/product_models.dart';

/// Horizontal scrolling list of category buttons similar to the Angular UI.
///
/// The caller provides a list of [Category] objects and keeps track of the
/// currently selected id (or null for "All").  The widget emits selection
/// changes via [onSelected].  Styling tries to follow the rounded pill look
/// with a checkmark on the active item.
class CategoryTabs extends StatelessWidget {
  final List<Category> categories;
  final int? selectedId;
  final ValueChanged<int?> onSelected;

  /// If true, render tabs in a vertical column suitable for a side panel.
  final bool vertical;

  const CategoryTabs({
    super.key,
    required this.categories,
    required this.selectedId,
    required this.onSelected,
    this.vertical = false,
  });

  String _iconFor(String? nameEn) {
    if (nameEn == null) return '📦';
    final lower = nameEn.toLowerCase();
    if (lower.contains('coffee')) return '☕';
    if (lower.contains('tea')) return '🍵';
    if (lower.contains('drink') || lower.contains('beverage')) return '🥤';
    if (lower.contains('food') || lower.contains('meal')) return '🍽️';
    if (lower.contains('dessert') || lower.contains('sweet')) return '🍰';
    if (lower.contains('snack')) return '🍿';
    return '📋';
  }

  @override
  Widget build(BuildContext context) {
    // include a null entry representing "All" at the front
    final items = <Category?>[null]..addAll(categories);

    if (vertical) {
      return SingleChildScrollView(
        scrollDirection: Axis.vertical,
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        child: Column(
          children: items.map((cat) {
            final id = cat?.id;
            final name = cat?.nameEn ?? 'All';
            final isSelected = id == selectedId;
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: GestureDetector(
                onTap: () => onSelected(id),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
                  decoration: BoxDecoration(
                    color: isSelected ? Colors.blue : Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                        color: isSelected ? Colors.blue : Colors.grey.shade300,
                        width: 1),
                    boxShadow: isSelected
                        ? [
                            const BoxShadow(
                                color: Colors.black26,
                                blurRadius: 4,
                                offset: Offset(0, 2))
                          ]
                        : null,
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(_iconFor(cat?.nameEn),
                          style: const TextStyle(fontSize: 20)),
                      const SizedBox(height: 2),
                      Text(name,
                          style: TextStyle(
                              color: isSelected ? Colors.white : Colors.black,
                              fontWeight: FontWeight.w600)),
                      if (isSelected)
                        const Padding(
                          padding: EdgeInsets.only(top: 2),
                          child:
                              Icon(Icons.check, size: 14, color: Colors.white),
                        ),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      );
    }

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
      child: Row(
        children: items.map((cat) {
          final id = cat?.id;
          final name = cat?.nameEn ?? 'All';
          final isSelected = id == selectedId;
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: GestureDetector(
              onTap: () => onSelected(id),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(vertical: 8, horizontal: 12),
                decoration: BoxDecoration(
                  color: isSelected ? Colors.blue : Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                      color: isSelected ? Colors.blue : Colors.grey.shade300,
                      width: 1),
                  boxShadow: isSelected
                      ? [
                          const BoxShadow(
                              color: Colors.black26,
                              blurRadius: 4,
                              offset: Offset(0, 2))
                        ]
                      : null,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_iconFor(cat?.nameEn),
                        style: const TextStyle(fontSize: 20)),
                    const SizedBox(height: 2),
                    Text(name,
                        style: TextStyle(
                            color: isSelected ? Colors.white : Colors.black,
                            fontWeight: FontWeight.w600)),
                    if (isSelected)
                      const Padding(
                        padding: EdgeInsets.only(top: 2),
                        child: Icon(Icons.check, size: 14, color: Colors.white),
                      ),
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
