/// Models for Loyverse-style Advanced Inventory Management.
///
/// Covers: Stock Adjustments, Inventory Counts, Transfer Orders,
/// Purchase Orders, Suppliers, and Inventory History.

// ─────────────────────────────────────────────────────────────
// Stock Adjustment
// ─────────────────────────────────────────────────────────────
enum AdjustmentReason {
  received,
  damaged,
  lost,
  found,
  returned,
  manual,
  other,
}

extension AdjustmentReasonExt on AdjustmentReason {
  String get label {
    switch (this) {
      case AdjustmentReason.received:
        return 'Received';
      case AdjustmentReason.damaged:
        return 'Damaged';
      case AdjustmentReason.lost:
        return 'Lost';
      case AdjustmentReason.found:
        return 'Found';
      case AdjustmentReason.returned:
        return 'Returned';
      case AdjustmentReason.manual:
        return 'Manual Count';
      case AdjustmentReason.other:
        return 'Other';
    }
  }
}

class StockAdjustment {
  final int? id;
  final int productId;
  final String productName;
  final int previousStock;
  final int newStock;
  final int quantityChange; // positive = increase, negative = decrease
  final AdjustmentReason reason;
  final String? note;
  final DateTime createdAt;
  final String? createdBy;

  StockAdjustment({
    this.id,
    required this.productId,
    required this.productName,
    required this.previousStock,
    required this.newStock,
    required this.quantityChange,
    required this.reason,
    this.note,
    DateTime? createdAt,
    this.createdBy,
  }) : createdAt = createdAt ?? DateTime.now();

  factory StockAdjustment.fromJson(Map<String, dynamic> json) {
    return StockAdjustment(
      id: json['id'] as int?,
      productId: json['productId'] as int,
      productName: json['productName'] as String? ?? '',
      previousStock: json['previousStock'] as int,
      newStock: json['newStock'] as int,
      quantityChange: json['quantityChange'] as int,
      reason: AdjustmentReason.values.firstWhere(
        (r) => r.name == json['reason'],
        orElse: () => AdjustmentReason.manual,
      ),
      note: json['note'] as String?,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'] as String)
          : DateTime.now(),
      createdBy: json['createdBy'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'productId': productId,
        'productName': productName,
        'previousStock': previousStock,
        'newStock': newStock,
        'quantityChange': quantityChange,
        'reason': reason.name,
        if (note != null) 'note': note,
        'createdAt': createdAt.toIso8601String(),
        if (createdBy != null) 'createdBy': createdBy,
      };
}

// ─────────────────────────────────────────────────────────────
// Inventory Count
// ─────────────────────────────────────────────────────────────
enum CountStatus { draft, inProgress, completed, cancelled }

extension CountStatusExt on CountStatus {
  String get label {
    switch (this) {
      case CountStatus.draft:
        return 'Draft';
      case CountStatus.inProgress:
        return 'In Progress';
      case CountStatus.completed:
        return 'Completed';
      case CountStatus.cancelled:
        return 'Cancelled';
    }
  }
}

class InventoryCountItem {
  final int productId;
  final String productName;
  final int expectedStock;
  final int countedStock;
  final int? discrepancy;

  InventoryCountItem({
    required this.productId,
    required this.productName,
    required this.expectedStock,
    required this.countedStock,
    this.discrepancy,
  });

  int get actualDiscrepancy => countedStock - expectedStock;

  factory InventoryCountItem.fromJson(Map<String, dynamic> json) {
    return InventoryCountItem(
      productId: json['productId'] as int,
      productName: json['productName'] as String? ?? '',
      expectedStock: json['expectedStock'] as int,
      countedStock: json['countedStock'] as int,
      discrepancy: json['discrepancy'] as int?,
    );
  }

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'productName': productName,
        'expectedStock': expectedStock,
        'countedStock': countedStock,
        'discrepancy': actualDiscrepancy,
      };
}

class InventoryCount {
  final int? id;
  final String title;
  final CountStatus status;
  final List<InventoryCountItem> items;
  final DateTime createdAt;
  final DateTime? completedAt;
  final String? createdBy;
  final String? note;

