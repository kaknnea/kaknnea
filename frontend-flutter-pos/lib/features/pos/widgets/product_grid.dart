import 'package:flutter/material.dart';

import '../models/product_models.dart';
import 'product_card.dart';

/// A responsive grid of products that adjusts the number of columns based
/// on the available width (not the full screen width).
class ProductGrid extends StatelessWidget {
  final List<Product> products;

  /// called when a product tile is tapped
  final void Function(Product)? onProductTap;

  /// called when a product tile is long-pressed (unused in most cases)
  final void Function(Product)? onProductLongPress;

  /// called when delete icon is pressed
  final void Function(Product)? onDelete;

  const ProductGrid({
    super.key,
    required this.products,
    this.onProductTap,
    this.onProductLongPress,
    this.onDelete,
  });

  int _calculateCrossAxisCount(double width) {
    // Each item roughly 120px wide including spacing
    const itemWidth = 120;
    final count = width ~/ itemWidth;
    return count.clamp(1, 6);
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, constraints) {
      final crossCount = _calculateCrossAxisCount(constraints.maxWidth);
      return GridView.builder(
        padding: const EdgeInsets.all(8),
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: crossCount,
          crossAxisSpacing: 8,
          mainAxisSpacing: 8,
          childAspectRatio: 1,
        ),
        itemCount: products.length,
        itemBuilder: (context, index) {
          final product = products[index];
          return ProductCard(
            product: product,
            onTap: onProductTap,
            onLongPress: onProductLongPress,
            onQuickAdd:
                onProductTap, // tapping or quick add behave the same for now
            onDelete: onDelete,
          );
        },
      );
    });
  }
}
