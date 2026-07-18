import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/inventory_models.dart';
import '../services/inventory_service.dart';

// ─────────────────────────────────────────────────────────────
// Stock Adjustments Provider
// ─────────────────────────────────────────────────────────────
final adjustmentsProvider =
    StateNotifierProvider<AdjustmentsNotifier, AsyncValue<List<StockAdjustment>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return AdjustmentsNotifier(service);
  },
);

class AdjustmentsNotifier extends StateNotifier<AsyncValue<List<StockAdjustment>>> {
  final InventoryService _service;

  AdjustmentsNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadAdjustments() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getAdjustments();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> createAdjustment(StockAdjustment adjustment) async {
    try {
      await _service.createAdjustment(adjustment);
      await loadAdjustments();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Inventory Counts Provider
// ─────────────────────────────────────────────────────────────
final inventoryCountsProvider =
    StateNotifierProvider<InventoryCountsNotifier, AsyncValue<List<InventoryCount>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return InventoryCountsNotifier(service);
  },
);

class InventoryCountsNotifier extends StateNotifier<AsyncValue<List<InventoryCount>>> {
  final InventoryService _service;

  InventoryCountsNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadCounts() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getCounts();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> createCount(InventoryCount count) async {
    try {
      await _service.createCount(count);
      await loadCounts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> updateCount(InventoryCount count) async {
    try {
      await _service.updateCount(count);
      await loadCounts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> deleteCount(int id) async {
    try {
      await _service.deleteCount(id);
      await loadCounts();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Suppliers Provider
// ─────────────────────────────────────────────────────────────
final suppliersProvider =
    StateNotifierProvider<SuppliersNotifier, AsyncValue<List<Supplier>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return SuppliersNotifier(service);
  },
);

class SuppliersNotifier extends StateNotifier<AsyncValue<List<Supplier>>> {
  final InventoryService _service;

  SuppliersNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadSuppliers() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getSuppliers();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> createSupplier(Supplier supplier) async {
    try {
      await _service.createSupplier(supplier);
      await loadSuppliers();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> updateSupplier(Supplier supplier) async {
    try {
      await _service.updateSupplier(supplier);
      await loadSuppliers();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> deleteSupplier(int id) async {
    try {
      await _service.deleteSupplier(id);
      await loadSuppliers();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Purchase Orders Provider
// ─────────────────────────────────────────────────────────────
final purchaseOrdersProvider =
    StateNotifierProvider<PurchaseOrdersNotifier, AsyncValue<List<PurchaseOrder>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return PurchaseOrdersNotifier(service);
  },
);

class PurchaseOrdersNotifier extends StateNotifier<AsyncValue<List<PurchaseOrder>>> {
  final InventoryService _service;

  PurchaseOrdersNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadOrders() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getPurchaseOrders();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> createOrder(PurchaseOrder order) async {
    try {
      await _service.createPurchaseOrder(order);
      await loadOrders();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> updateOrder(PurchaseOrder order) async {
    try {
      await _service.updatePurchaseOrder(order);
      await loadOrders();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Transfer Orders Provider
// ─────────────────────────────────────────────────────────────
final transferOrdersProvider =
    StateNotifierProvider<TransferOrdersNotifier, AsyncValue<List<TransferOrder>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return TransferOrdersNotifier(service);
  },
);

class TransferOrdersNotifier extends StateNotifier<AsyncValue<List<TransferOrder>>> {
  final InventoryService _service;

  TransferOrdersNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadOrders() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getTransferOrders();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> createOrder(TransferOrder order) async {
    try {
      await _service.createTransferOrder(order);
      await loadOrders();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }

  Future<void> updateOrder(TransferOrder order) async {
    try {
      await _service.updateTransferOrder(order);
      await loadOrders();
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Inventory History Provider
// ─────────────────────────────────────────────────────────────
final inventoryHistoryProvider =
    StateNotifierProvider<InventoryHistoryNotifier, AsyncValue<List<InventoryHistoryEntry>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return InventoryHistoryNotifier(service);
  },
);

class InventoryHistoryNotifier extends StateNotifier<AsyncValue<List<InventoryHistoryEntry>>> {
  final InventoryService _service;

  InventoryHistoryNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadHistory({int? productId}) async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getHistory(productId: productId);
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Inventory Valuation Provider
// ─────────────────────────────────────────────────────────────
final inventoryValuationProvider =
    StateNotifierProvider<InventoryValuationNotifier, AsyncValue<InventoryValuationReport?>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return InventoryValuationNotifier(service);
  },
);

class InventoryValuationNotifier extends StateNotifier<AsyncValue<InventoryValuationReport?>> {
  final InventoryService _service;

  InventoryValuationNotifier(this._service) : super(const AsyncValue.data(null));

  Future<void> loadReport() async {
    try {
      state = const AsyncValue.loading();
      final report = await _service.getValuationReport();
      state = AsyncValue.data(report);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// Locations Provider
// ─────────────────────────────────────────────────────────────
final locationsProvider =
    StateNotifierProvider<LocationsNotifier, AsyncValue<List<StoreLocation>>>(
  (ref) {
    final service = ref.watch(inventoryServiceProvider);
    return LocationsNotifier(service);
  },
);

class LocationsNotifier extends StateNotifier<AsyncValue<List<StoreLocation>>> {
  final InventoryService _service;

  LocationsNotifier(this._service) : super(const AsyncValue.loading());

  Future<void> loadLocations() async {
    try {
      state = const AsyncValue.loading();
      final list = await _service.getLocations();
      state = AsyncValue.data(list);
    } catch (e, st) {
      state = AsyncValue.error(e, st);
    }
  }
}
