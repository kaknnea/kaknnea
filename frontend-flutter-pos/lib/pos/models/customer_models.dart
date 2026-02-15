// Short-term: silence non-critical analyzer rules for onboarding.
// Remove or tighten these ignores when polishing models.
// ignore_for_file: public_member_api_docs, unnecessary_final, always_specify_types, lines_longer_than_80_chars

class Customer {
  const Customer({
    required this.id,
    required this.creditLimit,
    required this.creditBalance,
    this.type,
    this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    this.createdAt,
    this.updatedAt,
  });

  factory Customer.fromJson(final Map<String, dynamic> json) => Customer(
        id: json['id'] as int,
        type: json['type'] as String?,
        nameEn: json['nameEn'] as String?,
        nameKm: json['nameKm'] as String?,
        phone: json['phone'] as String?,
        email: json['email'] as String?,
        creditLimit: (json['creditLimit'] as num?)?.toDouble() ?? 0.0,
        creditBalance: (json['creditBalance'] as num?)?.toDouble() ?? 0.0,
        createdAt: json['createdAt'] != null
            ? DateTime.parse(json['createdAt'] as String)
            : null,
        updatedAt: json['updatedAt'] != null
            ? DateTime.parse(json['updatedAt'] as String)
            : null,
      );
  final int id;
  final String? type;
  final String? nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final double creditLimit;
  final double creditBalance;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'type': type,
        'nameEn': nameEn,
        'nameKm': nameKm,
        'phone': phone,
        'email': email,
        'creditLimit': creditLimit,
        'creditBalance': creditBalance,
        'createdAt': createdAt?.toIso8601String(),
        'updatedAt': updatedAt?.toIso8601String(),
      };

  String get displayName {
    if (nameKm != null && nameKm!.isNotEmpty) {
      return nameKm!;
    }
    return nameEn ?? 'Unknown Customer';
  }

  double get availableCredit => creditLimit - creditBalance;

  bool get hasCreditLimit => creditLimit > 0;
}

class CreateCustomerRequest {
  const CreateCustomerRequest({
    this.type,
    this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    this.creditLimit,
  });
  final String? type;
  final String? nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final double? creditLimit;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'type': type ?? 'INDIVIDUAL',
        'nameEn': nameEn,
        'nameKm': nameKm,
        'phone': phone,
        'email': email,
        'creditLimit': creditLimit,
      };
}
