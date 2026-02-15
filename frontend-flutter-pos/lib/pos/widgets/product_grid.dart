import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/config/app_config.dart';
import '../models/cart_models.dart';
import '../models/product_models.dart';
import '../providers/cart_provider.dart';

class ProductGrid extends ConsumerWidget {
  const ProductGrid({
    required this.products,
    super.key,
  });
  final List<Product> products;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    // Filter out products that are marked out of stock or have no stock.
    // Respect `trackInventory`: if false (or null), treat product as available.
    final visibleProducts = products.where((final Product p) {
      if (p.outOfStock ?? false) return false;
      final manages = p.trackInventory ?? false;
      if (!manages) return true;
      return (p.stock ?? 0) > 0;
    }).toList();

    if (visibleProducts.isEmpty) {
      return const Center(
        child: Text('No products available'),
      );
    }
    return Container(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Text(
                'Showing ${visibleProducts.length} items',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF0f172a),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Expanded(
            child: GridView.builder(
              gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                // Max tile width; grid will adapt number of columns to available width
                maxCrossAxisExtent: 240,
                crossAxisSpacing: 32,
                mainAxisSpacing: 48,
                childAspectRatio: 0.7,
              ),
              itemCount: visibleProducts.length,
              itemBuilder: (final BuildContext context, final int index) {
                final product = visibleProducts[index];
                return ProductCard(product: product);
              },
            ),
          ),
        ],
      ),
    );
  }

  @override
  void debugFillProperties(final DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(IterableProperty<Product>('products', products));
  }
}

class ProductCard extends ConsumerWidget {
  const ProductCard({
    required this.product,
    super.key,
  });
  final Product product;

  @override
  Widget build(final BuildContext context, final WidgetRef ref) {
    // Determine if this product already exists in the cart and show qty.
    final orderedQty = ref.watch(cartQtyForProductProvider(product.id));

    final manages = product.trackInventory ?? false;
    final isOutOfStock =
        (product.outOfStock ?? false) || (manages && (product.stock ?? 0) <= 0);

    return Container(
      height: 224,
      width: 200,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: <Color>[
            Colors.white,
            Colors.blue.withAlpha((0.05 * 255).round()),
            Colors.blue.withAlpha((0.1 * 255).round()),
          ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: Colors.blue.withAlpha((0.2 * 255).round()),
          width: 2,
        ),
        boxShadow: <BoxShadow>[
          BoxShadow(
            color: Colors.black.withAlpha((0.1 * 255).round()),
            blurRadius: 8,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: InkWell(
        onTap: isOutOfStock ? null : () => _addToCart(ref),
        borderRadius: BorderRadius.circular(12),
        child: Stack(
          children: <Widget>[
            // Quantity badge when this product is already in the cart
            if (orderedQty > 0)
              Positioned(
                // Place badge inside the image area so it's clearly visible
                top: 12,
                right: 12,
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 200),
                  transitionBuilder: (
                    final Widget child,
                    final Animation<double> animation,
                  ) =>
                      ScaleTransition(scale: animation, child: child),
                  child: Semantics(
                    container: true,
                    label: 'In cart: $orderedQty',
                    key: ValueKey<int>(orderedQty),
                    child: Container(
                      constraints: const BoxConstraints(
                        minWidth: 28,
                        minHeight: 28,
                      ),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppConfig.primaryColor,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                        boxShadow: <BoxShadow>[
                          BoxShadow(
                            color: Colors.black.withAlpha((0.18 * 255).round()),
                            blurRadius: 6,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        orderedQty > 99 ? '99+' : orderedQty.toString(),
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                // Product image
                Expanded(
                  flex: 3,
                  child: Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: Colors.grey[100],
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(10),
                        topRight: Radius.circular(10),
                      ),
                    ),
                    child: product.imageUrl != null
                        ? ClipRRect(
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(10),
                              topRight: Radius.circular(10),
                            ),
                            child: Image.network(
                              product.imageUrl!,
                              fit: BoxFit.cover,
                              errorBuilder: (
                                final BuildContext context,
                                final Object error,
                                final StackTrace? stackTrace,
                              ) =>
                                  Container(
                                color: Colors.grey[200],
                                child: const Icon(
                                  Icons.image_not_supported,
                                  size: 48,
                                  color: Colors.grey,
                                ),
                              ),
                            ),
                          )
                        : Container(
                            color: Colors.grey[200],
                            child: const Icon(
                              Icons.inventory_2,
                              size: 48,
                              color: Colors.grey,
                            ),
                          ),
                  ),
                ),

                // Product info
                Expanded(
                  flex: 2,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: <Widget>[
                        // Product name
                        Text(
                          product.nameEn,
                          style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 14,
                            color: Color(0xFF0f172a),
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),

                        // Price
                        Text(
                          '\$${product.price.toStringAsFixed(2)}',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                            color: AppConfig.primaryColor,
                          ),
                        ),

                        // Stock info
                        if (product.stock != null)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: (product.stock ?? 0) < 10
                                  ? Colors.orange.withAlpha((0.1 * 255).round())
                                  : Colors.green.withAlpha((0.1 * 255).round()),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              'Stock: ${product.stock}',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w500,
                                color: (product.stock ?? 0) < 10
                                    ? Colors.orange[700]
                                    : Colors.green[700],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ),

            // Out of stock overlay
            if (isOutOfStock)
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.black.withAlpha((0.8 * 255).round()),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Center(
                    child: Text(
                      'Out of Stock',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                      ),
                    ),
                  ),
                ),
              ),
            // Small Add button (increments qty)
            if (!isOutOfStock)
              Positioned(
                bottom: 12,
                right: 12,
                child: Semantics(
                  button: true,
                  label: 'Add ${product.nameEn} to cart',
                  child: GestureDetector(
                    onTap: () => ref
                        .read(cartItemsProvider.notifier)
                        .addToCart(product, qty: 1),
                    child: Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        boxShadow: <BoxShadow>[
                          BoxShadow(
                            color: Colors.black.withAlpha((0.12 * 255).round()),
                            blurRadius: 6,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      padding: const EdgeInsets.all(8),
                      child: Icon(
                        Icons.add_shopping_cart,
                        color: AppConfig.primaryColor,
                        size: 18,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  void _addToCart(final WidgetRef ref) {
    ref.read(cartItemsProvider.notifier).addToCart(product);
  }

  @override
  void debugFillProperties(final DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<Product>('product', product));
  }
}