  InventoryCount({
    this.id,
    required this.title,
    this.status = CountStatus.draft,
    this.items = const [],
    DateTime? createdAt,
    this.completedAt,
    this.createdBy,
    this.note,
  }) : createdAt = createdAt ?? DateTime.now();

  int get totalDiscrepancies =>
      items.fold(0, (sum, item) => sum + item.actualDiscrepancy.abs());

  int get itemCount => items.length;

  factory InventoryCount.fromJson(Map<String, dynamic> json) {
    return InventoryCount(
      id: json['id'] as int?,
      title: json['title'] as String,
      status: CountStatus.values.firstWhere(
        (s) => s.name == json['status'],
        orElse: () => CountStatus.draft,
      ),
      items: (json['items'] as List<dynamic>?)
              ?.map((e) =>
                  InventoryCountItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'] as String)
          : DateTime.now(),
      completedAt: json['completedAt'] != null
          ? DateTime.parse(json['completedAt'] as String)
          : null,
      createdBy: json['createdBy'] as String?,
      note: json['note'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'title': title,
        'status': status.name,
        'items': items.map((e) => e.toJson()).toList(),
        'createdAt': createdAt.toIso8601String(),
        if (completedAt != null) 'completedAt': completedAt!.toIso8601String(),
        if (createdBy != null) 'createdBy': createdBy,
        if (note != null) 'note': note,
      };
}

// ─────────────────────────────────────────────────────────────
// Supplier
// ─────────────────────────────────────────────────────────────
class Supplier {
  final int? id;
  final String name;
  final String? contactPerson;
  final String? email;
  final String? phone;
  final String? address;
  final bool active;

  Supplier({
    this.id,
    required this.name,
    this.contactPerson,
    this.email,
    this.phone,
    this.address,
    this.active = true,
  });

  factory Supplier.fromJson(Map<String, dynamic> json) => Supplier(
        id: json['id'] as int?,
        name: json['name'] as String,
        contactPerson: json['contactPerson'] as String?,
        email: json['email'] as String?,
        phone: json['phone'] as String?,
        address: json['address'] as String?,
        active: json['active'] as bool? ?? true,
      );

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'name': name,
        if (contactPerson != null) 'contactPerson': contactPerson,
        if (email != null) 'email': email,
        if (phone != null) 'phone': phone,
        if (address != null) 'address': address,
        'active': active,
      };
}

// ─────────────────────────────────────────────────────────────
// Purchase Order
// ─────────────────────────────────────────────────────────────
enum PurchaseOrderStatus { draft, sent, partiallyReceived, received, cancelled }

extension PurchaseOrderStatusExt on PurchaseOrderStatus {
  String get label {
    switch (this) {
      case PurchaseOrderStatus.draft:
        return 'Draft';
      case PurchaseOrderStatus.sent:
        return 'Sent';
      case PurchaseOrderStatus.partiallyReceived:
        return 'Partially Received';
      case PurchaseOrderStatus.received:
        return 'Received';
      case PurchaseOrderStatus.cancelled:
        return 'Cancelled';
    }
  }
}

class PurchaseOrderItem {
  final int productId;
  final String productName;
  final int quantityOrdered;
  final int quantityReceived;
  final double unitCost;

  PurchaseOrderItem({
    required this.productId,
    required this.productName,
    required this.quantityOrdered,
    this.quantityReceived = 0,
    this.unitCost = 0,
  });

  double get totalCost => unitCost * quantityOrdered;
  bool get isFullyReceived => quantityReceived >= quantityOrdered;

  factory PurchaseOrderItem.fromJson(Map<String, dynamic> json) =>
      PurchaseOrderItem(
        productId: json['productId'] as int,
        productName: json['productName'] as String? ?? '',
        quantityOrdered: json['quantityOrdered'] as int,
        quantityReceived: json['quantityReceived'] as int? ?? 0,
        unitCost: (json['unitCost'] as num?)?.toDouble() ?? 0,
      );

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'productName': productName,
        'quantityOrdered': quantityOrdered,
        'quantityReceived': quantityReceived,
        'unitCost': unitCost,
      };
}

class PurchaseOrder {
  final int? id;
  final String orderNumber;
  final int? supplierId;
  final String? supplierName;
  final PurchaseOrderStatus status;
  final List<PurchaseOrderItem> items;
  final DateTime createdAt;
  final DateTime? expectedDate;
  final String? note;
  final double? shippingCost;
  final double? additionalCost;

