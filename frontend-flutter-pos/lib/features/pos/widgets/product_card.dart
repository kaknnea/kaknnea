import 'package:flutter/material.dart';

import '../models/product_models.dart';

/// A single product tile with a richer UI inspired by the Angular implementation.
///
/// Features include:
/// * square image (or placeholder) with a circular quick-add button overlay
/// * out‑of‑stock overlay and in‑stock badge
/// * formatted name and price, with ellipsis
/// * optional category icon (basic mapping by id)
class ProductCard extends StatelessWidget {
  final Product product;
  final void Function(Product)? onTap;
  final void Function(Product)? onLongPress;
  final void Function(Product)? onQuickAdd;
  final void Function(Product)? onDelete;

  const ProductCard({
    super.key,
    required this.product,
    this.onTap,
    this.onLongPress,
    this.onQuickAdd,
    this.onDelete,
  });

  String? get _imageUrl {
    if (product.imageUrl != null && product.imageUrl!.isNotEmpty) {
      return product.imageUrl;
    }
    return null;
  }

  Widget _buildPlaceholderIcon() {
    final name =
        '${product.nameEn ?? ''} ${product.nameKm ?? ''}'.toLowerCase();
    if (name.contains('coffee') || name.contains('កាហ្វេ'))
      return const Text('☕', style: TextStyle(fontSize: 40));
    if (name.contains('tea') || name.contains('តែ'))
      return const Text('🍵', style: TextStyle(fontSize: 40));
    if (name.contains('bakery') ||
        name.contains('នំ') ||
        name.contains('muffin') ||
        name.contains('croissant'))
      return const Text('🥐', style: TextStyle(fontSize: 40));
    if (name.contains('snack') ||
        name.contains('fry') ||
        name.contains('chips') ||
        name.contains('ដំឡូង'))
      return const Text('🍟', style: TextStyle(fontSize: 40));
    return const Text('🍽️', style: TextStyle(fontSize: 40));
  }

  String _formatPrice(double price) {
    return '\$${price.toStringAsFixed(2)}';
  }

  @override
  Widget build(BuildContext context) {
    Widget card = GestureDetector(
      // don't call onTap/longPress if there's no handler or the product is out of stock
      onTap:
          (onTap == null || product.stock == 0) ? null : () => onTap!(product),
      onLongPress: (onLongPress == null || product.stock == 0)
          ? null
          : () => onLongPress!(product),
      child: Container(
        clipBehavior: Clip.hardEdge,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Colors.black12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Stack(
                children: [
                  Positioned.fill(
                    child: _imageUrl != null
                        ? Image.network(
                            _imageUrl!,
                            fit: BoxFit.cover,
                            errorBuilder: (c, e, s) => const Center(
                              child: Icon(
                                Icons.broken_image,
                                color: Colors.grey,
                                size: 40,
                              ),
                            ),
                          )
                        : Center(child: _buildPlaceholderIcon()),
                  ),
                  // stock badge
                  if (product.stock != 0 && product.stock > 0)
                    Positioned(
                      top: 4,
                      left: 4,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: product.stock < 5 ? Colors.red : Colors.green,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          '${product.stock} left',
                          style: const TextStyle(
                            fontSize: 10,
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                  // quick add button
                  if (onQuickAdd != null && product.stock != 0)
                    Positioned(
                      bottom: 4,
                      right: 4,
                      child: InkWell(
                        onTap: () => onQuickAdd!(product),
                        child: Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.9),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.add, size: 20),
                        ),
                      ),
                    ),
                  // delete icon
                  if (onDelete != null)
                    Positioned(
                      top: 0,
                      right: 0,
                      child: IconButton(
                        icon: const Icon(Icons.delete,
                            color: Colors.red, size: 18),
                        onPressed: () => onDelete!(product),
                      ),
                    ),
                  // out of stock overlay
                  if (product.stock == 0)
                    Positioned.fill(
                      child: Container(
                        color: Colors.white.withOpacity(0.8),
                        alignment: Alignment.center,
                        child: const Text(
                          'Out of Stock',
                          style: TextStyle(
                            color: Colors.red,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(4.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product.nameEn,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    _formatPrice(product.price),
                    style: const TextStyle(
                        fontSize: 12, fontWeight: FontWeight.bold),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );

    return card;
  }
}
