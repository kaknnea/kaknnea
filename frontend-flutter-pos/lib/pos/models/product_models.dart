// Short-term: silence non-critical analyzer rules for onboarding.
// Remove or tighten these ignores when polishing models.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types, lines_longer_than_80_chars

import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'product_models.g.dart';

@JsonSerializable()
class Category extends Equatable {
  const Category({
    required this.id,
    required this.nameEn,
    required this.nameKm,
    this.active,
  });

  factory Category.fromJson(final Map<String, dynamic> json) =>
      _$CategoryFromJson(json);
  final int id;
  final String nameEn;
  final String nameKm;
  final bool? active;
  Map<String, dynamic> toJson() => _$CategoryToJson(this);

  @override
  List<Object?> get props => <Object?>[id, nameEn, nameKm, active];
}

@JsonSerializable()
class ProductImage extends Equatable {
  const ProductImage({
    required this.url,
    this.id,
    this.primary,
  });

  factory ProductImage.fromJson(final Map<String, dynamic> json) =>
      _$ProductImageFromJson(json);
  final int? id;
  final String url;
  final bool? primary;
  Map<String, dynamic> toJson() => _$ProductImageToJson(this);

  @override
  List<Object?> get props => <Object?>[id, url, primary];
}

@JsonSerializable()
class Product extends Equatable {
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

  factory Product.fromJson(final Map<String, dynamic> json) =>
      _$ProductFromJson(json);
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
  Map<String, dynamic> toJson() => _$ProductToJson(this);

  @override
  List<Object?> get props => <Object?>[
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
        outOfStock,
      ];
}