  PurchaseOrder({
    this.id,
    required this.orderNumber,
    this.supplierId,
    this.supplierName,
    this.status = PurchaseOrderStatus.draft,
    this.items = const [],
    DateTime? createdAt,
    this.expectedDate,
    this.note,
    this.shippingCost,
    this.additionalCost,
  }) : createdAt = createdAt ?? DateTime.now();

  double get totalCost =>
      items.fold(0.0, (sum, item) => sum + item.totalCost) +
      (shippingCost ?? 0) +
      (additionalCost ?? 0);

  int get totalItems =>
      items.fold(0, (sum, item) => sum + item.quantityOrdered);

  factory PurchaseOrder.fromJson(Map<String, dynamic> json) => PurchaseOrder(
        id: json['id'] as int?,
        orderNumber: json['orderNumber'] as String,
        supplierId: json['supplierId'] as int?,
        supplierName: json['supplierName'] as String?,
        status: PurchaseOrderStatus.values.firstWhere(
          (s) => s.name == json['status'],
          orElse: () => PurchaseOrderStatus.draft,
        ),
        items: (json['items'] as List<dynamic>?)
                ?.map(
                    (e) => PurchaseOrderItem.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
        createdAt: json['createdAt'] != null
            ? DateTime.parse(json['createdAt'] as String)
            : DateTime.now(),
        expectedDate: json['expectedDate'] != null
            ? DateTime.parse(json['expectedDate'] as String)
            : null,
        note: json['note'] as String?,
        shippingCost: (json['shippingCost'] as num?)?.toDouble(),
        additionalCost: (json['additionalCost'] as num?)?.toDouble(),
      );

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'orderNumber': orderNumber,
        if (supplierId != null) 'supplierId': supplierId,
        if (supplierName != null) 'supplierName': supplierName,
        'status': status.name,
        'items': items.map((e) => e.toJson()).toList(),
        'createdAt': createdAt.toIso8601String(),
        if (expectedDate != null)
          'expectedDate': expectedDate!.toIso8601String(),
        if (note != null) 'note': note,
        if (shippingCost != null) 'shippingCost': shippingCost,
        if (additionalCost != null) 'additionalCost': additionalCost,
      };
}

// ─────────────────────────────────────────────────────────────
// Transfer Order (between locations)
// ─────────────────────────────────────────────────────────────
enum TransferOrderStatus { draft, inTransit, received, cancelled }

extension TransferOrderStatusExt on TransferOrderStatus {
  String get label {
    switch (this) {
      case TransferOrderStatus.draft:
        return 'Draft';
      case TransferOrderStatus.inTransit:
        return 'In Transit';
      case TransferOrderStatus.received:
        return 'Received';
      case TransferOrderStatus.cancelled:
        return 'Cancelled';
    }
  }
}

class TransferOrderItem {
  final int productId;
  final String productName;
  final int quantity;

  TransferOrderItem({
    required this.productId,
    required this.productName,
    required this.quantity,
  });

