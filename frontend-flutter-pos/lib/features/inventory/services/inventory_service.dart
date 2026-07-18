import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/inventory_models.dart';
import '../../../core/services/api_service.dart';

/// Abstract service for inventory operations.
abstract class InventoryService {
  // ── Stock Adjustments ──
  Future<List<StockAdjustment>> getAdjustments();
  Future<StockAdjustment> createAdjustment(StockAdjustment adjustment);

  // ── Inventory Counts ──
  Future<List<InventoryCount>> getCounts();
  Future<InventoryCount> createCount(InventoryCount count);
  Future<InventoryCount> updateCount(InventoryCount count);
  Future<void> deleteCount(int id);

  // ── Suppliers ──
  Future<List<Supplier>> getSuppliers();
  Future<Supplier> createSupplier(Supplier supplier);
  Future<Supplier> updateSupplier(Supplier supplier);
  Future<void> deleteSupplier(int id);

  // ── Purchase Orders ──
  Future<List<PurchaseOrder>> getPurchaseOrders();
  Future<PurchaseOrder> createPurchaseOrder(PurchaseOrder order);
  Future<PurchaseOrder> updatePurchaseOrder(PurchaseOrder order);

  // ── Transfer Orders ──
  Future<List<TransferOrder>> getTransferOrders();
  Future<TransferOrder> createTransferOrder(TransferOrder order);
  Future<TransferOrder> updateTransferOrder(TransferOrder order);

  // ── Inventory History ──
  Future<List<InventoryHistoryEntry>> getHistory({int? productId, int page = 0, int size = 50});
  Future<List<InventoryHistoryEntry>> getHistoryByProduct(int productId);

  // ── Inventory Valuation ──
  Future<InventoryValuationReport> getValuationReport();

  // ── Store Locations ──
  Future<List<StoreLocation>> getLocations();
}

/// API-based implementation.
class ApiInventoryService extends InventoryService {
  final ApiService _api;
  static const int _defaultStoreId = 1;

  ApiInventoryService(this._api);

