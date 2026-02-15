import 'package:flutter/material.dart';
import '../../core/config/app_config.dart';
import '../models/product_models.dart';

class CategoryTabs extends StatelessWidget {
  final List<Category> categories;
  final int? selectedCategoryId;
  final Function(int?) onCategorySelected;

  const CategoryTabs({
    super.key,
    required this.categories,
    this.selectedCategoryId,
    required this.onCategorySelected,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 60,
      padding: const EdgeInsets.symmetric(horizontal: AppConfig.defaultPadding),
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: [
          // All categories button
          _buildCategoryButton(
            context,
            'All',
            null,
            selectedCategoryId == null,
          ),
          const SizedBox(width: 8),

          // Individual category buttons
          ...categories.map((category) => Row(
                children: [
                  _buildCategoryButton(
                    context,
                    category.nameEn,
                    category.id,
                    selectedCategoryId == category.id,
                  ),
                  const SizedBox(width: 8),
                ],
              )),
        ],
      ),
    );
  }

  Widget _buildCategoryButton(
    BuildContext context,
    String label,
    int? categoryId,
    bool isSelected,
  ) {
    return ElevatedButton(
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
  }
}
