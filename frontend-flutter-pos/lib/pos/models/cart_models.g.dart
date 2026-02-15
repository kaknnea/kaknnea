// GENERATED CODE - DO NOT MODIFY BY HAND

// ignore_for_file: always_specify_types, prefer_final_parameters, unnecessary_null_checks, unnecessary_final, public_member_api_docs

part of 'cart_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ModifierSelectionItem _$ModifierSelectionItemFromJson(
        Map<String, dynamic> json) =>
    ModifierSelectionItem(
      groupId: (json['groupId'] as num).toInt(),
      groupName: json['groupName'] as String,
      optionId: (json['optionId'] as num).toInt(),
      optionName: json['optionName'] as String,
      priceDelta: (json['priceDelta'] as num).toDouble(),
    );

Map<String, dynamic> _$ModifierSelectionItemToJson(
        ModifierSelectionItem instance) =>
    <String, dynamic>{
      'groupId': instance.groupId,
      'groupName': instance.groupName,
      'optionId': instance.optionId,
      'optionName': instance.optionName,
      'priceDelta': instance.priceDelta,
    };

ModifierSelection _$ModifierSelectionFromJson(Map<String, dynamic> json) =>
    ModifierSelection(
      selections: (json['selections'] as List<dynamic>)
          .map((e) => ModifierSelectionItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      totalDelta: (json['totalDelta'] as num).toDouble(),
      summary: json['summary'] as String,
    );

Map<String, dynamic> _$ModifierSelectionToJson(ModifierSelection instance) =>
    <String, dynamic>{
      'selections': instance.selections,
      'totalDelta': instance.totalDelta,
      'summary': instance.summary,
    };

CartItem _$CartItemFromJson(Map<String, dynamic> json) => CartItem(
      id: json['id'] as String,
      product: Product.fromJson(json['product'] as Map<String, dynamic>),
      qty: (json['qty'] as num).toInt(),
      discount: (json['discount'] as num?)?.toDouble() ?? 0,
      unitPrice: (json['unitPrice'] as num?)?.toDouble(),
      note: json['note'] as String?,
      modifiers: json['modifiers'] == null
          ? null
          : ModifierSelection.fromJson(
              json['modifiers'] as Map<String, dynamic>),
      addedAt: (json['addedAt'] as num).toInt(),
    );

Map<String, dynamic> _$CartItemToJson(CartItem instance) => <String, dynamic>{
      'id': instance.id,
      'product': instance.product,
      'qty': instance.qty,
      'discount': instance.discount,
      'unitPrice': instance.unitPrice,
      'note': instance.note,
      'modifiers': instance.modifiers,
      'addedAt': instance.addedAt,
    };

HeldOrder _$HeldOrderFromJson(Map<String, dynamic> json) => HeldOrder(
      id: (json['id'] as num).toInt(),
      code: json['code'] as String,
      status: $enumDecode(_$OrderStatusEnumMap, json['status']),
      total: (json['total'] as num).toDouble(),
      createdAt: json['createdAt'] as String,
      items: (json['items'] as List<dynamic>)
          .map((e) => CartItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      tableName: json['tableName'] as String?,
    );

Map<String, dynamic> _$HeldOrderToJson(HeldOrder instance) => <String, dynamic>{
      'id': instance.id,
      'code': instance.code,
      'status': _$OrderStatusEnumMap[instance.status]!,
      'total': instance.total,
      'createdAt': instance.createdAt,
      'items': instance.items,
      'tableName': instance.tableName,
    };

const _$OrderStatusEnumMap = {
  OrderStatus.DRAFT: 'DRAFT',
  OrderStatus.HOLD: 'HOLD',
  OrderStatus.PAID: 'PAID',
  OrderStatus.VOID: 'VOID',
  OrderStatus.REFUNDED: 'REFUNDED',
};

PaymentLine _$PaymentLineFromJson(Map<String, dynamic> json) => PaymentLine(
      method: $enumDecode(_$PaymentMethodEnumMap, json['method']),
      amount: (json['amount'] as num).toDouble(),
    );

Map<String, dynamic> _$PaymentLineToJson(PaymentLine instance) =>
    <String, dynamic>{
      'method': _$PaymentMethodEnumMap[instance.method]!,
      'amount': instance.amount,
    };

const _$PaymentMethodEnumMap = {
  PaymentMethod.CASH: 'CASH',
  PaymentMethod.KHQR: 'KHQR',
  PaymentMethod.CARD: 'CARD',
  PaymentMethod.BANK_TRANSFER: 'BANK_TRANSFER',
};
