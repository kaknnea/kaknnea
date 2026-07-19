import 'product_models.dart';
import 'table_models.dart';

/// Discount type for cart
enum DiscountType { fixed, percent }

/// Modes for orders in the POS.
enum OrderMode {
  /// Dine in order.
  dineIn,

  /// Takeaway order.
  takeaway,

  /// Delivery order.
  delivery
}

extension OrderModeExtension on OrderMode {
  String get label {
    switch (this) {
      case OrderMode.dineIn:
        return 'Dine In';
      case OrderMode.takeaway:
        return 'Takeaway';
      case OrderMode.delivery:
        return 'Delivery';
    }
  }
}

/// Order status for held orders.
enum OrderStatus { open, closed, pending }

/// Model for a held order in the cart.
class HeldOrder {
  /// Default constructor for HeldOrder.
  HeldOrder({
    required this.id,
    required this.status,
    this.cartItems,
    this.table,
    this.createdAt,
  });

  /// The unique identifier of the held order.
  final int id;

  /// The status of the held order.
  final String status;

  /// The list of items in the cart.
  final List<CartItem>? cartItems;

  /// The table associated with the order.
  final RestaurantTable? table;

  /// ISO-8601 timestamp when the ticket was created/held.
  final String? createdAt;

  /// Creates HeldOrder from JSON.
  factory HeldOrder.fromJson(Map<String, dynamic> json) {
    final dynamic rawId = json['id'];
    final int id = rawId is int ? rawId : int.tryParse(rawId.toString()) ?? 0;

    return HeldOrder(
      id: id,
      status: json['status'] as String? ?? 'open',
      cartItems: json['cart'] != null
          ? (json['cart'] as List<dynamic>)
              .map((dynamic e) => CartItem.fromJson(e as Map<String, dynamic>))
              .toList()
          : null,
      table: json['table'] != null
          ? RestaurantTable.fromJson(json['table'] as Map<String, dynamic>)
          : (json['tableName'] != null
              ? RestaurantTable.sample().copyWith(
                  tableNumber: json['tableName'] as String,
                  displayName: 'Table ${json['tableName'] as String}',
                )
              : null),
      createdAt: json['createdAt'] as String?,
    );
  }

  /// Converts HeldOrder to JSON.
  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'status': status,
        if (cartItems != null)
          'cart': cartItems!.map((CartItem e) => e.toJson()).toList(),
        if (table != null) 'table': table!.toJson(),
        if (createdAt != null) 'createdAt': createdAt,
      };

  /// Sample data for testing.
  static HeldOrder sample() =>
      HeldOrder(id: 1, status: 'open', table: RestaurantTable.sample());
}

/// Model for an item in the cart.
class CartItem {
  /// Default constructor for CartItem.
  CartItem({
    required this.id,
    required this.product,
    required this.qty,
    required this.addedAt,
    this.note,
    this.discountAmount,
  });

  /// The unique identifier of the cart item.
  final String id;

  /// The product in the cart.
  final Product product;

  /// The quantity of the product.
  final int qty;

  /// The timestamp when the item was added to the cart.
  final int addedAt;

  /// The note for the cart item.
  final String? note;

  /// Per-unit discount amount for this item.
  final double? discountAmount;

  /// Creates a copy of the cart item with the given fields updated.
  CartItem copyWith({
    String? id,
    Product? product,
    int? qty,
    int? addedAt,
    String? note,
    double? discountAmount,
  }) {
    return CartItem(
      id: id ?? this.id,
      product: product ?? this.product,
      qty: qty ?? this.qty,
      addedAt: addedAt ?? this.addedAt,
      note: note ?? this.note,
      discountAmount: discountAmount ?? this.discountAmount,
    );
  }

  /// Creates CartItem from JSON.
  ///
  /// The API returns a flattened structure (`productId`, `unitPrice`, etc.)
  /// while the local in-memory cart stores a nested `product` object. This
  /// factory handles both shapes so the same model can be used in tests and
  /// once the network integration is wired up.
  factory CartItem.fromJson(final Map<String, dynamic> json) {
    if (json.containsKey('product')) {
      // existing local shape
      return CartItem(
        id: json['id'] as String,
        product: Product.fromJson(json['product'] as Map<String, dynamic>),
        qty: json['qty'] as int,
        addedAt: json['addedAt'] as int,
        note: json['note'] as String?,
        discountAmount: (json['discountAmount'] as num?)?.toDouble(),
      );
    }

    // backend/API shape
    final double price = (json['unitPrice'] as num?)?.toDouble() ?? 0;
    final Product product = Product(
      id: (json['productId'] as num?)?.toInt() ?? 0,
      sku: json['productSku'] as String? ?? '',
      barcode: '',
      nameEn: json['productNameEn'] as String? ?? '',
      nameKm: json['productNameKm'] as String? ?? '',
      price: price,
      cost: 0,
      stock: 0,
      active: true,
      trackInventory: false,
      imageUrl: null,
      categoryId: 0,
    );
    return CartItem(
      id: json['id'].toString(),
      product: product,
      qty: json['quantity'] as int,
      addedAt: DateTime.now().millisecondsSinceEpoch,
      note: json['note'] as String?,
      discountAmount: (json['discountAmount'] as num?)?.toDouble(),
    );
  }

  /// Converts CartItem to JSON.
  ///
  /// The default implementation produces the local shape, but when
  /// sending data to the API we only need `productId` and `quantity`.
  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'product': product.toJson(),
        'qty': qty,
        'addedAt': addedAt,
        if (note != null) 'note': note,
        if (discountAmount != null) 'discountAmount': discountAmount,
      };

  /// Minimal representation suitable for API requests.
  Map<String, dynamic> toApiJson() => <String, dynamic>{
        'productId': product.id,
        'quantity': qty,
        if (note != null) 'note': note,
        if (discountAmount != null && discountAmount! > 0)
          'lineDiscount': discountAmount,
      };

  /// Sample data for testing.
  factory CartItem.sample() => CartItem(
        id: 'item1',
        product: Product(
          id: 1,
          sku: 'SKU1',
          barcode: 'BARCODE1',
          nameEn: 'Sample Product',
          nameKm: 'សំពាធ',
          price: 10,
          cost: 5,
          stock: 100,
          active: true,
          trackInventory: true,
          imageUrl: null,
          categoryId: 1,
        ),
        qty: 2,
        addedAt: DateTime.now().millisecondsSinceEpoch,
        note: null,
      );
}
