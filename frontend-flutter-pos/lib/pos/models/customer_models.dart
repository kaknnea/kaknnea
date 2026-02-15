class Customer {
  final int id;
  final String? nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final double creditLimit;
  final double creditBalance;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  const Customer({
    required this.id,
    this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    required this.creditLimit,
    required this.creditBalance,
    this.createdAt,
    this.updatedAt,
  });

  factory Customer.fromJson(Map<String, dynamic> json) {
    return Customer(
      id: json['id'] as int,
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
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'nameEn': nameEn,
      'nameKm': nameKm,
      'phone': phone,
      'email': email,
      'creditLimit': creditLimit,
      'creditBalance': creditBalance,
      'createdAt': createdAt?.toIso8601String(),
      'updatedAt': updatedAt?.toIso8601String(),
    };
  }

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
  final String? nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final double? creditLimit;

  const CreateCustomerRequest({
    this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    this.creditLimit,
  });

  Map<String, dynamic> toJson() {
    return {
      'nameEn': nameEn,
      'nameKm': nameKm,
      'phone': phone,
      'email': email,
      'creditLimit': creditLimit,
    };
  }
}
