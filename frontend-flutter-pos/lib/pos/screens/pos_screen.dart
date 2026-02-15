import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../core/config/app_config.dart';
import '../providers/product_provider.dart';
import '../providers/cart_provider.dart';
import '../providers/customer_provider.dart';
import '../models/customer_models.dart';
import '../widgets/category_tabs.dart';
import '../widgets/product_grid.dart';
import '../widgets/cart_panel.dart';
import '../widgets/payment_modal.dart';

enum OrderMode { dineIn, takeaway, delivery }

class PosScreen extends ConsumerStatefulWidget {
  const PosScreen({super.key});

  @override
  ConsumerState<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends ConsumerState<PosScreen> {
  final TextEditingController _searchController = TextEditingController();
  int? _selectedCategoryId;
  bool _showCart = false;
  OrderMode _orderMode = OrderMode.dineIn;
  int? _selectedTableId;
  String? _selectedCustomerId;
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
    // Load categories, products, and customers
    await ref.read(categoriesProvider.notifier).loadCategories();
    await ref.read(productsProvider.notifier).loadProducts();
    await ref.read(customersProvider.notifier).loadCustomers();
  }

  void _onCategorySelected(int? categoryId) {
    setState(() {
      _selectedCategoryId = categoryId;
    });
    ref.read(productsProvider.notifier).filterByCategory(categoryId!);
  }

  void _onSearch(String query) {
    ref.read(productsProvider.notifier).searchProducts(query);
  }

  void _toggleCart() {
    setState(() {
      _showCart = !_showCart;
    });
  }

  void _setOrderMode(OrderMode mode) {
    setState(() {
      _orderMode = mode;
      if (mode != OrderMode.dineIn) {
        _selectedTableId = null;
      }
    });
  }

  void _selectCustomer(String? customerId) {
    setState(() {
      _selectedCustomerId = customerId;
    });
    // Update the selected customer in the provider
    final customersAsync = ref.read(customersProvider);
    customersAsync.whenData((customers) {
      final customer = customers.firstWhere(
        (c) => c.id.toString() == customerId,
        orElse: () => Customer(
          id: 0,
          nameEn: '',
          phone: '',
          creditLimit: 0,
          creditBalance: 0,
        ),
      );
      if (customer.id != 0) {
        ref.read(selectedCustomerProvider.notifier).selectCustomer(customer);
      } else {
        ref.read(selectedCustomerProvider.notifier).clearSelection();
      }
    });
  }

  void _toggleCustomerModal() {
    setState(() {
      _showCustomerModal = !_showCustomerModal;
    });
  }

