import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'product_models.dart';

part 'cart_models.g.dart';

enum OrderStatus { DRAFT, HOLD, PAID, VOID, REFUNDED }

enum OrderMode { DINE_IN, TAKEAWAY, DELIVERY }

enum PaymentMethod { CASH, KHQR, CARD, BANK_TRANSFER }

@JsonSerializable()
class ModifierSelectionItem extends Equatable {
  final int groupId;
  final String groupName;
  final int optionId;
  final String optionName;
  final double priceDelta;

  const ModifierSelectionItem({
    required this.groupId,
    required this.groupName,
    required this.optionId,
    required this.optionName,
    required this.priceDelta,
  });

  factory ModifierSelectionItem.fromJson(Map<String, dynamic> json) =>
      _$ModifierSelectionItemFromJson(json);
  Map<String, dynamic> toJson() => _$ModifierSelectionItemToJson(this);

  @override
  List<Object> get props =>
      [groupId, groupName, optionId, optionName, priceDelta];
}

@JsonSerializable()
class ModifierSelection extends Equatable {
  final List<ModifierSelectionItem> selections;
  final double totalDelta;
  final String summary;

  const ModifierSelection({
    required this.selections,
    required this.totalDelta,
    required this.summary,
  });

  factory ModifierSelection.fromJson(Map<String, dynamic> json) =>
      _$ModifierSelectionFromJson(json);
  Map<String, dynamic> toJson() => _$ModifierSelectionToJson(this);

  @override
  List<Object> get props => [selections, totalDelta, summary];
}

@JsonSerializable()
class CartItem extends Equatable {
  final String id;
  final Product product;
  final int qty;
  final double discount;
  final double? unitPrice;
  final String? note;
  final ModifierSelection? modifiers;
  final int addedAt;

  const CartItem({
    required this.id,
    required this.product,
    required this.qty,
    this.discount = 0,
    this.unitPrice,
    this.note,
    this.modifiers,
    required this.addedAt,
  });

  factory CartItem.fromJson(Map<String, dynamic> json) =>
      _$CartItemFromJson(json);
  Map<String, dynamic> toJson() => _$CartItemToJson(this);

  double get totalPrice {
    final basePrice = unitPrice ?? product.price;
    final modifierPrice = modifiers?.totalDelta ?? 0;
    return (basePrice + modifierPrice - discount) * qty;
  }

  @override
  List<Object?> get props =>
      [id, product, qty, discount, unitPrice, note, modifiers, addedAt];
}

@JsonSerializable()
class HeldOrder extends Equatable {
  final int id;
  final String code;
  final OrderStatus status;
  final double total;
  final String createdAt;
  final List<CartItem> items;
  final String? tableName;

  const HeldOrder({
    required this.id,
    required this.code,
    required this.status,
    required this.total,
    required this.createdAt,
    required this.items,
    this.tableName,
  });

  factory HeldOrder.fromJson(Map<String, dynamic> json) =>
      _$HeldOrderFromJson(json);
  Map<String, dynamic> toJson() => _$HeldOrderToJson(this);

  @override
  List<Object?> get props =>
      [id, code, status, total, createdAt, items, tableName];
}

@JsonSerializable()
class PaymentLine extends Equatable {
  final PaymentMethod method;
  final double amount;

  const PaymentLine({
    required this.method,
    required this.amount,
  });

  factory PaymentLine.fromJson(Map<String, dynamic> json) =>
      _$PaymentLineFromJson(json);
  Map<String, dynamic> toJson() => _$PaymentLineToJson(this);

  @override
  List<Object> get props => [method, amount];
}
