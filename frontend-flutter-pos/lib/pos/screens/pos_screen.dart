// Short-term: silence non-critical analyzer rules to keep onboarding focused.
// Remove or tighten these ignores later when polishing UI code.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types,
//   omit_local_variable_types, avoid_catches_without_on_clauses, directives_ordering,
//   flutter_style_todos, lines_longer_than_80_chars

import 'dart:developer' as developer;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/config/app_config.dart';
import '../../core/services/api_service.dart';
import '../models/cart_models.dart';
import '../models/customer_models.dart';
import '../models/product_models.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_provider.dart';
import '../providers/product_provider.dart';
import '../providers/table_provider.dart';
import '../widgets/cart_panel.dart';
import '../widgets/customer_selection_dialog.dart';
import '../models/table_models.dart';
import '../widgets/table_selection_dialog.dart';
import '../widgets/category_tabs.dart';
import '../widgets/payment_modal.dart';
import '../widgets/product_grid.dart';
import '../widgets/pos_header.dart';

class PosScreen extends ConsumerStatefulWidget {
  const PosScreen({super.key});

  @override
  ConsumerState<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends ConsumerState<PosScreen> {
  final TextEditingController _searchController = TextEditingController();
  int? _selectedCategoryId;
  bool _showCart = false;
  OrderMode _orderMode = OrderMode.DINE_IN;
  // table selection is derived from provider now
  // removed unused `_selectedCustomerId` to simplify state
  String _currentTime = '';
  late DateTime _currentDateTime;
  bool _showCustomerModal = false;

  @override
  void initState() {
    super.initState();
    _loadInitialData();
    _updateTime();
    // Update time every minute
    Future.doWhile(() async {
      await Future.delayed(const Duration(minutes: 1));
      if (mounted) {
        _updateTime();
      }
      return mounted;
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _updateTime() {
    _currentDateTime = DateTime.now();
    setState(() {
      _currentTime = DateFormat('HH:mm').format(_currentDateTime);
    });
  }

  Future<void> _loadInitialData() async {
    // Load categories, products, and customers safely.
    // Guard against using `ref` after the widget has been disposed by
    // checking `mounted` after each await.
    try {
      await ref.read(categoriesProvider.notifier).loadCategories();
      if (!mounted) return;

      await ref.read(productsProvider.notifier).loadProducts();
      if (!mounted) return;

      await ref.read(customersProvider.notifier).loadCustomers();
    } catch (error, st) {
      // Log the error and avoid using `ref` here because the widget
      // might have been disposed while awaiting network calls.
      developer.log('Failed loading initial data: $error\n$st');
    }
  }

  void _onCategorySelected(final int? categoryId) {
    setState(() {
      _selectedCategoryId = categoryId;
    });
    ref.read(productsProvider.notifier).filterByCategory(categoryId!);
  }

  void _onSearch(final String query) {
    ref.read(productsProvider.notifier).searchProducts(query);
  }

  void _toggleCart() {
    setState(() {
      _showCart = !_showCart;
    });
  }

  void _setOrderMode(final OrderMode mode) {
    setState(() {
      _orderMode = mode;
      if (mode != OrderMode.DINE_IN) {
        // clear table selection in provider when not dine-in
        try {
          ref.read(selectedTableProvider.notifier).clearSelection();
        } catch (e) {
          developer.log('Failed to clear selected table: $e');
        }
      }
    });
  }

  // `_selectCustomer` removed — selection should be done via
  // `selectedCustomerProvider` directly from UI widgets.

  void _toggleCustomerModal() {
    // Open the customer selection dialog and apply the selected/created customer
    showDialog<Customer?>(
      context: context,
      builder: (final BuildContext ctx) => const CustomerSelectionDialog(),
    ).then((final Customer? c) {
      if (c != null) {
        // Update selected customer via provider
        try {
          ref.read(selectedCustomerProvider.notifier).selectCustomer(c);
        } catch (e) {
          developer.log('Failed to set selected customer: $e');
        }
      }
    });
  }

  void _showPaymentModal() {
    final cartItems = ref.read(cartItemsProvider);
    cartItems.whenData((final List<CartItem> items) {
      if (items.isNotEmpty) {
        showModalBottomSheet<void>(
          context: context,
          isScrollControlled: true,
          builder: (final BuildContext context) => const PaymentModal(),
        );
      }
    });
  }

  @override
  Widget build(final BuildContext context) {
    final AsyncValue<List<Category>> categoriesAsync =
        ref.watch(categoriesProvider);
    final AsyncValue<List<Product>> productsAsync = ref.watch(productsProvider);
    final int cartItemCount = ref.watch(cartItemCountProvider);

    return Scaffold(
      body: Column(
        children: <Widget>[
          // Enhanced Header with Date/Time, Mode Selection, and Quick Switches
          PosHeader(
            orderMode: _orderMode,
            currentTime: _currentTime,
            currentDateTime: _currentDateTime,
            onToggleCustomerModal: _toggleCustomerModal,
            onTapTable: () async {
              final RestaurantTable? chosen =
                  await showDialog<RestaurantTable?>(
                context: context,
                builder: (final BuildContext ctx) =>
                    const TableSelectionDialog(),
              );
              if (chosen != null) {
                try {
                  ref.read(selectedTableProvider.notifier).selectTable(chosen);
                } catch (e) {
                  developer.log('Failed to set selected table: $e');
                }
              }
            },
            onSetOrderMode: (final OrderMode m) => _setOrderMode(m),
          ),

          // Action Buttons
          Row(
            children: <Widget>[
              _buildActionButton(
                icon: '🧾',
                label: 'Print Bill',
                onPressed: () {
                  // TODO: Implement print bill
                },
              ),
              const SizedBox(width: 8),
              _buildActionButton(
                icon: '🕒',
                label: 'Hold Bill',
                onPressed: () {
                  // TODO: Implement hold order
                },
              ),
              const SizedBox(width: 8),
              _buildActionButton(
                icon: '💳',
                label: 'Credit Sale',
                onPressed: () {
                  // TODO: Implement credit sale
                },
                backgroundColor: Colors.blue,
                textColor: Colors.white,
              ),
            ],
          ),
          // Main content area
          Expanded(
            child: Row(
              children: <Widget>[
                // Products section
                Expanded(
                  child: Column(
                    children: <Widget>[
                      // Category tabs
                      categoriesAsync.when(
                        data: (final List<Category> categories) => categories
                                .isEmpty
                            ? SizedBox(
                                height: 60,
                                child: Center(
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: <Widget>[
                                      const Text('No categories'),
                                      const SizedBox(width: 12),
                                      ElevatedButton(
                                        onPressed: () => ref
                                            .read(categoriesProvider.notifier)
                                            .loadCategories(),
                                        child: const Text('Retry'),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                            : CategoryTabs(
                                categories: categories,
                                selectedCategoryId: _selectedCategoryId,
                                onCategorySelected: _onCategorySelected,
                              ),
                        loading: () => const SizedBox(
                          height: 60,
                          child: Center(child: CircularProgressIndicator()),
                        ),
                        error: (final Object error, final StackTrace stack) {
                          final message = error is ApiException
                              ? error.message
                              : error.toString();
                          return SizedBox(
                            height: 60,
                            child: Center(
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: <Widget>[
                                  Text('Error loading categories: $message'),
                                  const SizedBox(width: 12),
                                  ElevatedButton(
                                    onPressed: () => ref
                                        .read(categoriesProvider.notifier)
                                        .loadCategories(),
                                    child: const Text('Retry'),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),

                      // Search and Products grid
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: <Color>[
                                Color(0xFFFFFFFF),
                                Color(0xFFdbeafe),
                                Color(0xFFbfdbfe),
                              ],
                            ),
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(
                              color: Colors.blue.withAlpha((0.2 * 255).round()),
                              width: 4,
                            ),
                            boxShadow: <BoxShadow>[
                              BoxShadow(
                                color: Colors.black
                                    .withAlpha((0.15 * 255).round()),
                                blurRadius: 16,
                                offset: const Offset(0, 8),
                              ),
                            ],
                          ),
                          child: Column(
                            children: <Widget>[
                              // Search Header
                              Container(
                                padding: const EdgeInsets.all(16),
                                child: Row(
                                  children: <Widget>[
                                    Container(
                                      padding: const EdgeInsets.all(8),
                                      decoration: BoxDecoration(
                                        color: Colors.green
                                            .withAlpha((0.8 * 255).round()),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: const Text(
                                        '🔍',
                                        style: TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    const Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: <Widget>[
                                          Text(
                                            'PRODUCT SEARCH',
                                            style: TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.bold,
                                              color: Color(0xFF374151),
                                              letterSpacing: 1.5,
                                            ),
                                          ),
                                          Text(
                                            'ស្វែងរកទំនិញ • Find products',
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: Color(0xFF6b7280),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    // Product count
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                        vertical: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: Colors.blue
                                            .withAlpha((0.1 * 255).round()),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: productsAsync.when(
                                        data: (final List<Product> products) =>
                                            Text(
                                          '${products.length}',
                                          style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.bold,
                                            color: Colors.blue,
                                          ),
                                        ),
                                        loading: () => const Text('...'),
                                        error: (final Object error,
                                            final StackTrace stack) {
                                          return Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: <Widget>[
                                              const Text('0'),
                                              const SizedBox(width: 8),
                                              IconButton(
                                                icon: const Icon(
                                                  Icons.refresh,
                                                  size: 18,
                                                ),
                                                tooltip:
                                                    'Retry loading products',
                                                onPressed: () => ref
                                                    .read(productsProvider
                                                        .notifier)
                                                    .loadProducts(),
                                              ),
                                            ],
                                          );
                                        },
                                      ),
                                    ),
                                  ],
                                ),
                              ),

                              // Enhanced Search Input
                              Container(
                                margin:
                                    const EdgeInsets.symmetric(horizontal: 16),
                                decoration: BoxDecoration(
                                  color: Colors.blue
                                      .withAlpha((0.1 * 255).round()),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: Colors.blue
                                        .withAlpha((0.4 * 255).round()),
                                    width: 4,
                                  ),
                                ),
                                child: TextField(
                                  controller: _searchController,
                                  decoration: InputDecoration(
                                    hintText:
                                        '🔍 Search products by name or scan barcode...',
                                    hintStyle: TextStyle(
                                      color: Colors.blue
                                          .withAlpha((0.6 * 255).round()),
                                      fontSize: 16,
                                      fontWeight: FontWeight.bold,
                                    ),
                                    border: InputBorder.none,
                                    contentPadding: const EdgeInsets.symmetric(
                                      horizontal: 20,
                                      vertical: 16,
                                    ),
                                    suffixIcon:
                                        _searchController.text.isNotEmpty
                                            ? IconButton(
                                                icon: const Icon(
                                                  Icons.clear,
                                                  color: Colors.grey,
                                                ),
                                                onPressed: () {
                                                  _searchController.clear();
                                                  _onSearch('');
                                                },
                                              )
                                            : null,
                                  ),
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.blue,
                                  ),
                                  onChanged: _onSearch,
                                ),
                              ),

                              // Products grid
                              Expanded(
                                child: productsAsync.when(
                                  data: (final List<Product> products) =>
                                      ProductGrid(products: products),
                                  loading: () => const Center(
                                    child: CircularProgressIndicator(),
                                  ),
                                  error: (
                                    final Object error,
                                    final StackTrace stack,
                                  ) {
                                    final message = error is ApiException
                                        ? error.message
                                        : error.toString();
                                    return Center(
                                      child: Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: <Widget>[
                                          Text(
                                              'Error loading products: $message'),
                                          const SizedBox(height: 12),
                                          ElevatedButton(
                                            onPressed: () => ref
                                                .read(productsProvider.notifier)
                                                .loadProducts(),
                                            child: const Text('Retry'),
                                          ),
                                        ],
                                      ),
                                    );
                                  },
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                // Cart panel (conditionally shown)
                if (_showCart)
                  SizedBox(
                    width: 400,
                    child: CartPanel(
                      onClose: _toggleCart,
                      onPayment: _showPaymentModal,
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
      // Floating cart button
      floatingActionButton: !_showCart
          ? FloatingActionButton.extended(
              onPressed: _toggleCart,
              icon: const Icon(Icons.shopping_cart),
              label: Text('Cart ($cartItemCount)'),
              backgroundColor: AppConfig.primaryColor,
            )
          : null,
    );
  }

  Widget _buildModeButton({
    required final OrderMode mode,
    required final String icon,
    required final String label,
    required final Color color,
  }) {
    final isSelected = _orderMode == mode;
    return GestureDetector(
      onTap: () => _setOrderMode(mode),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? color : Colors.white,
          border: Border.all(
            color: isSelected ? color : color.withAlpha((0.3 * 255).round()),
            width: 2,
          ),
          borderRadius: BorderRadius.circular(12),
          boxShadow: isSelected
              ? <BoxShadow>[
                  BoxShadow(
                    color: color.withAlpha((0.3 * 255).round()),
                    blurRadius: 8,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: Row(
          children: <Widget>[
            Text(icon, style: const TextStyle(fontSize: 14)),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: isSelected ? Colors.white : color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButton({
    required final String icon,
    required final String label,
    required final VoidCallback onPressed,
    final Color? backgroundColor,
    final Color? textColor,
  }) =>
      ElevatedButton.icon(
        onPressed: onPressed,
        icon: Text(icon, style: const TextStyle(fontSize: 14)),
        label: Text(label),
        style: ElevatedButton.styleFrom(
          backgroundColor: backgroundColor ?? Colors.white,
          foregroundColor: textColor ?? Colors.grey[700],
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: backgroundColor == null
                ? BorderSide(
                    color: Colors.grey.withAlpha((0.3 * 255).round()),
                    width: 2,
                  )
                : BorderSide.none,
          ),
        ),
      );
}
