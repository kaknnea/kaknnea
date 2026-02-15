import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/material.dart';

import '../../core/config/app_config.dart';
import '../models/product_models.dart';

class CategoryTabs extends StatelessWidget {
  const CategoryTabs({
    required this.categories,
    required this.onCategorySelected,
    super.key,
    this.selectedCategoryId,
  });
  final List<Category> categories;
  final int? selectedCategoryId;
  final Function(int?) onCategorySelected;

  @override
  Widget build(final BuildContext context) => Container(
        height: 60,
        padding:
            const EdgeInsets.symmetric(horizontal: AppConfig.defaultPadding),
        child: ListView(
          scrollDirection: Axis.horizontal,
          children: <Widget>[
            // All categories button
            _buildCategoryButton(
              context,
              'All',
              null,
              selectedCategoryId == null,
            ),
            const SizedBox(width: 8),

            // Individual category buttons
            ...categories.map(
              (final Category category) => Row(
                children: <Widget>[
                  _buildCategoryButton(
                    context,
                    category.nameEn,
                    category.id,
                    selectedCategoryId == category.id,
                  ),
                  const SizedBox(width: 8),
                ],
              ),
            ),
          ],
        ),
      );

  Widget _buildCategoryButton(
    final BuildContext context,
    final String label,
    final int? categoryId,
    final bool isSelected,
  ) =>
      ElevatedButton(
        onPressed: () => onCategorySelected(categoryId),
        style: ElevatedButton.styleFrom(
          backgroundColor: isSelected ? AppConfig.primaryColor : Colors.white,
          foregroundColor: isSelected ? Colors.white : Colors.black87,
          elevation: isSelected ? 4 : 1,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppConfig.defaultBorderRadius),
          ),
        ),
        child: Text(
          label,
          style: const TextStyle(
            fontWeight: FontWeight.w500,
          ),
        ),
      );

  @override
  void debugFillProperties(final DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(IterableProperty<Category>('categories', categories));
    properties.add(IntProperty('selectedCategoryId', selectedCategoryId));
    properties.add(
      ObjectFlagProperty<Function(int?)>.has(
        'onCategorySelected',
        onCategorySelected,
      ),
    );
  }
}
