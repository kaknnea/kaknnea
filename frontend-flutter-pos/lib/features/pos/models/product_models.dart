class Category {
  final int id;
  final String nameEn;
  final String nameKm;
  final int? parentId;
  final bool active;

  Category({
    required this.id,
    required this.nameEn,
    required this.nameKm,
    this.parentId,
    required this.active,
  });

  factory Category.fromJson(Map<String, dynamic> json) => Category(
        id: json['id'] as int,
        nameEn: json['nameEn'] as String,
        nameKm: json['nameKm'] as String,
        parentId: json['parentId'] == null ? null : json['parentId'] as int,
        active: json['active'] as bool,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'nameEn': nameEn,
        'nameKm': nameKm,
        'parentId': parentId,
        'active': active,
      };
}

class Product {
  final int id;
  final String sku;
  final String barcode;
  final String nameEn;
  final String nameKm;
  final double price;
  final double cost;
  final int stock;
  final bool active;
  final bool trackInventory;
  final String? imageUrl;
  final int categoryId;

  Product({
    required this.id,
    required this.sku,
    required this.barcode,
    required this.nameEn,
    required this.nameKm,
    required this.price,
    required this.cost,
    required this.stock,
    required this.active,
    required this.trackInventory,
    required this.imageUrl,
    required this.categoryId,
  });

  factory Product.fromJson(Map<String, dynamic> json) => Product(
        id: json['id'] as int,
        sku: json['sku'] as String,
        barcode: json['barcode'] as String,
        nameEn: json['nameEn'] as String,
        nameKm: json['nameKm'] as String,
        price: (json['price'] as num).toDouble(),
        cost: (json['cost'] as num).toDouble(),
        stock: json.containsKey('stock') && json['stock'] != null
            ? json['stock'] as int
            : 99,
        active: json['active'] as bool,
        trackInventory: json['trackInventory'] as bool,
        imageUrl: json['imageUrl'] as String?,
        categoryId: json['categoryId'] as int,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'sku': sku,
        'barcode': barcode,
        'nameEn': nameEn,
        'nameKm': nameKm,
        'price': price,
        'cost': cost,
        'stock': stock,
        'active': active,
        'trackInventory': trackInventory,
        'imageUrl': imageUrl,
        'categoryId': categoryId,
      };

  /// Sample product for testing/development.
  static Product sample() => Product(
        id: 1,
        sku: 'SKU1',
        barcode: 'BARCODE1',
        nameEn: 'Sample Product',
        nameKm: 'ទំនិញប្រើប្រាស់',
        price: 10.0,
        cost: 5.0,
        stock: 100,
        active: true,
        trackInventory: true,
        imageUrl: null,
        categoryId: 1,
      );

  /// Returns a copy of this product with any provided fields replaced.
  Product copyWith({
    int? id,
    String? sku,
    String? barcode,
    String? nameEn,
    String? nameKm,
    double? price,
    double? cost,
    int? stock,
    bool? active,
    bool? trackInventory,
    String? imageUrl,
    int? categoryId,
  }) {
    return Product(
      id: id ?? this.id,
      sku: sku ?? this.sku,
      barcode: barcode ?? this.barcode,
      nameEn: nameEn ?? this.nameEn,
      nameKm: nameKm ?? this.nameKm,
      price: price ?? this.price,
      cost: cost ?? this.cost,
      stock: stock ?? this.stock,
      active: active ?? this.active,
      trackInventory: trackInventory ?? this.trackInventory,
      imageUrl: imageUrl ?? this.imageUrl,
      categoryId: categoryId ?? this.categoryId,
    );
  }
}