  factory TransferOrderItem.fromJson(Map<String, dynamic> json) =>
      TransferOrderItem(
        productId: json['productId'] as int,
        productName: json['productName'] as String? ?? '',
        quantity: json['quantity'] as int,
      );

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'productName': productName,
        'quantity': quantity,
      };
}

class TransferOrder {
  final int? id;
  final String transferNumber;
  final String fromLocation;
  final String toLocation;
  final TransferOrderStatus status;
  final List<TransferOrderItem> items;
  final DateTime createdAt;
  final DateTime? receivedAt;
  final String? note;

  TransferOrder({
    this.id,
    required this.transferNumber,
    required this.fromLocation,
    required this.toLocation,
    this.status = TransferOrderStatus.draft,
    this.items = const [],
    DateTime? createdAt,
    this.receivedAt,
    this.note,
  }) : createdAt = createdAt ?? DateTime.now();

  int get totalItems =>
      items.fold(0, (sum, item) => sum + item.quantity);

  factory TransferOrder.fromJson(Map<String, dynamic> json) => TransferOrder(
        id: json['id'] as int?,
        transferNumber: json['transferNumber'] as String,
        fromLocation: json['fromLocation'] as String,
        toLocation: json['toLocation'] as String,
        status: TransferOrderStatus.values.firstWhere(
          (s) => s.name == json['status'],
          orElse: () => TransferOrderStatus.draft,
        ),
        items: (json['items'] as List<dynamic>?)
                ?.map((e) =>
                    TransferOrderItem.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
        createdAt: json['createdAt'] != null
            ? DateTime.parse(json['createdAt'] as String)
            : DateTime.now(),
        receivedAt: json['receivedAt'] != null
            ? DateTime.parse(json['receivedAt'] as String)
            : null,
        note: json['note'] as String?,
      );

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'transferNumber': transferNumber,
        'fromLocation': fromLocation,
        'toLocation': toLocation,
        'status': status.name,
        'items': items.map((e) => e.toJson()).toList(),
        'createdAt': createdAt.toIso8601String(),
        if (receivedAt != null) 'receivedAt': receivedAt!.toIso8601String(),
        if (note != null) 'note': note,
      };
}

// ─────────────────────────────────────────────────────────────
// Inventory History Entry
// ─────────────────────────────────────────────────────────────
enum InventoryEventType {
  sale,
  purchaseReceived,
  adjustment,
  count,
  transferOut,
  transferIn,
  production,
  returnIn,
  returnOut,
}

extension InventoryEventTypeExt on InventoryEventType {
  String get label {
    switch (this) {
      case InventoryEventType.sale:
        return 'Sale';
      case InventoryEventType.purchaseReceived:
        return 'Purchase Received';
      case InventoryEventType.adjustment:
        return 'Adjustment';
      case InventoryEventType.count:
        return 'Inventory Count';
      case InventoryEventType.transferOut:
        return 'Transfer Out';
      case InventoryEventType.transferIn:
        return 'Transfer In';
      case InventoryEventType.production:
        return 'Production';
      case InventoryEventType.returnIn:
        return 'Return In';
      case InventoryEventType.returnOut:
        return 'Return Out';
    }
  }
}

class InventoryHistoryEntry {
  final int? id;
  final int productId;
  final String productName;
  final InventoryEventType eventType;
  final int quantityChange; // negative = decrease, positive = increase
  final int stockAfter;
  final String? referenceNumber;
  final DateTime createdAt;
  final String? createdBy;

  InventoryHistoryEntry({
    this.id,
    required this.productId,
    required this.productName,
    required this.eventType,
    required this.quantityChange,
    required this.stockAfter,
    this.referenceNumber,
    DateTime? createdAt,
    this.createdBy,
  }) : createdAt = createdAt ?? DateTime.now();