  void _showPaymentModal() {
    final cartItems = ref.read(cartItemsProvider);
    cartItems.whenData((items) {
      if (items.isNotEmpty) {
        showModalBottomSheet(
          context: context,
          isScrollControlled: true,
          builder: (context) => const PaymentModal(),
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final categoriesAsync = ref.watch(categoriesProvider);
    final productsAsync = ref.watch(productsProvider);
    final cartItemCount = ref.watch(cartItemCountProvider);

    return Scaffold(
      body: Column(
        children: [
          // Enhanced Header with Date/Time, Mode Selection, and Quick Switches
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.9),
              borderRadius: const BorderRadius.only(
                bottomLeft: Radius.circular(16),
                bottomRight: Radius.circular(16),
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.1),
                  blurRadius: 8,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              children: [
                // Top Row: Date/Time and Customer/Table Switches
                Row(
                  children: [
                    // Date/Time section
                    Expanded(
                      child: Row(
                        children: [
                          const Text('🕒', style: TextStyle(fontSize: 24)),
                          const SizedBox(width: 8),
                          Text(
                            DateFormat('EEE, MMM d, y')
                                .format(_currentDateTime),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF0f172a),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 4),
                            decoration: BoxDecoration(
                              color: AppConfig.primaryColor,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              _currentTime,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    // Customer/Table switches
                    Row(
                      children: [
                        // Customer switch
                        GestureDetector(
                          onTap: _toggleCustomerModal,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(
                              color: Colors.blue.withOpacity(0.1),
                              border: Border.all(
                                  color: Colors.blue.withOpacity(0.3)),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: [
                                const Text('👤',
                                    style: TextStyle(fontSize: 16)),
                                const SizedBox(width: 8),
                                Consumer(
                                  builder: (context, ref, child) {
                                    final selectedCustomer =
                                        ref.watch(selectedCustomerProvider);
                                    return Text(
                                      selectedCustomer?.displayName ??
                                          'Walk-in Customer',
                                      style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.blue,
                                      ),
                                    );
                                  },
                                ),
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.blue.withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: const Text(
                                    'Switch',
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: Colors.blue,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        if (_orderMode == OrderMode.dineIn) ...[
                          const SizedBox(width: 12),
                          // Table switch
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(
                              color: Colors.green.withOpacity(0.1),
                              border: Border.all(
                                  color: Colors.green.withOpacity(0.3)),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: [
                                const Text('🪑',
                                    style: TextStyle(fontSize: 16)),
                                const SizedBox(width: 8),
                                Text(
                                  'Table #${_selectedTableId ?? 'H1'}',
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.green,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.green.withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: const Text(
                                    'Switch',
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: Colors.green,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                // Bottom Row: Mode Selection and Action Buttons
                Row(
                  children: [
                    // Order Mode Selection
                    Expanded(
                      child: Row(
                        children: [
                          const Text(
                            'Order Mode:',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFF374151),
                            ),
                          ),
                          const SizedBox(width: 12),
                          _buildModeButton(
                            mode: OrderMode.dineIn,
                            icon: '🍽️',
                            label: 'Dining In',
                            color: Colors.green,
                          ),
                          const SizedBox(width: 8),
                          _buildModeButton(
                            mode: OrderMode.takeaway,
                            icon: '📦',
                            label: 'Takeaway',
                            color: Colors.orange,
                          ),
                          const SizedBox(width: 8),
                          _buildModeButton(
                            mode: OrderMode.delivery,
                            icon: '🚗',
                            label: 'Delivery',
                            color: Colors.blue,
                          ),
                        ],
                      ),
                    ),
                    // Action Buttons
                    Row(
                      children: [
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
                  ],
                ),
              ],
            ),
          ),
          // Main content area
          Expanded(
            child: Row(
              children: [
                // Products section
                Expanded(
                  child: Column(
                    children: [
                      // Category tabs
                      categoriesAsync.when(
                        data: (categories) => CategoryTabs(
                          categories: categories,
                          selectedCategoryId: _selectedCategoryId,
                          onCategorySelected: _onCategorySelected,
                        ),
                        loading: () => const SizedBox(
                          height: 60,
                          child: Center(child: CircularProgressIndicator()),
                        ),
                        error: (error, stack) => SizedBox(
                          height: 60,
                          child: Center(
                            child: Text('Error loading categories: $error'),
                          ),
                        ),
                      ),

                      // Search and Products grid
                      Expanded(
                        child: Container(
                          margin: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Color(0xFFFFFFFF),
                                Color(0xFFdbeafe),
                                Color(0xFFbfdbfe),
                              ],
                            ),
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(
                              color: Colors.blue.withOpacity(0.2),
                              width: 4,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.15),
                                blurRadius: 16,
                                offset: const Offset(0, 8),
                              ),
                            ],
                          ),
                          child: Column(
                            children: [
                              // Search Header
                              Container(
                                padding: const EdgeInsets.all(16),
                                child: Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(8),
                                      decoration: BoxDecoration(
                                        color: Colors.green.withOpacity(0.8),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: const Text(
                                        '🔍',
                                        style: TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.bold),
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    const Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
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
                                          horizontal: 12, vertical: 6),
                                      decoration: BoxDecoration(
                                        color: Colors.blue.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: productsAsync.when(
                                        data: (products) => Text(
                                          '${products.length}',
                                          style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.bold,
                                            color: Colors.blue,
                                          ),
                                        ),
                                        loading: () => const Text('...'),
                                        error: (_, __) => const Text('0'),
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
                                  color: Colors.blue.withOpacity(0.1),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: Colors.blue.withOpacity(0.4),
                                    width: 4,
                                  ),
                                ),
                                child: TextField(
                                  controller: _searchController,
                                  decoration: InputDecoration(
                                    hintText:
                                        '🔍 Search products by name or scan barcode...',
                                    hintStyle: TextStyle(
                                      color: Colors.blue.withOpacity(0.6),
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
                                                icon: const Icon(Icons.clear,
                                                    color: Colors.grey),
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
                                  data: (products) =>
                                      ProductGrid(products: products),
                                  loading: () => const Center(
                                      child: CircularProgressIndicator()),
                                  error: (error, stack) => Center(
                                    child:
                                        Text('Error loading products: $error'),
                                  ),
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
              label: Text('Cart (${cartItemCount})'),
              backgroundColor: AppConfig.primaryColor,
            )
          : null,
    );
  }

  Widget _buildModeButton({
    required OrderMode mode,
    required String icon,
    required String label,
    required Color color,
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
            color: isSelected ? color : color.withOpacity(0.3),
            width: 2,
          ),
          borderRadius: BorderRadius.circular(12),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: color.withOpacity(0.3),
                    blurRadius: 8,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: Row(
          children: [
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
    required String icon,
    required String label,
    required VoidCallback onPressed,
    Color? backgroundColor,
    Color? textColor,
  }) {
    return ElevatedButton.icon(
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
              ? BorderSide(color: Colors.grey.withOpacity(0.3), width: 2)
              : BorderSide.none,
        ),
      ),
    );
  }
}
