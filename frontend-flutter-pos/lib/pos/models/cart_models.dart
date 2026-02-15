// Short-term: silence non-critical analyzer rules for onboarding.
// Remove or tighten these ignores when polishing models.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types, lines_longer_than_80_chars

import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'product_models.dart';

part 'cart_models.g.dart';

enum OrderStatus { DRAFT, HOLD, PAID, VOID, REFUNDED }

enum OrderMode { DINE_IN, TAKEAWAY, DELIVERY }

enum PaymentMethod { CASH, KHQR, CARD, BANK_TRANSFER }

@JsonSerializable()
class ModifierSelectionItem extends Equatable {
  const ModifierSelectionItem({
    required this.groupId,
    required this.groupName,
    required this.optionId,
    required this.optionName,
    required this.priceDelta,
  });

  factory ModifierSelectionItem.fromJson(final Map<String, dynamic> json) =>
      _$ModifierSelectionItemFromJson(json);
  final int groupId;
  final String groupName;
  final int optionId;
  final String optionName;
  final double priceDelta;
  Map<String, dynamic> toJson() => _$ModifierSelectionItemToJson(this);

  @override
  List<Object> get props =>
      <Object>[groupId, groupName, optionId, optionName, priceDelta];
}

@JsonSerializable()
class ModifierSelection extends Equatable {
  const ModifierSelection({
    required this.selections,
    required this.totalDelta,
    required this.summary,
  });

  factory ModifierSelection.fromJson(final Map<String, dynamic> json) =>
      _$ModifierSelectionFromJson(json);
  final List<ModifierSelectionItem> selections;
  final double totalDelta;
  final String summary;
  Map<String, dynamic> toJson() => _$ModifierSelectionToJson(this);

  @override
  List<Object> get props => <Object>[selections, totalDelta, summary];
}

@JsonSerializable()
class CartItem extends Equatable {
  const CartItem({
    required this.id,
    required this.product,
    required this.qty,
    required this.addedAt,
    this.discount = 0,
    this.unitPrice,
    this.note,
    this.modifiers,
  });

  factory CartItem.fromJson(final Map<String, dynamic> json) =>
      _$CartItemFromJson(json);
  final String id;
  final Product product;
  final int qty;
  final double discount;
  final double? unitPrice;
  final String? note;
  final ModifierSelection? modifiers;
  final int addedAt;
  Map<String, dynamic> toJson() => _$CartItemToJson(this);

  double get totalPrice {
    final basePrice = unitPrice ?? product.price;
    final modifierPrice = modifiers?.totalDelta ?? 0;
    return (basePrice + modifierPrice - discount) * qty;
  }

  @override
  List<Object?> get props => <Object?>[
        id,
        product,
        qty,
        discount,
        unitPrice,
        note,
        modifiers,
        addedAt,
      ];
}

@JsonSerializable()
class HeldOrder extends Equatable {
  const HeldOrder({
    required this.id,
    required this.code,
    required this.status,
    required this.total,
    required this.createdAt,
    required this.items,
    this.tableName,
  });

  factory HeldOrder.fromJson(final Map<String, dynamic> json) =>
      _$HeldOrderFromJson(json);
  final int id;
  final String code;
  final OrderStatus status;
  final double total;
  final String createdAt;
  final List<CartItem> items;
  final String? tableName;
  Map<String, dynamic> toJson() => _$HeldOrderToJson(this);

  @override
  List<Object?> get props =>
      <Object?>[id, code, status, total, createdAt, items, tableName];
}

@JsonSerializable()
class PaymentLine extends Equatable {
  const PaymentLine({
    required this.method,
    required this.amount,
  });

  factory PaymentLine.fromJson(final Map<String, dynamic> json) =>
      _$PaymentLineFromJson(json);
  final PaymentMethod method;
  final double amount;
  Map<String, dynamic> toJson() => _$PaymentLineToJson(this);

  @override
  List<Object> get props => <Object>[method, amount];
}
