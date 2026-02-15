import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'product_models.g.dart';

@JsonSerializable()
class Category extends Equatable {
  final int id;
  final String nameEn;
  final String nameKm;
  final bool? active;

  const Category({
    required this.id,
    required this.nameEn,
    required this.nameKm,
    this.active,
  });

  factory Category.fromJson(Map<String, dynamic> json) =>
      _$CategoryFromJson(json);
  Map<String, dynamic> toJson() => _$CategoryToJson(this);

  @override
  List<Object?> get props => [id, nameEn, nameKm, active];
}

@JsonSerializable()
class ProductImage extends Equatable {
  final int? id;
  final String url;
  final bool? primary;

  const ProductImage({
    this.id,
    required this.url,
    this.primary,
  });

  factory ProductImage.fromJson(Map<String, dynamic> json) =>
      _$ProductImageFromJson(json);
  Map<String, dynamic> toJson() => _$ProductImageToJson(this);

  @override
  List<Object?> get props => [id, url, primary];
}

@JsonSerializable()
class Product extends Equatable {
  final int id;
  final String sku;
  final String barcode;
  final String nameEn;
  final String nameKm;
  final double price;
  final double? cost;
  final int? stock;
  final bool? active;
  final bool? trackInventory;
  final String? imageUrl;
  final List<ProductImage>? images;
  final int? categoryId;
  final bool? bestseller;
  final bool? outOfStock;

  const Product({
    required this.id,
    required this.sku,
    required this.barcode,
    required this.nameEn,
    required this.nameKm,
    required this.price,
    this.cost,
    this.stock,
    this.active,
    this.trackInventory,
    this.imageUrl,
    this.images,
    this.categoryId,
    this.bestseller,
    this.outOfStock,
  });

  factory Product.fromJson(Map<String, dynamic> json) =>
      _$ProductFromJson(json);
  Map<String, dynamic> toJson() => _$ProductToJson(this);

  @override
  List<Object?> get props => [
        id,
        sku,
        barcode,
        nameEn,
        nameKm,
        price,
        cost,
        stock,
        active,
        trackInventory,
        imageUrl,
        images,
        categoryId,
        bestseller,
        outOfStock
      ];
}
