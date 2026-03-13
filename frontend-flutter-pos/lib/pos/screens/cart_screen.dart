import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/cart_provider.dart';
import '../widgets/cart_item_widget.dart';
import '../widgets/cart_summary_widget.dart';
import '../widgets/order_details_widget.dart';

class CartScreen extends ConsumerStatefulWidget {
  const CartScreen({Key? key}) : super(key: key);

  @override
  _CartScreenState createState() => _CartScreenState();
}

class _CartScreenState extends ConsumerState<CartScreen> {
  @override
  void initState() {
    super.initState();
    // Use a post-frame callback to call getCart
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(cartProvider.notifier).getCart('123');
    });
  }

  @override
  Widget build(BuildContext context) {
    final cartState = ref.watch(cartProvider);
    final cart = cartState.cart;

    return Scaffold(
      backgroundColor: Colors.grey[100],
      appBar: AppBar(
        title: Text('Shopping Cart (${cart?.items.length ?? 0})'),
        backgroundColor: Colors.white,
        foregroundColor: Colors.black,
        elevation: 0,
      ),
      body: Builder(
        builder: (context) {
          if (cartState.status == CartStatus.loading) {
            return const Center(child: CircularProgressIndicator());
          }

          if (cartState.status == CartStatus.error) {
            return _buildErrorWidget(cartState.errorMessage);
          }

          if (cart == null || cart.items.isEmpty) {
            return _buildEmptyCartWidget();
          }

          return Padding(
            padding: const EdgeInsets.all(16.0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // First Column
                Expanded(
                  flex: 3,
                  child: SingleChildScrollView(
                    child: OrderDetailsWidget(cart: cart),
                  ),
                ),
                const SizedBox(width: 16.0),
                // Second Column
                Expanded(
                  flex: 5,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildCartItemsHeader(context, cart.items.length),
                      const SizedBox(height: 16),
                      Expanded(
                        child: Card(
                          elevation: 2,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: ListView.builder(
                            itemCount: cart.items.length,
                            itemBuilder: (context, index) {
                              final item = cart.items[index];
                              return CartItemWidget(
                                item: item,
                                onRemoveItem: (itemId) {
                                  ref.read(cartProvider.notifier).removeItemFromCart(cart.id!, itemId);
                                },
                                onUpdateQuantity: (itemId, quantity) {
                                  if (quantity > 0) {
                                    ref.read(cartProvider.notifier).updateCartItem(cart.id!, itemId, quantity);
                                  } else {
                                    ref.read(cartProvider.notifier).removeItemFromCart(cart.id!, itemId);
                                  }
                                },
                              );
                            },
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 16.0),
                // Third Column
                Expanded(
                  flex: 3,
                  child: SingleChildScrollView(
                    child: CartSummaryWidget(
                      cart: cart,
                      onClearCart: () {
                        ref.read(cartProvider.notifier).clearCart(cart.id!);
                      },
                      onCheckout: () {
                        ref.read(cartProvider.notifier).checkoutCart(cart.id!);
                      },
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildCartItemsHeader(BuildContext context, int itemCount) {
    return Row(
      children: [
        Icon(Icons.shopping_cart, color: Theme.of(context).primaryColor),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'Cart Items',
            style: Theme.of(context).textTheme.titleLarge,
          ),
        ),
        const Spacer(),
        Text('$itemCount items', style: Theme.of(context).textTheme.titleMedium),
      ],
    );
  }

  Widget _buildEmptyCartWidget() {
    return Center(
      child: Card(
        elevation: 2,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.all(24),
        child: Padding(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.remove_shopping_cart_outlined, size: 80, color: Colors.grey[400]),
              const SizedBox(height: 24),
              Text('Your Cart is Empty', style: Theme.of(context).textTheme.headlineLarge),
              const SizedBox(height: 8),
              Text(
                'Looks like you haven\'t added anything to your cart yet. Start browsing to find something you like!',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(color: Colors.grey[600]),
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                icon: const Icon(Icons.search),
                label: const Text('Browse Products'),
                onPressed: () {
                  // Navigate to product browsing screen
                },
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
                  shape: const StadiumBorder(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildErrorWidget(String? errorMessage) {
    return Center(
      child: Card(
        elevation: 2,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.all(24),
        child: Padding(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.error_outline, size: 80, color: Colors.red[400]),
              const SizedBox(height: 24),
              Text('Oops, something went wrong!', style: Theme.of(context).textTheme.headlineLarge),
              const SizedBox(height: 8),
              Text(
                errorMessage ?? 'An unknown error occurred. Please try again later.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(color: Colors.grey[600]),
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                icon: const Icon(Icons.refresh),
                label: const Text('Try Again'),
                onPressed: () => ref.read(cartProvider.notifier).getCart('123'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
                  shape: const StadiumBorder(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