  // ── Adjustments ──
  @override
  Future<List<StockAdjustment>> getAdjustments() async {
    final resp = await _api.get<List<dynamic>>('/api/inventory/movements');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => StockAdjustment(
              id: (e['id'] as num?)?.toInt(),
              productId: (e['productId'] as num?)?.toInt() ?? 0,
              productName: e['productNameEn'] as String? ?? '',
              previousStock: 0,
              newStock: 0,
              quantityChange:
                  ((e['quantity'] as num?)?.toDouble() ?? 0).round(),
              reason: AdjustmentReason.manual,
              note: e['reason'] as String?,
              createdAt: e['createdAt'] != null
                  ? DateTime.parse(e['createdAt'] as String)
                  : DateTime.now(),
              createdBy: e['createdBy'] as String?,
            ))
        .toList();
  }

  @override
  Future<StockAdjustment> createAdjustment(StockAdjustment adjustment) async {
    final resp = await _api.post<Map<String, dynamic>>(
      '/api/inventory/adjust',
      data: {
        'productId': adjustment.productId,
        'quantity': adjustment.quantityChange,
        'reason': adjustment.note ?? adjustment.reason.label,
        'storeId': 1,
      },
    );
    return StockAdjustment(
      productId: (resp['productId'] as num?)?.toInt() ?? adjustment.productId,
      productName: adjustment.productName,
      previousStock: adjustment.previousStock,
      newStock: (resp['quantity'] as num?)?.round() ?? adjustment.newStock,
      quantityChange: adjustment.quantityChange,
      reason: adjustment.reason,
      note: adjustment.note,
    );
  }

  // ── Counts ──
  @override
  Future<List<InventoryCount>> getCounts() async {
    final snapshotDate = _today();
    final entries = await _loadCountEntries(snapshotDate);
    if (entries.isEmpty) {
      return <InventoryCount>[];
    }
    return [
      _mapInventoryCount(
        snapshotDate: snapshotDate,
        title: 'Inventory Count - $snapshotDate',
        entries: entries,
      ),
    ];
  }

  @override
  Future<InventoryCount> createCount(InventoryCount count) async {
    final snapshotDate = _today();
    final existingEntries = await _loadCountEntries(snapshotDate);
    if (existingEntries.isNotEmpty) {
      return _mapInventoryCount(
        snapshotDate: snapshotDate,
        title: count.title,
        entries: existingEntries,
      );
    }
    await _api.post<void>(
      '/api/inventory/snapshots',
      queryParameters: {
        'date': snapshotDate,
        'storeId': _defaultStoreId,
      },
    );

    final entries = await _loadCountEntries(snapshotDate);
    return _mapInventoryCount(
      snapshotDate: snapshotDate,
      title: count.title,
      entries: entries,
    );
  }

  @override
  Future<InventoryCount> updateCount(InventoryCount count) async {
    final snapshotDate = _today();
    final entries = await _loadCountEntries(snapshotDate);
    final snapshotByProductId = {
      for (final entry in entries)
        (entry['productId'] as num).toInt(): (entry['snapshotId'] as num).toInt(),
    };

    for (final item in count.items) {
      final snapshotId = snapshotByProductId[item.productId];
      if (snapshotId == null) {
        continue;
      }
      await _api.post<Map<String, dynamic>>(
        '/api/inventory/counts/entry',
        data: {
          'snapshotDate': snapshotDate,
          'storeId': _defaultStoreId,
          'snapshotId': snapshotId,
          'countedQuantity': item.countedStock,
          if ((count.note ?? '').isNotEmpty) 'notes': count.note,
        },
      );
    }

    if (count.status == CountStatus.completed) {
      await _api.post<Map<String, dynamic>>(
        '/api/inventory/counts/post',
        data: {
          'snapshotDate': snapshotDate,
          'storeId': _defaultStoreId,
        },
      );
    }

    final updatedEntries = await _loadCountEntries(snapshotDate);
    return _mapInventoryCount(
      snapshotDate: snapshotDate,
      title: count.title,
      entries: updatedEntries,
      forcedStatus: count.status,
      note: count.note,
    );
  }

  @override
  Future<void> deleteCount(int id) async {
    return;
  }

  Future<List<Map<String, dynamic>>> _loadCountEntries(String snapshotDate) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/inventory/counts',
      queryParameters: {
        'date': snapshotDate,
        'storeId': _defaultStoreId,
      },
    );
    return resp.cast<Map<String, dynamic>>();
  }

  InventoryCount _mapInventoryCount({
    required String snapshotDate,
    required String title,
    required List<Map<String, dynamic>> entries,
    CountStatus? forcedStatus,
    String? note,
  }) {
    final items = entries
        .map(
          (e) => InventoryCountItem(
            productId: (e['productId'] as num?)?.toInt() ?? 0,
            productName: e['productNameEn'] as String? ?? '',
            expectedStock:
                ((e['expectedQuantity'] as num?)?.toDouble() ?? 0).round(),
            countedStock:
                ((e['countedQuantity'] as num?)?.toDouble() ??
                        (e['expectedQuantity'] as num?)?.toDouble() ??
                        0)
                    .round(),
            discrepancy:
                ((e['varianceQuantity'] as num?)?.toDouble() ?? 0).round(),
          ),
        )
        .toList();

    return InventoryCount(
      id: int.tryParse(snapshotDate.replaceAll('-', '')),
      title: title,
      status: forcedStatus ?? _resolveCountStatus(entries),
      items: items,
      createdAt:
          DateTime.tryParse('${snapshotDate}T00:00:00') ?? DateTime.now(),
      completedAt: (forcedStatus ?? _resolveCountStatus(entries)) ==
              CountStatus.completed
          ? DateTime.now()
          : null,
      note: note,
    );
  }

  CountStatus _resolveCountStatus(List<Map<String, dynamic>> entries) {
    final statuses = entries
        .map((e) => (e['countStatus'] as String? ?? 'SNAPSHOT').toUpperCase())
        .toSet();
    if (statuses.contains('POSTED')) {
      return CountStatus.completed;
    }
    if (statuses.contains('COUNTED')) {
      return CountStatus.inProgress;
    }
    return CountStatus.draft;
  }

  String _today() => DateTime.now().toIso8601String().split('T').first;

  // ── Suppliers ──
  @override
  Future<List<Supplier>> getSuppliers() async {
    final resp = await _api.get<List<dynamic>>('/api/suppliers');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => Supplier.fromJson(e))
        .toList();
  }

  @override
  Future<Supplier> createSupplier(Supplier supplier) async {
    final resp = await _api.post<Map<String, dynamic>>(
      '/api/suppliers',
      data: supplier.toJson(),
    );
    return Supplier.fromJson(resp);
  }

  @override
  Future<Supplier> updateSupplier(Supplier supplier) async {
    final resp = await _api.put<Map<String, dynamic>>(
      '/api/suppliers/${supplier.id}',
      data: supplier.toJson(),
    );
    return Supplier.fromJson(resp);
  }

  @override
  Future<void> deleteSupplier(int id) async {
    await _api.delete('/api/suppliers/$id');
  }

  // ── Purchase Orders ──
  @override
  Future<List<PurchaseOrder>> getPurchaseOrders() async {
    final resp = await _api.get<List<dynamic>>('/api/purchase-orders');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => PurchaseOrder.fromJson(e))
        .toList();
  }

  @override
  Future<PurchaseOrder> createPurchaseOrder(PurchaseOrder order) async {
    final resp = await _api.post<Map<String, dynamic>>(
      '/api/purchase-orders',
      data: order.toJson(),
    );
    return PurchaseOrder.fromJson(resp);
  }

  @override
  Future<PurchaseOrder> updatePurchaseOrder(PurchaseOrder order) async {
    final resp = await _api.put<Map<String, dynamic>>(
      '/api/purchase-orders/${order.id}',
      data: order.toJson(),
    );
    return PurchaseOrder.fromJson(resp);
  }

  // ── Transfer Orders ──
  @override
  Future<List<TransferOrder>> getTransferOrders() async {
    final resp = await _api.get<List<dynamic>>('/api/inventory/transfers');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => TransferOrder.fromJson(e))
        .toList();
  }

  @override
  Future<TransferOrder> createTransferOrder(TransferOrder order) async {
    final resp = await _api.post<Map<String, dynamic>>(
      '/api/inventory/transfers',
      data: order.toJson(),
    );
    return TransferOrder.fromJson(resp);
  }

  @override
  Future<TransferOrder> updateTransferOrder(TransferOrder order) async {
    final resp = await _api.put<Map<String, dynamic>>(
      '/api/inventory/transfers/${order.id}',
      data: order.toJson(),
    );
    return TransferOrder.fromJson(resp);
  }

  // ── History ──
  @override
  Future<List<InventoryHistoryEntry>> getHistory({
    int? productId,
    int page = 0,
    int size = 50,
  }) async {
    final params = <String, dynamic>{'page': page, 'size': size};
    if (productId != null) params['productId'] = productId;
    final resp = await _api.get<List<dynamic>>(
      '/api/inventory/movements',
      queryParameters: params,
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => InventoryHistoryEntry.fromJson(e))
        .toList();
  }

  @override
  Future<List<InventoryHistoryEntry>> getHistoryByProduct(int productId) async {
    final resp = await _api.get<List<dynamic>>(
      '/api/inventory/movements',
      queryParameters: {'productId': productId},
    );
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => InventoryHistoryEntry.fromJson(e))
        .toList();
  }

  // ── Valuation ──
  @override
  Future<InventoryValuationReport> getValuationReport() async {
    final resp = await _api.get<Map<String, dynamic>>(
      '/api/inventory/valuation',
    );
    return InventoryValuationReport.fromJson(resp);
  }

  // ── Locations ──
  @override
  Future<List<StoreLocation>> getLocations() async {
    final resp = await _api.get<List<dynamic>>('/api/stores');
    return resp
        .cast<Map<String, dynamic>>()
        .map((e) => StoreLocation(
              id: (e['id'] as num?)?.toInt() ?? 0,
              name: e['name'] as String? ?? e['storeName'] as String? ?? '',
            ))
        .toList();
  }
}

/// Provider for InventoryService.
final inventoryServiceProvider = Provider<InventoryService>((ref) {
  final api = ref.watch(apiServiceProvider);
  return ApiInventoryService(api);
});
