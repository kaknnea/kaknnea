// GENERATED CODE - DO NOT MODIFY BY HAND

// ignore_for_file: always_specify_types, prefer_final_parameters, unnecessary_null_checks, unnecessary_final, public_member_api_docs

part of 'product_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Category _$CategoryFromJson(Map<String, dynamic> json) => Category(
      id: (json['id'] as num).toInt(),
      nameEn: json['nameEn'] as String,
      nameKm: json['nameKm'] as String,
      active: json['active'] as bool?,
    );

Map<String, dynamic> _$CategoryToJson(Category instance) => <String, dynamic>{
      'id': instance.id,
      'nameEn': instance.nameEn,
      'nameKm': instance.nameKm,
      'active': instance.active,
    };

ProductImage _$ProductImageFromJson(Map<String, dynamic> json) => ProductImage(
      id: (json['id'] as num?)?.toInt(),
      url: json['url'] as String,
      primary: json['primary'] as bool?,
    );

Map<String, dynamic> _$ProductImageToJson(ProductImage instance) =>
    <String, dynamic>{
      'id': instance.id,
      'url': instance.url,
      'primary': instance.primary,
    };

Product _$ProductFromJson(Map<String, dynamic> json) => Product(
      id: (json['id'] as num).toInt(),
      sku: json['sku'] as String,
      barcode: json['barcode'] as String,
      nameEn: json['nameEn'] as String,
      nameKm: json['nameKm'] as String,
      price: (json['price'] as num).toDouble(),
      cost: (json['cost'] as num?)?.toDouble(),
      stock: (json['stock'] as num?)?.toInt(),
      active: json['active'] as bool?,
      trackInventory: json['trackInventory'] as bool?,
      imageUrl: json['imageUrl'] as String?,
      images: (json['images'] as List<dynamic>?)
          ?.map((e) => ProductImage.fromJson(e as Map<String, dynamic>))
          .toList(),
      categoryId: (json['categoryId'] as num?)?.toInt(),
      bestseller: json['bestseller'] as bool?,
      outOfStock: json['outOfStock'] as bool?,
    );

Map<String, dynamic> _$ProductToJson(Product instance) => <String, dynamic>{
      'id': instance.id,
      'sku': instance.sku,
      'barcode': instance.barcode,
      'nameEn': instance.nameEn,
      'nameKm': instance.nameKm,
      'price': instance.price,
      'cost': instance.cost,
      'stock': instance.stock,
      'active': instance.active,
      'trackInventory': instance.trackInventory,
      'imageUrl': instance.imageUrl,
      'images': instance.images,
      'categoryId': instance.categoryId,
      'bestseller': instance.bestseller,
      'outOfStock': instance.outOfStock,
    };
