// Placeholder classes for test compatibility

class CreditCollectionCommit {
  final double amountCollected;
  final String referenceNumber;
  CreditCollectionCommit({
    required this.amountCollected,
    required this.referenceNumber,
  });
}

class CreditCollectionAllocationInput {
  final String targetType;
  final int openingBalanceId;
  final double outstandingBefore;
  final double allocatedAmount;
  final double outstandingAfter;
  CreditCollectionAllocationInput({
    required this.targetType,
    required this.openingBalanceId,
    required this.outstandingBefore,
    required this.allocatedAmount,
    required this.outstandingAfter,
  });
}

class CreditCollectionAllocationRow {
  final String targetType;
  final int openingBalanceId;
  final double outstandingBefore;
  final double allocatedAmount;
  final double outstandingAfter;
  CreditCollectionAllocationRow({
    required this.targetType,
    required this.openingBalanceId,
    required this.outstandingBefore,
    required this.allocatedAmount,
    required this.outstandingAfter,
  });
}

class CreditLedgerResponse {
  final double creditBalance;
  CreditLedgerResponse({
    required this.creditBalance,
  });
}

class CustomerSaleHistory {
  final int saleId;
  CustomerSaleHistory({required this.saleId});
}

class CreditCollectionPreview {
  final List<CreditCollectionAllocationRow> allocations;
  final double amountAllocatable;
  final bool valid;
  final String message;
  CreditCollectionPreview({
    required this.allocations,
    required this.amountAllocatable,
    required this.valid,
    required this.message,
  });
}

class Customer {
  final int id;
  final double creditLimit;
  final double creditBalance;
  final String type;
  final String nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final int loyaltyPoints;

  const Customer({
    required this.id,
    required this.creditLimit,
    required this.creditBalance,
    required this.type,
    required this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    this.loyaltyPoints = 0,
  });
}

class CreateCustomerRequest {
  final double? creditLimit;
  final String? type;
  final String? nameEn;
  final String? nameKm;
  final String? phone;
  final String? email;
  final int? loyaltyPoints;

  CreateCustomerRequest({
    this.creditLimit,
    this.type,
    this.nameEn,
    this.nameKm,
    this.phone,
    this.email,
    this.loyaltyPoints,
  });
}