  factory InventoryHistoryEntry.fromJson(Map<String, dynamic> json) =>
      InventoryHistoryEntry(
        id: json['id'] as int?,
        productId: json['productId'] as int,
        productName: json['productName'] as String? ?? '',
        eventType: InventoryEventType.values.firstWhere(
          (e) => e.name == json['eventType'],
          orElse: () => InventoryEventType.adjustment,
        ),
        quantityChange: json['quantityChange'] as int,
        stockAfter: json['stockAfter'] as int,
        referenceNumber: json['referenceNumber'] as String?,
        createdAt: json['createdAt'] != null
            ? DateTime.parse(json['createdAt'] as String)
            : DateTime.now(),
        createdBy: json['createdBy'] as String?,
      );

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'productId': productId,
        'productName': productName,
        'eventType': eventType.name,
        'quantityChange': quantityChange,
        'stockAfter': stockAfter,
        if (referenceNumber != null) 'referenceNumber': referenceNumber,
        'createdAt': createdAt.toIso8601String(),
        if (createdBy != null) 'createdBy': createdBy,
      };
}

// ─────────────────────────────────────────────────────────────
// Inventory Valuation
// ─────────────────────────────────────────────────────────────
class InventoryValuationItem {
  final int productId;
  final String productName;
  final String sku;
  final int stock;
  final double cost;
  final double totalValue;

  InventoryValuationItem({
    required this.productId,
    required this.productName,
    required this.sku,
    required this.stock,
    required this.cost,
    required this.totalValue,
  });

  factory InventoryValuationItem.fromJson(Map<String, dynamic> json) =>
      InventoryValuationItem(
        productId: json['productId'] as int,
        productName: json['productName'] as String,
        sku: json['sku'] as String? ?? '',
        stock: json['stock'] as int,
        cost: (json['cost'] as num).toDouble(),
        totalValue: (json['totalValue'] as num).toDouble(),
      );

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'productName': productName,
        'sku': sku,
        'stock': stock,
        'cost': cost,
        'totalValue': totalValue,
      };
}

class InventoryValuationReport {
  final DateTime generatedAt;
  final List<InventoryValuationItem> items;
  final double totalValue;
  final int totalItems;
  final int totalProducts;

  InventoryValuationReport({
    DateTime? generatedAt,
    this.items = const [],
    this.totalValue = 0,
    this.totalItems = 0,
    this.totalProducts = 0,
  }) : generatedAt = generatedAt ?? DateTime.now();

  factory InventoryValuationReport.fromJson(Map<String, dynamic> json) =>
      InventoryValuationReport(
        generatedAt: json['generatedAt'] != null
            ? DateTime.parse(json['generatedAt'] as String)
            : DateTime.now(),
        items: (json['items'] as List<dynamic>?)
                ?.map((e) =>
                    InventoryValuationItem.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
        totalValue: (json['totalValue'] as num?)?.toDouble() ?? 0,
        totalItems: json['totalItems'] as int? ?? 0,
        totalProducts: json['totalProducts'] as int? ?? 0,
      );

  Map<String, dynamic> toJson() => {
        'generatedAt': generatedAt.toIso8601String(),
        'items': items.map((e) => e.toJson()).toList(),
        'totalValue': totalValue,
        'totalItems': totalItems,
        'totalProducts': totalProducts,
      };
}

// ─────────────────────────────────────────────────────────────
// Store / Location
// ─────────────────────────────────────────────────────────────
class StoreLocation {
  final int? id;
  final String name;
  final String? address;
  final bool active;

  StoreLocation({
    this.id,
    required this.name,
    this.address,
    this.active = true,
  });

  factory StoreLocation.fromJson(Map<String, dynamic> json) => StoreLocation(
        id: json['id'] as int?,
        name: json['name'] as String,
        address: json['address'] as String?,
        active: json['active'] as bool? ?? true,
      );

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'name': name,
        if (address != null) 'address': address,
        'active': active,
      };

  static StoreLocation sample() => StoreLocation(id: 1, name: 'Main Store');
}
